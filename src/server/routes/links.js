import { Router } from 'express';
import QRCode from 'qrcode';
import { generateCode } from '../utils/codegen.js';
import {
  clampQrSize,
  validateAndNormalizeUrl,
  validateCustomCode,
  validateHexColor,
  validateTitle,
} from '../utils/validation.js';

function getBaseUrl(req) {
  const envBase = process.env.BASE_URL?.trim();
  if (envBase) {
    return envBase.replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host')}`;
}

function serializeLink(row, req) {
  return {
    id: Number(row.id),
    code: row.code,
    original_url: row.original_url,
    title: row.title || '',
    short_url: `${getBaseUrl(req)}/${row.code}`,
    is_active: Boolean(row.is_active),
    click_count: Number(row.click_count ?? 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function parseLinkId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number.parseInt(rawId, 10);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function isUniqueConstraintError(err) {
  return Boolean(
    err &&
    typeof err.message === 'string' &&
    err.message.toUpperCase().includes('UNIQUE'),
  );
}

export function createLinksRouter(store) {
  const router = Router();

  router.get('/api/links', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const result = store.listLinks({ q, status });

    res.json({
      links: result.links.map((row) => serializeLink(row, req)),
      summary: result.summary,
    });
  });

  router.post('/api/links', (req, res) => {
    const urlCheck = validateAndNormalizeUrl(req.body?.original_url);
    if (!urlCheck.ok) {
      return res.status(400).json({ error: urlCheck.error });
    }

    const codeCheck = validateCustomCode(req.body?.custom_code);
    if (!codeCheck.ok) {
      return res.status(400).json({ error: codeCheck.error });
    }

    const titleCheck = validateTitle(req.body?.title);
    if (!titleCheck.ok) {
      return res.status(400).json({ error: titleCheck.error });
    }

    if (codeCheck.value) {
      try {
        const created = store.createLink({
          code: codeCheck.value,
          originalUrl: urlCheck.value,
          title: titleCheck.value,
        });
        return res.status(201).json(serializeLink(created, req));
      } catch (err) {
        if (isUniqueConstraintError(err)) {
          return res.status(409).json({ error: 'Mã rút gọn này đã tồn tại, vui lòng chọn mã khác.' });
        }
        throw err;
      }
    }

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = generateCode(6);
      try {
        const created = store.createLink({
          code,
          originalUrl: urlCheck.value,
          title: titleCheck.value,
        });
        return res.status(201).json(serializeLink(created, req));
      } catch (err) {
        if (!isUniqueConstraintError(err)) {
          throw err;
        }
      }
    }

    return res.status(503).json({ error: 'Không thể tạo mã ngẫu nhiên lúc này, vui lòng thử lại.' });
  });

  router.get('/api/links/:id', (req, res) => {
    const id = parseLinkId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID link không hợp lệ.' });
    }

    const link = store.getLinkById(id);
    if (!link) {
      return res.status(404).json({ error: 'Không tìm thấy link.' });
    }

    return res.json(serializeLink(link, req));
  });

  router.patch('/api/links/:id', (req, res) => {
    const id = parseLinkId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID link không hợp lệ.' });
    }

    const updates = {};

    if (Object.hasOwn(req.body ?? {}, 'original_url')) {
      const urlCheck = validateAndNormalizeUrl(req.body.original_url);
      if (!urlCheck.ok) {
        return res.status(400).json({ error: urlCheck.error });
      }
      updates.originalUrl = urlCheck.value;
    }

    if (Object.hasOwn(req.body ?? {}, 'title')) {
      const titleCheck = validateTitle(req.body.title);
      if (!titleCheck.ok) {
        return res.status(400).json({ error: titleCheck.error });
      }
      updates.title = titleCheck.value;
    }

    if (Object.hasOwn(req.body ?? {}, 'is_active')) {
      if (typeof req.body.is_active !== 'boolean') {
        return res.status(400).json({ error: 'Trạng thái is_active phải là true hoặc false.' });
      }
      updates.isActive = req.body.is_active;
    }

    const updated = store.updateLink(id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Không tìm thấy link.' });
    }

    return res.json(serializeLink(updated, req));
  });

  router.delete('/api/links/:id', (req, res) => {
    const id = parseLinkId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID link không hợp lệ.' });
    }

    const deleted = store.deleteLink(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Không tìm thấy link.' });
    }

    return res.json({ deleted: true });
  });

  router.get('/api/links/:id/analytics', (req, res) => {
    const id = parseLinkId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID link không hợp lệ.' });
    }

    const range = typeof req.query.range === 'string' ? req.query.range : '7d';
    const analytics = store.getAnalytics(id, range);
    if (!analytics) {
      return res.status(404).json({ error: 'Không tìm thấy link.' });
    }

    return res.json({
      ...analytics,
      link: serializeLink(analytics.link, req),
    });
  });

  router.get('/api/links/:id/qr', async (req, res, next) => {
    try {
      const id = parseLinkId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'ID link không hợp lệ.' });
      }

      const link = store.getLinkById(id);
      if (!link) {
        return res.status(404).json({ error: 'Không tìm thấy link.' });
      }

      const format = req.query.format === 'svg' ? 'svg' : 'png';
      const fg = validateHexColor(req.query.fg, '#111827');
      const bg = validateHexColor(req.query.bg, '#ffffff');
      const size = clampQrSize(req.query.size, 512);
      const download = req.query.download === '1' || req.query.download === 'true';
      const shortUrl = `${getBaseUrl(req)}/${link.code}`;
      const options = {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: fg,
          light: bg,
        },
      };

      res.setHeader('Cache-Control', 'no-store');
      if (download) {
        const safeCode = link.code.replace(/[^a-zA-Z0-9_-]/g, '');
        res.setHeader('Content-Disposition', `attachment; filename="glink-${safeCode}.${format}"`);
      }

      if (format === 'svg') {
        const svg = await QRCode.toString(shortUrl, { ...options, type: 'svg' });
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        return res.send(svg);
      }

      const png = await QRCode.toBuffer(shortUrl, { ...options, type: 'png' });
      res.setHeader('Content-Type', 'image/png');
      return res.send(png);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/api/qr-preview', async (req, res, next) => {
    try {
      const text = typeof req.query.text === 'string' ? req.query.text.trim() : '';
      if (!text || text.length > 2048) {
        return res.status(400).json({ error: 'Nội dung QR phải từ 1 đến 2048 ký tự.' });
      }

      const fg = validateHexColor(req.query.fg, '#111827');
      const bg = validateHexColor(req.query.bg, '#ffffff');
      const size = clampQrSize(req.query.size, 320);

      const svg = await QRCode.toString(text, {
        type: 'svg',
        width: size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: fg,
          light: bg,
        },
      });

      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(svg);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
