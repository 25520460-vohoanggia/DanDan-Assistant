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
        throw err;
      });
  }
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  return app(req, res);
}
