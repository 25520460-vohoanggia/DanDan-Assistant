import {
  computeNextDigestIso,
  computeNextMidnightIso,
  runDigestForUser
} from './newsDigestService.js';

const DEFAULT_INTERVAL_HOURS = 4;

/**
 * Creates the Stage 2 background scheduler for 4-hour AI news digests
 * and daily 00:00 (Asia/Ho_Chi_Minh) news retention cleanup.
 */
export function createStage2Scheduler({ store, logger = console, intervalHours } = {}) {
  const configuredHours = Number(intervalHours ?? process.env.NEWS_DIGEST_INTERVAL_HOURS ?? DEFAULT_INTERVAL_HOURS);
  const safeIntervalHours = Number.isFinite(configuredHours) && configuredHours > 0 ? configuredHours : DEFAULT_INTERVAL_HOURS;
  const intervalMs = safeIntervalHours * 60 * 60 * 1000;

  let running = false;
  let digestTimer = null;
  let cleanupTimer = null;
  let nextDigestAt = computeNextDigestIso(new Date(), safeIntervalHours);
  let nextCleanupAt = computeNextMidnightIso(new Date());

  async function executeDigestTick() {
    nextDigestAt = computeNextDigestIso(new Date(), safeIntervalHours);
    if (typeof store?.listAllUserIdentities !== 'function') {
      return;
    }

    try {
      const users = (await store.listAllUserIdentities()) || [];
      for (const user of users) {
        try {
          await runDigestForUser(store, user);
        } catch (err) {
          logger?.error?.('[Scheduler] Digest error for user', user?.id, err?.message || err);
        }
      }
    } catch (err) {
      logger?.error?.('[Scheduler] Failed to list users for digest:', err?.message || err);
    }
  }

  async function executeCleanupTick() {
    try {
      if (typeof store?.cleanupNewsRetention === 'function') {
        await store.cleanupNewsRetention(null, new Date().toISOString());
      }
    } catch (err) {
      logger?.error?.('[Scheduler] Midnight news cleanup error:', err?.message || err);
    } finally {
      // Advance 1s past midnight to guarantee computing the following midnight
      nextCleanupAt = computeNextMidnightIso(new Date(Date.now() + 1000));
      if (running) {
        scheduleNextMidnightCleanup();
      }
    }
  }

  function scheduleNextMidnightCleanup() {
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    const targetMs = Date.parse(nextCleanupAt);
    const delayMs = Number.isFinite(targetMs) ? Math.max(1000, targetMs - Date.now()) : 24 * 60 * 60 * 1000;
    cleanupTimer = setTimeout(() => {
      void executeCleanupTick();
    }, delayMs);
    cleanupTimer.unref?.();
  }

  function start() {
    if (process.env.DISABLE_BACKGROUND_JOBS === 'true') {
      running = false;
      nextDigestAt = computeNextDigestIso(new Date(), safeIntervalHours);
      nextCleanupAt = computeNextMidnightIso(new Date());
      return getStatus();
    }

    if (running) {
      return getStatus();
    }

    running = true;
    nextDigestAt = computeNextDigestIso(new Date(), safeIntervalHours);
    nextCleanupAt = computeNextMidnightIso(new Date());

    digestTimer = setInterval(() => {
      void executeDigestTick();
    }, intervalMs);
    digestTimer.unref?.();

    scheduleNextMidnightCleanup();
    return getStatus();
  }

  function stop() {
    running = false;
    if (digestTimer) {
      clearInterval(digestTimer);
      digestTimer = null;
    }
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
  }

  function getStatus() {
    return {
      nextDigestAt,
      nextCleanupAt,
      intervalHours: safeIntervalHours,
      running
    };
  }

  return {
    start,
    stop,
    getStatus
  };
}
