import { createApp } from '../backend/src/app.js';

let appPromise = null;

/**
 * Lazily initializes and caches the Express app per warm Vercel function instance.
 */
async function getApp() {
  if (!appPromise) {
    appPromise = createApp()
      .then(({ app }) => app)
      .catch((err) => {
        appPromise = null;
        console.error('[Vercel Serverless Init Error]:', err);
        throw err;
      });
  }
  return appPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    // Normalize URL: Ensure Express receives /api prefix even if Vercel rewrite strips it
    if (req.url && !req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }
    return app(req, res);
  } catch (err) {
    console.error('[Vercel Handler Error]:', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Lỗi khởi động máy chủ API trên Vercel: ' + (err.message || String(err))
      });
    }
  }
}
