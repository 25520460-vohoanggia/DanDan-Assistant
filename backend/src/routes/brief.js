import { Router } from 'express';
import {
  AVAILABLE_WATCHLIST,
  getMorningBrief,
  normalizeWatchlistIds,
  synthesizeExecutiveBrief,
  fetchMorningArticles
} from '../services/morningBriefService.js';
import { calculateFinanceSummary } from '../services/financeService.js';

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function createBriefRouter(store, requireAuth) {
  const router = Router();

  router.get(
    '/morning',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawTopics = req.query?.topics ? String(req.query.topics).split(',') : undefined;
      const forceRefresh = String(req.query?.refresh || '') === 'true';
      const payload = await getMorningBrief({
        store,
        userCtx: req.user,
        requestedTopics: rawTopics,
        forceRefresh
      });
      return res.json(payload);
    })
  );

  router.post(
    '/synthesize',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawTopics = Array.isArray(req.body?.topics) ? req.body.topics : undefined;
      const watchlist = normalizeWatchlistIds(rawTopics);
      if (req.body?.saveWatchlist && typeof store.upsertUserPreferences === 'function') {
        await store.upsertUserPreferences(req.user, { morningWatchlist: watchlist });
      }
      const [{ articles }, allTx] = await Promise.all([
        fetchMorningArticles({ forceRefresh: Boolean(req.body?.forceRefresh) }),
        store.getAllFinanceTransactionsForSummary(req.user)
      ]);
      const financeSummary = calculateFinanceSummary(allTx || []);
      const digestBullets = await synthesizeExecutiveBrief({ articles, watchlist, financeSummary });
      return res.json({
        digestBullets,
        watchlist,
        synthesizedAt: new Date().toISOString()
      });
    })
  );

  router.put(
    '/watchlist',
    requireAuth,
    asyncHandler(async (req, res) => {
      const raw = req.body?.watchlist;
      if (!Array.isArray(raw) || raw.length === 0) {
        return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 chủ đề trong Watchlist.' });
      }
      const watchlist = normalizeWatchlistIds(raw);
      if (typeof store.upsertUserPreferences === 'function') {
        await store.upsertUserPreferences(req.user, { morningWatchlist: watchlist });
      }
      return res.json({
        watchlist,
        availableWatchlist: AVAILABLE_WATCHLIST
      });
    })
  );

  return router;
}
