import assert from 'node:assert/strict';
import test from 'node:test';
import { generateCode } from '../src/server/utils/codegen.js';
import { hashIp, normalizeReferrer, parseUserAgent } from '../src/server/utils/user-agent.js';
import {
  clampQrSize,
  validateAndNormalizeUrl,
  validateCustomCode,
  validateHexColor,
} from '../src/server/utils/validation.js';

test('validateAndNormalizeUrl accepts valid http/https and prepends https', () => {
  assert.deepEqual(validateAndNormalizeUrl('https://example.com/path?a=1'), {
    ok: true,
    value: 'https://example.com/path?a=1',
  });
  assert.deepEqual(validateAndNormalizeUrl('http://localhost:3000/test'), {
    ok: true,
    value: 'http://localhost:3000/test',
  });
  assert.deepEqual(validateAndNormalizeUrl('example.com/promo'), {
    ok: true,
    value: 'https://example.com/promo',
  });
});

test('validateAndNormalizeUrl rejects unsafe, empty, invalid, and oversized URLs', () => {
  assert.equal(validateAndNormalizeUrl('').ok, false);
  assert.equal(validateAndNormalizeUrl('   ').ok, false);
  assert.equal(validateAndNormalizeUrl('javascript:alert(1)').ok, false);
  assert.equal(validateAndNormalizeUrl('data:text/html,<h1>x</h1>').ok, false);
  assert.equal(validateAndNormalizeUrl('not a url').ok, false);
  assert.equal(validateAndNormalizeUrl('https://example.com/' + 'a'.repeat(2050)).ok, false);
});

test('validateCustomCode validates length, characters, and reserved words', () => {
  assert.deepEqual(validateCustomCode(''), { ok: true, value: null });
  assert.deepEqual(validateCustomCode(undefined), { ok: true, value: null });
  assert.deepEqual(validateCustomCode('khuyen-mai_2026'), { ok: true, value: 'khuyen-mai_2026' });

  assert.equal(validateCustomCode('ab').ok, false);
  assert.equal(validateCustomCode('a'.repeat(33)).ok, false);
  assert.equal(validateCustomCode('bad code!').ok, false);
  assert.equal(validateCustomCode('api').ok, false);
  assert.equal(validateCustomCode('API').ok, false);
  assert.equal(validateCustomCode('health').ok, false);
});

test('validateHexColor and clampQrSize sanitize QR options', () => {
  assert.equal(validateHexColor('#0F52BA', '#111827'), '#0f52ba');
  assert.equal(validateHexColor('red', '#111827'), '#111827');
  assert.equal(clampQrSize('64', 512), 128);
  assert.equal(clampQrSize('2048', 512), 1024);
  assert.equal(clampQrSize('abc', 512), 512);
});

test('generateCode creates unambiguous 6-char codes', () => {
  const code = generateCode(6);
  assert.equal(code.length, 6);
  assert.match(code, /^[abcdefghjkmnpqrstuvwxyz23456789]{6}$/);
});

test('parseUserAgent identifies mobile, desktop, tablet, browser, OS, and bots', () => {
  const iphone = parseUserAgent(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  );
  assert.deepEqual(iphone, { deviceType: 'mobile', browser: 'Safari', os: 'iOS' });

  const android = parseUserAgent(
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  );
  assert.deepEqual(android, { deviceType: 'mobile', browser: 'Chrome', os: 'Android' });

  const edge = parseUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  );
  assert.deepEqual(edge, { deviceType: 'desktop', browser: 'Edge', os: 'Windows' });

  const macChrome = parseUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  );
  assert.deepEqual(macChrome, { deviceType: 'desktop', browser: 'Chrome', os: 'macOS' });

  const bot = parseUserAgent('curl/8.4.0');
  assert.equal(bot.deviceType, 'bot');
});

test('normalizeReferrer and hashIp normalize cleanly', () => {
  assert.equal(normalizeReferrer('', 'localhost:3000'), 'direct');
  assert.equal(normalizeReferrer('http://localhost:3000/#links', 'localhost:3000'), 'direct');
  assert.equal(normalizeReferrer('https://www.google.com/search?q=glink', 'localhost:3000'), 'google.com');
  assert.equal(normalizeReferrer('not-a-url', 'localhost:3000'), 'direct');
  assert.equal(hashIp('127.0.0.1').length, 16);
  assert.notEqual(hashIp('127.0.0.1'), '127.0.0.1');
});
