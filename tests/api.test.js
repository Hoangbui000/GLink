import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/server/app.js';
import { createDatabase } from '../src/server/db.js';

async function startTestServer() {
  const store = createDatabase(':memory:');
  const app = createApp(store);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      store.close();
    },
  };
}

test('full link shortening, redirect tracking, QR generation, and analytics lifecycle', async () => {
  const srv = await startTestServer();

  try {
    // Health check
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    // Reject unsafe URL
    const badRes = await fetch(`${srv.baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original_url: 'javascript:alert(1)' }),
    });
    assert.equal(badRes.status, 400);

    // Create with auto-generated code
    const autoRes = await fetch(`${srv.baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original_url: 'example.com/auto', title: 'Auto Link' }),
    });
    assert.equal(autoRes.status, 201);
    const autoLink = await autoRes.json();
    assert.equal(autoLink.original_url, 'https://example.com/auto');
    assert.equal(autoLink.code.length, 6);
    assert.equal(autoLink.is_active, true);

    // Create with custom code
    const customRes = await fetch(`${srv.baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        original_url: 'https://example.org/promo',
        custom_code: 'tet-2027',
        title: 'Chiến dịch Tết',
      }),
    });
    assert.equal(customRes.status, 201);
    const customLink = await customRes.json();
    assert.equal(customLink.code, 'tet-2027');
    assert.equal(customLink.short_url, `${srv.baseUrl}/tet-2027`);

    // Duplicate custom code (case-insensitive) -> 409
    const dupRes = await fetch(`${srv.baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        original_url: 'https://example.org/other',
        custom_code: 'TET-2027',
      }),
    });
    assert.equal(dupRes.status, 409);

    // List & search
    const listAllRes = await fetch(`${srv.baseUrl}/api/links`);
    const listAll = await listAllRes.json();
    assert.equal(listAll.links.length, 2);
    assert.equal(listAll.summary.total_links, 2);

    const searchRes = await fetch(`${srv.baseUrl}/api/links?q=tet-2027`);
    const searchData = await searchRes.json();
    assert.equal(searchData.links.length, 1);
    assert.equal(searchData.links[0].id, customLink.id);

    // Redirect active link (do not follow redirect)
    const redirectRes = await fetch(`${srv.baseUrl}/tet-2027`, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
        Referer: 'https://www.facebook.com/post/123',
      },
    });
    assert.equal(redirectRes.status, 302);
    assert.equal(redirectRes.headers.get('location'), 'https://example.org/promo');
    assert.match(redirectRes.headers.get('cache-control') || '', /no-store/);

    // Pause link and confirm 410 without logging extra click
    const pauseRes = await fetch(`${srv.baseUrl}/api/links/${customLink.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(pauseRes.status, 200);
    const pausedLink = await pauseRes.json();
    assert.equal(pausedLink.is_active, false);

    const pausedFilterRes = await fetch(`${srv.baseUrl}/api/links?status=paused`);
    const pausedFilterData = await pausedFilterRes.json();
    assert.equal(pausedFilterData.links.length, 1);

    const activeFilterRes = await fetch(`${srv.baseUrl}/api/links?status=active`);
    const activeFilterData = await activeFilterRes.json();
    assert.equal(activeFilterData.links.length, 1);
    assert.equal(activeFilterData.links[0].id, autoLink.id);

    const goneRes = await fetch(`${srv.baseUrl}/tet-2027`, { redirect: 'manual' });
    assert.equal(goneRes.status, 410);

    // Analytics check
    const analyticsRes = await fetch(`${srv.baseUrl}/api/links/${customLink.id}/analytics?range=7d`);
    assert.equal(analyticsRes.status, 200);
    const analytics = await analyticsRes.json();
    assert.equal(analytics.summary.total_clicks_all_time, 1);
    assert.equal(analytics.summary.clicks_in_range, 1);
    assert.equal(analytics.daily.length, 7);
    assert.equal(analytics.referrers[0].key, 'facebook.com');
    assert.equal(analytics.devices[0].key, 'mobile');
    assert.equal(analytics.browsers[0].key, 'Safari');
    assert.equal(analytics.recent_clicks.length, 1);

    // QR PNG download
    const pngRes = await fetch(`${srv.baseUrl}/api/links/${customLink.id}/qr?format=png&download=1&size=256`);
    assert.equal(pngRes.status, 200);
    assert.equal(pngRes.headers.get('content-type'), 'image/png');
    assert.match(pngRes.headers.get('content-disposition') || '', /glink-tet-2027\.png/);
    const pngBuf = Buffer.from(await pngRes.arrayBuffer());
    assert.equal(pngBuf[0], 0x89);
    assert.equal(pngBuf[1], 0x50);
    assert.equal(pngBuf[2], 0x4e);
    assert.equal(pngBuf[3], 0x47);

    // QR SVG
    const svgRes = await fetch(`${srv.baseUrl}/api/links/${customLink.id}/qr?format=svg&fg=%230f52ba&bg=%23ffffff`);
    assert.equal(svgRes.status, 200);
    assert.match(svgRes.headers.get('content-type') || '', /image\/svg\+xml/);
    const svgText = await svgRes.text();
    assert.match(svgText, /<svg/);

    // QR preview
    const previewRes = await fetch(`${srv.baseUrl}/api/qr-preview?text=https%3A%2F%2Fexample.com`);
    assert.equal(previewRes.status, 200);
    assert.match(await previewRes.text(), /<svg/);

    // Delete link & confirm 404
    const delRes = await fetch(`${srv.baseUrl}/api/links/${customLink.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.deepEqual(await delRes.json(), { deleted: true });

    const notFoundRes = await fetch(`${srv.baseUrl}/tet-2027`, { redirect: 'manual' });
    assert.equal(notFoundRes.status, 404);
  } finally {
    await srv.close();
  }
});

test('trust proxy honors X-Forwarded-Proto for HTTPS short URLs behind cloud proxies', async () => {
  const srv = await startTestServer();

  try {
    const res = await fetch(`${srv.baseUrl}/api/links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ original_url: 'https://example.com/cloud', custom_code: 'cloud-ok' }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.match(created.short_url, /^https:\/\//);
    assert.ok(created.short_url.endsWith('/cloud-ok'));
  } finally {
    await srv.close();
  }
});
