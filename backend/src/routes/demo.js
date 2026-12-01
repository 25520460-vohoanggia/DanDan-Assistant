import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { seedDemoWorkspace } from '../services/demoSeedService.js';

export function createDemoRouter(store, requireAuth) {
  const router = express.Router();
  let activeResetPromise = null;

  router.post(
    '/reset',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (!activeResetPromise) {
        activeResetPromise = seedDemoWorkspace(store, req.user, { resetFirst: true }).finally(() => {
          activeResetPromise = null;
        });
      }
      const outcome = await activeResetPromise;
      return res.json({
        ok: true,
        message: 'Đã khôi phục dữ liệu trải nghiệm sạch cho không gian làm việc.',
        seededCounts: outcome.seededCounts,
        resetAt: new Date().toISOString()
      });
    })
  );

  return router;
}
