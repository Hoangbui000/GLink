import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLinksRouter } from './routes/links.js';
import { createRedirectRouter } from './routes/redirect.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', 'public');

export function createApp(store) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'glink' });
  });

  app.use(createLinksRouter(store));
  app.use(express.static(PUBLIC_DIR));
  app.use(createRedirectRouter(store));

  app.use((err, req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Dữ liệu JSON không hợp lệ.' });
    }
    if (req.path.startsWith('/api/')) {
      console.error('[API Error]', err);
      return res.status(500).json({ error: 'Đã xảy ra lỗi máy chủ nội bộ.' });
    }
    console.error('[Server Error]', err);
    return res.status(500).send('Internal Server Error');
  });

  return app;
}
