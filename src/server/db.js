import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEVICE_LABELS = {
  mobile: 'Điện thoại',
  desktop: 'Máy tính',
  tablet: 'Máy tính bảng',
  bot: 'Bot',
  unknown: 'Khác',
};

const MAX_ALL_DAYS = 90;

function toPlainObject(row) {
  return row ? { ...row } : null;
}

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

function parseSqliteDate(str) {
  if (!str) {
    return new Date();
  }
  const normalized = str.includes('T') ? str : `${str.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function buildDailySeries(startDateStr, endDateStr, countMap) {
  const series = [];
  const cursor = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);

  while (cursor <= end) {
    const key = formatUtcDate(cursor);
    series.push({
      date: key,
      clicks: countMap.get(key) ?? 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return series;
}

export function createDatabase(dbPath = 'data/glink.db') {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      original_url TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      link_id INTEGER NOT NULL,
      clicked_at TEXT NOT NULL DEFAULT (datetime('now')),
      referrer TEXT NOT NULL DEFAULT 'direct',
      device_type TEXT NOT NULL DEFAULT 'unknown',
      browser TEXT NOT NULL DEFAULT 'Other',
      os TEXT NOT NULL DEFAULT 'Other',
      ip_hash TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_clicks_link_time ON clicks(link_id, clicked_at);
  `);

  const insertLinkStmt = db.prepare(`
    INSERT INTO links (code, original_url, title)
    VALUES (?, ?, ?)
  `);

  const selectLinkByIdStmt = db.prepare(`
    SELECT
      l.id, l.code, l.original_url, l.title, l.is_active, l.created_at, l.updated_at,
      COUNT(c.id) AS click_count
    FROM links l
    LEFT JOIN clicks c ON c.link_id = l.id
    WHERE l.id = ?
    GROUP BY l.id
  `);

  const selectLinkByCodeStmt = db.prepare(`
    SELECT id, code, original_url, title, is_active, created_at, updated_at
    FROM links
    WHERE code = ?
  `);

  const deleteLinkStmt = db.prepare('DELETE FROM links WHERE id = ?');

  const insertClickStmt = db.prepare(`
    INSERT INTO clicks (link_id, referrer, device_type, browser, os, ip_hash)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const summaryStmt = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM links) AS total_links,
      (SELECT COUNT(*) FROM links WHERE is_active = 1) AS active_links,
      (SELECT COUNT(*) FROM clicks) AS total_clicks
  `);

  function createLink({ code, originalUrl, title = '' }) {
    const result = insertLinkStmt.run(code, originalUrl, title);
    return getLinkById(Number(result.lastInsertRowid));
  }

  function getLinkById(id) {
    return toPlainObject(selectLinkByIdStmt.get(id));
  }

  function getLinkByCode(code) {
    return toPlainObject(selectLinkByCodeStmt.get(code));
  }

  function listLinks({ q = '', status = 'all' } = {}) {
    const conditions = [];
    const params = [];

    const search = typeof q === 'string' ? q.trim() : '';
    if (search) {
      const like = `%${search}%`;
      conditions.push('(l.title LIKE ? OR l.code LIKE ? OR l.original_url LIKE ?)');
      params.push(like, like, like);
    }

    if (status === 'active') {
      conditions.push('l.is_active = 1');
    } else if (status === 'paused') {
      conditions.push('l.is_active = 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        l.id, l.code, l.original_url, l.title, l.is_active, l.created_at, l.updated_at,
        COUNT(c.id) AS click_count
      FROM links l
      LEFT JOIN clicks c ON c.link_id = l.id
      ${whereClause}
      GROUP BY l.id
      ORDER BY l.id DESC
    `;

    const links = db.prepare(sql).all(...params).map(toPlainObject);
    const summaryRow = toPlainObject(summaryStmt.get());

    return {
      links,
      summary: {
        total_links: Number(summaryRow?.total_links ?? 0),
        active_links: Number(summaryRow?.active_links ?? 0),
        total_clicks: Number(summaryRow?.total_clicks ?? 0),
      },
    };
  }

  function updateLink(id, fields) {
    const sets = [];
    const params = [];

    if (Object.hasOwn(fields, 'originalUrl')) {
      sets.push('original_url = ?');
      params.push(fields.originalUrl);
    }
    if (Object.hasOwn(fields, 'title')) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if (Object.hasOwn(fields, 'isActive')) {
      sets.push('is_active = ?');
      params.push(fields.isActive ? 1 : 0);
    }

    if (sets.length === 0) {
      return getLinkById(id);
    }

    sets.push("updated_at = datetime('now')");
    params.push(id);

    const stmt = db.prepare(`UPDATE links SET ${sets.join(', ')} WHERE id = ?`);
    const result = stmt.run(...params);
    if (result.changes === 0) {
      return null;
    }
    return getLinkById(id);
  }

  function deleteLink(id) {
    const result = deleteLinkStmt.run(id);
    return result.changes > 0;
  }

  function recordClick({ linkId, referrer = 'direct', deviceType = 'unknown', browser = 'Other', os = 'Other', ipHash = '' }) {
    insertClickStmt.run(linkId, referrer, deviceType, browser, os, ipHash);
  }

  function getAnalytics(id, range = '7d') {
    const link = getLinkById(id);
    if (!link) {
      return null;
    }

    const normalizedRange = ['7d', '30d', 'all'].includes(range) ? range : '7d';
    const today = new Date();
    const todayStr = formatUtcDate(today);

    let startDateStr = null;
    if (normalizedRange === '7d') {
      const start = new Date(`${todayStr}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() - 6);
      startDateStr = formatUtcDate(start);
    } else if (normalizedRange === '30d') {
      const start = new Date(`${todayStr}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() - 29);
      startDateStr = formatUtcDate(start);
    }

    const whereRange = startDateStr
      ? 'link_id = ? AND date(clicked_at) >= date(?)'
      : 'link_id = ?';
    const rangeParams = startDateStr ? [id, startDateStr] : [id];

    const clicksInRangeRow = db
      .prepare(`SELECT COUNT(*) AS count FROM clicks WHERE ${whereRange}`)
      .get(...rangeParams);

    const clicksTodayRow = db
      .prepare("SELECT COUNT(*) AS count FROM clicks WHERE link_id = ? AND date(clicked_at) = date('now')")
      .get(id);

    const dailyRows = db
      .prepare(`
        SELECT date(clicked_at) AS day, COUNT(*) AS count
        FROM clicks
        WHERE ${whereRange}
        GROUP BY day
        ORDER BY day ASC
      `)
      .all(...rangeParams);

    const countMap = new Map(dailyRows.map((row) => [row.day, Number(row.count)]));

    let seriesStart = startDateStr;
    if (!seriesStart) {
      const earliestRow = db
        .prepare('SELECT MIN(date(clicked_at)) AS first_day FROM clicks WHERE link_id = ?')
        .get(id);
      const createdDay = formatUtcDate(parseSqliteDate(link.created_at));
      const candidate = earliestRow?.first_day || createdDay;
      const capStart = new Date(`${todayStr}T00:00:00Z`);
      capStart.setUTCDate(capStart.getUTCDate() - (MAX_ALL_DAYS - 1));
      const capStartStr = formatUtcDate(capStart);
      seriesStart = candidate < capStartStr ? capStartStr : candidate;
      if (seriesStart > todayStr) {
        seriesStart = todayStr;
      }
    }

    const daily = buildDailySeries(seriesStart, todayStr, countMap);

    const referrers = db
      .prepare(`
        SELECT referrer AS key, COUNT(*) AS count
        FROM clicks
        WHERE ${whereRange}
        GROUP BY referrer
        ORDER BY count DESC
        LIMIT 10
      `)
      .all(...rangeParams)
      .map((row) => ({
        key: row.key,
        label: row.key === 'direct' ? 'Trực tiếp / Quét QR' : row.key,
        count: Number(row.count),
      }));

    const devices = db
      .prepare(`
        SELECT device_type AS key, COUNT(*) AS count
        FROM clicks
        WHERE ${whereRange}
        GROUP BY device_type
        ORDER BY count DESC
      `)
      .all(...rangeParams)
      .map((row) => ({
        key: row.key,
        label: DEVICE_LABELS[row.key] || 'Khác',
        count: Number(row.count),
      }));

    const browsers = db
      .prepare(`
        SELECT browser AS key, COUNT(*) AS count
        FROM clicks
        WHERE ${whereRange}
        GROUP BY browser
        ORDER BY count DESC
        LIMIT 10
      `)
      .all(...rangeParams)
      .map((row) => ({
        key: row.key,
        label: row.key || 'Other',
        count: Number(row.count),
      }));

    const recentClicks = db
      .prepare(`
        SELECT id, clicked_at, referrer, device_type, browser, os
        FROM clicks
        WHERE link_id = ?
        ORDER BY id DESC
        LIMIT 20
      `)
      .all(id)
      .map((row) => ({
        id: Number(row.id),
        clicked_at: row.clicked_at,
        referrer: row.referrer === 'direct' ? 'Trực tiếp / Quét QR' : row.referrer,
        device_type: row.device_type,
        device_label: DEVICE_LABELS[row.device_type] || 'Khác',
        browser: row.browser,
        os: row.os,
      }));

    const topDevice = devices.length > 0 ? devices[0].label : 'Chưa có dữ liệu';

    return {
      link,
      range: normalizedRange,
      summary: {
        total_clicks_all_time: Number(link.click_count ?? 0),
        clicks_in_range: Number(clicksInRangeRow?.count ?? 0),
        clicks_today: Number(clicksTodayRow?.count ?? 0),
        top_device: topDevice,
      },
      daily,
      referrers,
      devices,
      browsers,
      recent_clicks: recentClicks,
    };
  }

  function close() {
    db.close();
  }

  return {
    createLink,
    getLinkById,
    getLinkByCode,
    listLinks,
    updateLink,
    deleteLink,
    recordClick,
    getAnalytics,
    close,
  };
}
