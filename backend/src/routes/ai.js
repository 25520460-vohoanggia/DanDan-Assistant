import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  analyzeScamWithGemini,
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
      const { text, imageBase64, imageMimeType, context, history } = req.body || {};
      const result = await planAssistantCommand({
        store,
        userCtx: req.user,
        text,
        imageBase64,
        imageMimeType,
        clientContext: context,
        history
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

  router.post(
    '/scam-scan',
    asyncHandler(async (req, res) => {
      const redactedText = String(req.body?.redactedText || req.body?.text || '').trim();
      if (!redactedText) {
        return res.status(400).json({ error: 'Vui lòng dán tin nhắn hoặc đường dẫn cần kiểm tra.' });
      }
      const localSignals = req.body?.localSignals && typeof req.body.localSignals === 'object' ? req.body.localSignals : {};
      const analysis = await analyzeScamWithGemini({ redactedText, localSignals });
      return res.json({ ok: true, ...analysis });
    })
  );

  return router;
}
