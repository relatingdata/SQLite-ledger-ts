import express from 'express';
import cors from 'cors';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { coreCallRouter } from './routes/core-call.js';

// The backend serves the core middleware's frontend API (core/api.ts):
// every screen's call is one request of its protocol, POSTed to
// /api/call. A call checks its own session; a few (signing in, a
// customer registering at the terminal) need none.
const app = express();
app.use(cors());

const __dirname = dirname(fileURLToPath(import.meta.url));
function getAppVersion(): string {
  return readFileSync(join(__dirname, '../../VERSION'), 'utf-8').trim();
}

app.get('/api/health', (_req, res) => res.json({ ok: true, appVersion: getAppVersion() }));
app.use('/api/call', express.text({ type: () => true }), coreCallRouter);

const PORT = Number(process.env.PORT ?? 3001);
const server = app.listen(PORT, () => {
  console.log(`Entities backend listening on http://localhost:${PORT}`);
});
// A real, cross-platform (pure Node net API, no OS-specific tool)
// clear error on port conflict - Node's own default behavior here is
// already to fail loudly (an unhandled 'error' event throws), never a
// silent fallback like Vite's own default; this only makes the real
// cause immediately, unambiguously clear rather than a generic stack
// trace, matching the same principle now applied to the frontend
// (see frontend/vite.config.ts's own strictPort).
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use by another real process - stop it first (this backend never falls back to a different port).`);
    process.exit(1);
  }
  throw err;
});
