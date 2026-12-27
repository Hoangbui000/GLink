import { createHash } from 'node:crypto';

const BOT_RE = /(bot|crawl|spider|slurp|facebookexternalhit|twitterbot|whatsapp|telegrambot|preview|curl|wget|python-requests)/i;
const TABLET_RE = /(ipad|tablet|playbook|silk)|(android(?!.*mobile))/i;
const MOBILE_RE = /(mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini)/i;

export function parseUserAgent(ua = '') {
  const s = typeof ua === 'string' ? ua : '';

  let deviceType = 'unknown';
  if (!s) {
    deviceType = 'unknown';
  } else if (BOT_RE.test(s)) {
    deviceType = 'bot';
  } else if (TABLET_RE.test(s)) {
    deviceType = 'tablet';
  } else if (MOBILE_RE.test(s)) {
    deviceType = 'mobile';
  } else {
    deviceType = 'desktop';
  }

  let browser = 'Other';
  if (/Edg\//i.test(s)) {
    browser = 'Edge';
  } else if (/OPR\/|Opera/i.test(s)) {
    browser = 'Opera';
  } else if (/SamsungBrowser/i.test(s)) {
    browser = 'Samsung Internet';
  } else if (/Chrome\/|CriOS\//i.test(s)) {
    browser = 'Chrome';
  } else if (/Firefox\/|FxiOS\//i.test(s)) {
    browser = 'Firefox';
  } else if (/Safari\//i.test(s)) {
    browser = 'Safari';
  }

  let os = 'Other';
  if (/iPhone|iPad|iPod/i.test(s)) {
    os = 'iOS';
  } else if (/Android/i.test(s)) {
    os = 'Android';
  } else if (/Windows/i.test(s)) {
    os = 'Windows';
  } else if (/Mac OS X|Macintosh/i.test(s)) {
    os = 'macOS';
  } else if (/Linux/i.test(s)) {
    os = 'Linux';
  }

  return { deviceType, browser, os };
}

export function normalizeReferrer(rawReferrer = '', ownHost = '') {
  if (!rawReferrer || typeof rawReferrer !== 'string') {
    return 'direct';
  }

  let parsed;
  try {
    parsed = new URL(rawReferrer);
  } catch {
    return 'direct';
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const cleanOwnHost = typeof ownHost === 'string'
    ? ownHost.toLowerCase().split(':')[0].replace(/^www\./, '')
    : '';

  if (!host || (cleanOwnHost && host === cleanOwnHost)) {
    return 'direct';
  }

  return host;
}

export function hashIp(ip = '') {
  if (!ip || typeof ip !== 'string') {
    return '';
  }
  return createHash('sha256').update(ip).digest('hex').slice(0, 16);
}
