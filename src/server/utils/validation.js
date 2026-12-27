export const RESERVED_CODES = new Set([
  'api',
  'assets',
  'styles',
  'js',
  'health',
  'favicon.ico',
  'robots.txt',
  'static',
  'admin',
  'r',
]);

const URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const CUSTOM_CODE_RE = /^[a-zA-Z0-9_-]+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function validateAndNormalizeUrl(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Vui lòng nhập URL hợp lệ.' };
  }

  let value = raw.trim();
  if (!value) {
    return { ok: false, error: 'Vui lòng nhập URL đích.' };
  }
  if (value.length > 2048) {
    return { ok: false, error: 'URL quá dài (tối đa 2048 ký tự).' };
  }

  if (!URL_SCHEME_RE.test(value) && !/\s/.test(value)) {
    value = `https://${value}`;
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, error: 'Định dạng URL không hợp lệ.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ hỗ trợ URL giao thức http:// hoặc https://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || (host !== 'localhost' && !host.includes('.'))) {
    return { ok: false, error: 'Tên miền trong URL không hợp lệ.' };
  }

  return { ok: true, value: parsed.toString() };
}

export function validateCustomCode(raw) {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Mã rút gọn không hợp lệ.' };
  }

  const value = raw.trim();
  if (!value) {
    return { ok: true, value: null };
  }

  if (value.length < 3 || value.length > 32) {
    return { ok: false, error: 'Mã rút gọn phải từ 3 đến 32 ký tự.' };
  }

  if (!CUSTOM_CODE_RE.test(value)) {
    return { ok: false, error: 'Mã rút gọn chỉ được chứa chữ, số, dấu gạch ngang (-) và gạch dưới (_).' };
  }

  if (RESERVED_CODES.has(value.toLowerCase())) {
    return { ok: false, error: `Mã "${value}" trùng đường dẫn hệ thống, vui lòng chọn mã khác.` };
  }

  return { ok: true, value };
}

export function validateTitle(raw) {
  if (raw === undefined || raw === null) {
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Tiêu đề không hợp lệ.' };
  }
  const value = raw.trim();
  if (value.length > 120) {
    return { ok: false, error: 'Tiêu đề tối đa 120 ký tự.' };
  }
  return { ok: true, value };
}

export function validateHexColor(raw, fallback) {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function clampQrSize(raw, fallback = 512) {
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.min(1024, Math.max(128, num));
}
