import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkRateLimit,
  hashPassword,
  isEnvPasscodeSet,
  issueSessionToken,
  sanitizeStudioPath,
  verifyEnvPasscode,
  verifyPasswordHash,
  verifySessionToken,
} from './server/auth.ts';
import {
  closeStore,
  createMessage,
  deleteMedia,
  deleteMessage,
  getAdminHash,
  getMediaBinary,
  getPortfolioConfig,
  getStoreInfo,
  initStore,
  listMedia,
  listMessages,
  markMessageRead,
  resetPortfolioConfig,
  saveMedia,
  savePortfolioConfig,
  setAdminHash,
} from './server/store.ts';
import {
  contactMessageSchema,
  mediaUploadSchema,
  passwordChangeSchema,
  passwordSchema,
  portfolioConfigSchema,
} from './server/validation.ts';
import type { PortfolioConfig } from './src/types/portfolio.ts';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (fs.existsSync(DIST_DIR) && process.env.npm_lifecycle_event !== 'dev');

function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction): void {
  if (!verifySessionToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  await initStore();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    const info = getStoreInfo();
    res.json({
      ok: true,
      database: info.connected ? 'connected' : 'local',
    });
  });

  // Public portfolio data (excludes secret studio path and internal auth state)
  app.get('/api/portfolio', async (_req, res) => {
    try {
      const config = await getPortfolioConfig();
      res.json(config);
    } catch {
      res.status(500).json({ error: 'Failed to load portfolio' });
    }
  });

  // Secret path check endpoint (returns only boolean match, never reveals path)
  app.get('/api/studio/check-path', (req, res) => {
    const candidate = typeof req.query.segment === 'string' ? req.query.segment.trim() : '';
    const studioPath = sanitizeStudioPath();
    res.json({ matched: candidate.length > 0 && candidate === studioPath });
  });

  // Minimal public status for the studio gate
  app.get('/api/studio/status', async (_req, res) => {
    try {
      const envManaged = isEnvPasscodeSet();
      const existingHash = await getAdminHash();
      const info = getStoreInfo();
      res.json({
        configured: envManaged || Boolean(existingHash),
        envManaged,
        dbEngine: info.engine,
        dbConnected: info.connected,
        dbName: info.dbName,
      });
    } catch {
      res.status(500).json({ error: 'Failed to read status' });
    }
  });

  // One-time setup when ADMIN_PASSCODE env var is unset and no password exists yet
  app.post('/api/studio/setup', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`setup:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a moment.' });
      return;
    }
    if (isEnvPasscodeSet()) {
      res.status(409).json({ error: 'Studio passcode is managed via environment configuration.' });
      return;
    }
    const existingHash = await getAdminHash();
    if (existingHash) {
      res.status(409).json({ error: 'Studio password has already been configured.' });
      return;
    }
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    try {
      await setAdminHash(hashPassword(parsed.data.password));
      const token = issueSessionToken();
      res.status(201).json({ token });
    } catch {
      res.status(500).json({ error: 'Failed to configure password' });
    }
  });

  // Studio sign-in
  app.post('/api/studio/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Try again shortly.' });
      return;
    }
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid password.' });
      return;
    }

    let ok = false;
    if (isEnvPasscodeSet()) {
      ok = verifyEnvPasscode(parsed.data.password);
    } else {
      const existingHash = await getAdminHash();
      if (!existingHash) {
        res.status(409).json({ error: 'First-time setup required.' });
        return;
      }
      ok = verifyPasswordHash(parsed.data.password, existingHash);
    }

    if (!ok) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }

    res.json({ token: issueSessionToken() });
  });

  // Authenticated studio session info
  app.get('/api/studio/me', requireOwnerAuth, async (_req, res) => {
    const info = getStoreInfo();
    const envManaged = isEnvPasscodeSet();
    const existingHash = await getAdminHash();
    res.json({
      configured: envManaged || Boolean(existingHash),
      envManaged,
      dbEngine: info.engine,
      dbConnected: info.connected,
      dbName: info.dbName,
      studioPath: sanitizeStudioPath(),
    });
  });

  // Update portfolio configuration
  app.put('/api/studio/portfolio', requireOwnerAuth, async (req, res) => {
    const parsed = portfolioConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid portfolio configuration',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 6),
      });
      return;
    }
    try {
      const saved = await savePortfolioConfig({
        ...parsed.data,
        updatedAt: new Date().toISOString(),
      } as PortfolioConfig);
      res.json(saved);
    } catch {
      res.status(500).json({ error: 'Failed to save portfolio changes' });
    }
  });

  // Reset portfolio configuration to defaults
  app.post('/api/studio/portfolio/reset', requireOwnerAuth, async (_req, res) => {
    try {
      const saved = await resetPortfolioConfig();
      res.json(saved);
    } catch {
      res.status(500).json({ error: 'Failed to reset portfolio' });
    }
  });

  // Change password (when not overridden by ADMIN_PASSCODE env var)
  app.post('/api/studio/password', requireOwnerAuth, async (req, res) => {
    if (isEnvPasscodeSet()) {
      res.status(400).json({ error: 'Password is controlled by ADMIN_PASSCODE in environment variables.' });
      return;
    }
    const parsed = passwordChangeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const existingHash = await getAdminHash();
    if (!existingHash || !verifyPasswordHash(parsed.data.currentPassword, existingHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    await setAdminHash(hashPassword(parsed.data.newPassword));
    res.json({ ok: true });
  });

  // Public contact message submission
  app.post('/api/messages', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`msg:${ip}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Please wait before sending another message.' });
      return;
    }
    const parsed = contactMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete your name, email, and message.' });
      return;
    }
    try {
      const created = await createMessage(parsed.data);
      res.status(201).json({ id: created.id, ok: true });
    } catch {
      res.status(500).json({ error: 'Could not send message right now.' });
    }
  });

  // Protected inbox endpoints
  app.get('/api/studio/messages', requireOwnerAuth, async (_req, res) => {
    try {
      const messages = await listMessages();
      res.json(messages);
    } catch {
      res.status(500).json({ error: 'Failed to load messages' });
    }
  });

  app.patch('/api/studio/messages/:id', requireOwnerAuth, async (req, res) => {
    const id = req.params.id;
    const read = Boolean(req.body?.read);
    const updated = await markMessageRead(id, read);
    if (!updated) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/studio/messages/:id', requireOwnerAuth, async (req, res) => {
    const deleted = await deleteMessage(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    res.json({ ok: true });
  });

  // Protected image upload stored in MongoDB or local store
  app.post('/api/studio/media', requireOwnerAuth, async (req, res) => {
    const parsed = mediaUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid upload payload.' });
      return;
    }
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(
      parsed.data.dataUrl,
    );
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, WebP, and GIF images are supported.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be 4 MB or smaller.' });
      return;
    }
    const detectedMime = detectImageMime(buffer);
    if (!detectedMime) {
      res.status(400).json({ error: 'Uploaded file does not match a valid image signature.' });
      return;
    }
    const safeName = parsed.data.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    try {
      const asset = await saveMedia({ name: safeName, mimeType: detectedMime, buffer });
      res.status(201).json(asset);
    } catch {
      res.status(500).json({ error: 'Failed to store image' });
    }
  });

  app.get('/api/studio/media', requireOwnerAuth, async (_req, res) => {
    try {
      const assets = await listMedia();
      res.json(assets);
    } catch {
      res.status(500).json({ error: 'Failed to list media' });
    }
  });

  app.delete('/api/studio/media/:id', requireOwnerAuth, async (req, res) => {
    const deleted = await deleteMedia(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Media asset not found' });
      return;
    }
    res.json({ ok: true });
  });

  // Public binary image endpoint for uploaded assets
  app.get('/api/media/:id', async (req, res) => {
    const item = await getMediaBinary(req.params.id);
    if (!item) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', item.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(item.buffer);
  });

  // Return JSON 404 for unknown API routes instead of SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Mount Vite middleware in dev, serve dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await closeStore();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
