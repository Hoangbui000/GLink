import { execFile } from 'node:child_process';
import { appendFileSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createApp } from '../src/server/app.js';
import { createDatabase } from '../src/server/db.js';

const noBrowser = process.argv.includes('--no-browser');
const port = Number.parseInt(process.env.PORT || '3000', 10);
const dbPath = process.env.DB_PATH || 'data/glink.db';
const pidFile = resolve(process.env.PID_PATH || 'data/glink.pid');
const logFile = resolve(process.env.LOG_PATH || 'data/glink.log');
const url = `http://localhost:${port}`;
const healthUrl = `http://127.0.0.1:${port}/api/health`;

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  try {
    mkdirSync(dirname(logFile), { recursive: true });
    appendFileSync(logFile, `${line}\n`, 'utf8');
  } catch {
    // Ignore log write failures
  }
  console.log(message);
}

function removePidFile() {
  try {
    unlinkSync(pidFile);
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      // Ignore cleanup errors
    }
  }
}

function openBrowser(targetUrl) {
  if (noBrowser) {
    return;
  }
  execFile('cmd.exe', ['/c', 'start', '', targetUrl], { windowsHide: true }, (err) => {
    if (err) {
      log(`Không tự mở được trình duyệt. Vui lòng mở thủ công: ${targetUrl}`);
    }
  });
}

async function isGLinkRunning() {
  try {
    const res = await fetch(healthUrl, { signal: AbortSignal.timeout(800) });
    return res.ok;
  } catch {
    return false;
  }
}

function pauseBeforeExit(code) {
  if (noBrowser || !process.stdin.isTTY) {
    process.exit(code);
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.question('\nNhan Enter de dong cua so...', () => {
    rl.close();
    process.exit(code);
  });
}

async function main() {
  if (await isGLinkRunning()) {
    log(`GLink đang chạy sẵn tại ${url} — đang mở trình duyệt...`);
    openBrowser(url);
    await new Promise((resolveDone) => setTimeout(resolveDone, 300));
    process.exit(0);
  }

  let store;
  try {
    store = createDatabase(dbPath);
  } catch (err) {
    log(`Lỗi khởi tạo cơ sở dữ liệu (${dbPath}): ${err.message}`);
    pauseBeforeExit(1);
    return;
  }

  const app = createApp(store);
  const server = app.listen(port, () => {
    try {
      mkdirSync(dirname(pidFile), { recursive: true });
      writeFileSync(pidFile, String(process.pid), 'utf8');
    } catch {
      // Ignore PID write failure
    }
    log('========================================');
    log('  GLink — Rút gọn link & Tạo mã QR');
    log(`  Địa chỉ: ${url} (PID: ${process.pid})`);
    log('  Chạy lệnh "npm run stop" để dừng máy chủ nền.');
    log('========================================');
    openBrowser(url);
  });

  server.on('error', (err) => {
    store.close();
    removePidFile();
    if (err.code === 'EADDRINUSE') {
      log(`Lỗi: Cổng ${port} đang được ứng dụng khác sử dụng.`);
    } else {
      log(`Lỗi khởi động máy chủ GLink: ${err.message}`);
    }
    pauseBeforeExit(1);
  });

  const shutdown = () => {
    removePidFile();
    server.close(() => {
      store.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  log(`Lỗi không mong muốn: ${err?.message || err}`);
  pauseBeforeExit(1);
});
