import { readFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const pidFile = resolve(process.env.PID_PATH || 'data/glink.pid');

let raw;
try {
  raw = readFileSync(pidFile, 'utf8').trim();
} catch (err) {
  if (err?.code === 'ENOENT') {
    console.log('GLink hiện không chạy ở chế độ nền (không tìm thấy tệp PID).');
    process.exit(0);
  }
  console.error('Không đọc được tệp PID:', err.message);
  process.exit(1);
}

const pid = Number.parseInt(raw, 10);
if (!Number.isInteger(pid) || pid <= 0) {
  console.error('Tệp PID không hợp lệ:', raw);
  process.exit(1);
}

try {
  process.kill(pid);
  console.log(`Đã dừng máy chủ GLink (PID: ${pid}).`);
} catch (err) {
  if (err?.code === 'ESRCH') {
    console.log(`Tiến trình GLink (PID: ${pid}) đã dừng từ trước.`);
  } else {
    console.error(`Không thể dừng PID ${pid}:`, err.message);
    process.exit(1);
  }
}

try {
  unlinkSync(pidFile);
} catch {
  // Ignore cleanup errors
}
