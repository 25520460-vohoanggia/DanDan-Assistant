import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  ExecuteProposalsSchema,
  executeApprovedProposals,
  generateDailyBriefing,
  planAssistantCommand
} from '../services/aiAgentService.js';

export function createAiRouter(store, requireAuth) {
  const router = express.Router();
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

  router.use(requireAuth);
  router.use(limiter);

  router.post(
    '/command',
    asyncHandler(async (req, res) => {
      const { text, imageBase64, imageMimeType } = req.body || {};
      const result = await planAssistantCommand({
        store,
        userCtx: req.user,
        text,
        imageBase64,
        imageMimeType
      });
      return res.json(result);
    })
  );

  router.post(
    '/execute',
    asyncHandler(async (req, res) => {
      const parsed = ExecuteProposalsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Dữ liệu hành động gửi lên không hợp lệ. Vui lòng kiểm tra lại tiêu đề, thời gian hoặc số tiền.'
        });
      }

      const execution = await executeApprovedProposals({
        store,
        userCtx: req.user,
        proposals: parsed.data.proposals
      });

      return res.json(execution);
    })
  );

  router.get(
    '/briefing',
    asyncHandler(async (req, res) => {
      const briefing = await generateDailyBriefing({ store, userCtx: req.user });
      return res.json({ ok: true, briefing });
    })
  );

  return router;
}
