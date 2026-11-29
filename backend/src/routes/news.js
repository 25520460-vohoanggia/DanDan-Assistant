import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { DEFAULT_NEWS_TOPICS, mapNewsItem } from '../store.js';
import {
  AVAILABLE_NEWS_TOPICS,
  computeNextDigestIso,
  computeNextMidnightIso,
  runDigestForUser,
  validateCustomRssFeed
} from '../services/newsDigestService.js';

function normalizeSearchText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function toMappedNewsItem(row) {
  if (!row || typeof row !== 'object') return row;
  if ('ai_highlights' in row || 'is_saved' in row || 'expires_at' in row || 'fetched_at' in row) {
    return mapNewsItem(row);
  }
  return row;
}

export function createNewsRouter(store, requireAuth, scheduler) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawCategory = req.query?.category ? String(req.query.category).trim() : undefined;
      const rawSavedOnly = req.query?.savedOnly;
      const searchQuery = req.query?.q ? normalizeSearchText(req.query.q).trim() : '';
      const savedOnly =
        rawSavedOnly === 'true' || rawSavedOnly === '1'
          ? true
          : rawSavedOnly === 'false' || rawSavedOnly === '0'
            ? false
            : undefined;

      const filteredRows = await store.listNewsItems(req.user, {
        category: rawCategory || undefined,
        savedOnly
      });

      const allRows =
        rawCategory || savedOnly !== undefined
          ? await store.listNewsItems(req.user, {})
          : filteredRows;

      let items = filteredRows.map(toMappedNewsItem);
      if (searchQuery) {
        items = items.filter((item) => {
          const hay = normalizeSearchText(`${item.title} ${item.summary} ${item.source}`);
          return hay.includes(searchQuery);
        });
      }
      const allMapped = allRows.map(toMappedNewsItem);
      const total = allMapped.length;
      const savedCount = allMapped.filter((item) => Boolean(item.isSaved)).length;
      const unsavedCount = total - savedCount;

      const schedulerStatus = scheduler?.getStatus?.();
      const nextDigestAt = schedulerStatus?.nextDigestAt || computeNextDigestIso();
      const nextCleanupAt = schedulerStatus?.nextCleanupAt || computeNextMidnightIso();

      return res.json({
        items,
        stats: {
          total,
          savedCount,
          unsavedCount,
          nextDigestAt,
          nextCleanupAt
        }
      });
    })
  );

  router.get(
    '/preferences',
    requireAuth,
    asyncHandler(async (req, res) => {
      const prefs =
        typeof store.getUserPreferences === 'function'
          ? await store.getUserPreferences(req.user)
          : { newsTopics: [...DEFAULT_NEWS_TOPICS], customRssFeeds: [] };
      return res.json({
        topics: prefs.newsTopics?.length ? prefs.newsTopics : [...DEFAULT_NEWS_TOPICS],
        customFeeds: prefs.customRssFeeds || [],
        availableTopics: AVAILABLE_NEWS_TOPICS
      });
    })
  );

  router.put(
    '/preferences',
    requireAuth,
    asyncHandler(async (req, res) => {
      const validIds = new Set(AVAILABLE_NEWS_TOPICS.map((t) => t.id));
      const requestedTopics = Array.isArray(req.body?.topics)
        ? Array.from(
            new Set(
              req.body.topics.map((t) => String(t || '').trim().toLowerCase()).filter((t) => validIds.has(t))
            )
          )
        : undefined;

      if (requestedTopics && requestedTopics.length === 0) {
        return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 chủ đề tin tức.' });
      }

      let sanitizedFeeds;
      if (req.body?.customFeeds !== undefined) {
        if (!Array.isArray(req.body.customFeeds)) {
          return res.status(400).json({ error: 'Danh sách nguồn RSS tùy chỉnh không hợp lệ.' });
        }
        const deduped = new Map();
        for (const rawFeed of req.body.customFeeds.slice(0, 15)) {
          const valid = validateCustomRssFeed(rawFeed);
          if (!valid) {
            return res.status(400).json({
              error: `URL nguồn RSS không hợp lệ hoặc không an toàn: ${String(rawFeed?.url || '(trống)')}`
            });
          }
          deduped.set(valid.url.toLowerCase(), valid);
        }
        sanitizedFeeds = Array.from(deduped.values());
      }

      const updated = await store.upsertUserPreferences(req.user, {
        ...(requestedTopics ? { newsTopics: requestedTopics } : {}),
        ...(sanitizedFeeds !== undefined ? { customRssFeeds: sanitizedFeeds } : {})
      });

      return res.json({
        topics: updated.newsTopics,
        customFeeds: updated.customRssFeeds,
        availableTopics: AVAILABLE_NEWS_TOPICS,
        message: 'Đã lưu tùy chọn chủ đề và nguồn tin RSS.'
      });
    })
  );

  router.post(
    '/refresh',
    requireAuth,
    asyncHandler(async (req, res) => {
      const categories = req.body?.categories;
      const maxItems = req.body?.maxItems;
      const result = await runDigestForUser(store, req.user, { categories, maxItems });
      const items = (result.items || []).map(toMappedNewsItem);

      return res.json({
        addedCount: result.addedCount,
        items,
        message:
          result.addedCount > 0
            ? `Đã cập nhật ${result.addedCount} tin tức AI mới.`
            : 'Các tin tức AI mới nhất đã có trong bảng tin của bạn.'
      });
    })
  );

  router.patch(
    '/:id/save',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID tin tức không hợp lệ.' });
      }

      const isSaved = Boolean(req.body?.isSaved);
      const updated = await store.setNewsSaved(req.user, id, isSaved);
      if (!updated) {
        return res.status(404).json({ error: 'Không tìm thấy tin tức.' });
      }

      return res.json({ item: toMappedNewsItem(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID tin tức không hợp lệ.' });
      }

      const deleted = await store.deleteNewsItem(req.user, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy tin tức.' });
      }

      return res.json({ deleted: true, id });
    })
  );

  router.post(
    '/cleanup',
    requireAuth,
    asyncHandler(async (req, res) => {
      const simulatePastIso = req.body?.simulatePastIso;
      if (simulatePastIso !== undefined && simulatePastIso !== null && simulatePastIso !== '') {
        if (Number.isNaN(Date.parse(String(simulatePastIso)))) {
          return res.status(400).json({ error: 'Thời gian mô phỏng không hợp lệ (ISO string).' });
        }
      }

      const cutoffIso = simulatePastIso ? new Date(simulatePastIso).toISOString() : new Date().toISOString();
      const cleanupResult = await store.cleanupNewsRetention(req.user, cutoffIso);
      const remainingRows = await store.listNewsItems(req.user, {});

      return res.json({
        deletedUnsaved: Number(cleanupResult?.deletedUnsaved || 0),
        deletedExpiredSaved: Number(cleanupResult?.deletedExpiredSaved || 0),
        remainingCount: remainingRows.length
      });
    })
  );

  return router;
}
