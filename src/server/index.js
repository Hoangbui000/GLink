import { createApp } from './app.js';
import { createDatabase } from './db.js';

const port = Number.parseInt(process.env.PORT || '3000', 10);
const host = process.env.HOST || '0.0.0.0';
const dbPath = process.env.DB_PATH || 'data/glink.db';

const store = createDatabase(dbPath);
const app = createApp(store);

const server = app.listen(port, host, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log(`GLink đang chạy tại http://localhost:${actualPort}`);
});

function shutdown() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
