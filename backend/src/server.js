import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '0.0.0.0';
const isDevMode = process.argv.includes('--dev') || process.env.DEV_VITE === 'true';
const distDir = path.join(rootDir, 'dist');
const distIndexPath = path.join(distDir, 'index.html');

try {
  const { app, db, scheduler } = await createApp({
    mountFrontend: async (expressApp) => {
      if (isDevMode) {
        const { createServer } = await import('vite');
        const vite = await createServer({
          configFile: path.join(rootDir, 'web', 'vite.config.js'),
          server: { middlewareMode: true },
          appType: 'spa'
        });
        expressApp.use(vite.middlewares);
        return;
      }

      if (fs.existsSync(distIndexPath)) {
        expressApp.use(
          express.static(distDir, {
            setHeaders(res, filePath) {
              if (filePath.endsWith('sw.js')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
                res.setHeader('Service-Worker-Allowed', '/');
              } else if (filePath.endsWith('manifest.webmanifest')) {
                res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
                res.setHeader('Cache-Control', 'public, max-age=3600');
              } else if (filePath.endsWith('.png')) {
                res.setHeader('Content-Type', 'image/png');
                res.setHeader('Cache-Control', 'public, max-age=86400');
              } else if (filePath.endsWith('.svg')) {
                res.setHeader('Content-Type', 'image/svg+xml');
              }
            }
          })
        );
        expressApp.get('*', (req, res) => {
          if (/\.(png|svg|ico|webmanifest|js|css|wasm)$/i.test(req.path || '')) {
            return res.status(404).end();
          }
          return res.sendFile(distIndexPath);
        });
      }
    }
  });

  const isServerless = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
  if (!isServerless && process.env.DISABLE_BACKGROUND_JOBS !== 'true') {
    scheduler.start();
  }

  app.listen(PORT, HOST, () => {
    const uiMode = isDevMode
      ? 'vite-dev'
      : fs.existsSync(distIndexPath)
        ? 'static-dist'
        : 'api-only';
    console.log(
      `Life OS Unified Server (Stage 2) running on http://${HOST}:${PORT} [ui=${uiMode}, db=${db.mode}, jobs=${scheduler.getStatus().running ? 'on' : 'off'}]`
    );
  });
} catch (err) {
  console.error('\n[Server Startup Error]', err.message);
  console.error(err);
  process.exit(1);
}
