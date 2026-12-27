import { Router } from 'express';
import { hashIp, normalizeReferrer, parseUserAgent } from '../utils/user-agent.js';

function renderStatusPage({ status, title, message, code }) {
  const safeCode = String(code || '').replace(/[<>&"']/g, (ch) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - GLink</title>
  <link rel="stylesheet" href="/styles/main.css">
</head>
<body class="status-page">
  <main class="status-card" role="main">
    <p class="status-code">${status}</p>
    <h1>${title}</h1>
    <p class="status-message">${message}</p>
    ${safeCode ? `<p class="status-meta">Mã link: <code>/${safeCode}</code></p>` : ''}
    <a class="btn btn-primary" href="/">Quay về GLink</a>
  </main>
</body>
</html>`;
}

export function createRedirectRouter(store) {
  const router = Router();

  router.get('/:code', (req, res) => {
    const code = req.params.code;
    const link = store.getLinkByCode(code);

    if (!link) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).send(
        renderStatusPage({
          status: '404',
          title: 'Không tìm thấy link',
          message: 'Liên kết rút gọn này không tồn tại hoặc đã bị xóa.',
          code,
        }),
      );
    }

    if (!link.is_active) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(410).send(
        renderStatusPage({
          status: '410',
          title: 'Link đang tạm dừng',
          message: 'Chủ sở hữu đã tạm thời vô hiệu hóa liên kết này.',
          code: link.code,
        }),
      );
    }

    const { deviceType, browser, os } = parseUserAgent(req.get('user-agent') || '');
    const referrer = normalizeReferrer(req.get('referer') || '', req.get('host') || '');
    const clientIp = req.ip || req.socket?.remoteAddress || '';
    const ipHash = hashIp(clientIp);

    store.recordClick({
      linkId: Number(link.id),
      referrer,
      deviceType,
      browser,
      os,
      ipHash,
    });

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    return res.redirect(302, link.original_url);
  });

  return router;
}
