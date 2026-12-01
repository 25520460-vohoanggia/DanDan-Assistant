import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { answerFromPersonalNotes } from '../services/aiAgentService.js';

const VALID_NOTE_CATEGORIES = new Set([
  'deadline',
  'work',
  'personal',
  'finance',
  'meeting',
  'todo',
  'reference'
]);

export function createNotesRouter(store, requireAuth) {
  const router = express.Router();
  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const category = req.query.category ? String(req.query.category) : 'all';
      const pinnedOnly = req.query.pinned === 'true';
      const q = req.query.q ? String(req.query.q).trim() : '';
      const notes = await store.listNotes(req.user, { category, pinnedOnly, q });
      return res.json({ notes });
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const title = String(req.body?.title || '').trim();
      const content = String(req.body?.content || '').trim();
      const category = VALID_NOTE_CATEGORIES.has(req.body?.category) ? req.body.category : 'personal';
      const dueAt = req.body?.dueAt ? String(req.body.dueAt).trim() : null;
      const isPinned = Boolean(req.body?.isPinned);
      const tags = Array.isArray(req.body?.tags) ? req.body.tags.map(String) : [];

      if (!title) {
        return res.status(400).json({ error: 'Vui lòng nhập tiêu đề ghi chú.' });
      }
      if (dueAt && Number.isNaN(Date.parse(dueAt))) {
        return res.status(400).json({ error: 'Thời hạn (dueAt) không hợp lệ.' });
      }

      const note = await store.createNote(req.user, {
        title,
        content,
        category,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
        isPinned,
        tags
      });
      return res.status(201).json({ note });
    })
  );

  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) {
        return res.status(400).json({ error: 'Mã ghi chú không hợp lệ.' });
      }

      const patch = {};
      if (req.body?.title !== undefined) {
        const nextTitle = String(req.body.title).trim();
        if (!nextTitle) return res.status(400).json({ error: 'Tiêu đề ghi chú không được trống.' });
        patch.title = nextTitle;
      }
      if (req.body?.content !== undefined) patch.content = String(req.body.content);
      if (req.body?.category !== undefined && VALID_NOTE_CATEGORIES.has(req.body.category)) {
        patch.category = req.body.category;
      }
      if (req.body?.dueAt !== undefined) {
        patch.dueAt = req.body.dueAt ? new Date(req.body.dueAt).toISOString() : null;
      }
      if (req.body?.isPinned !== undefined) patch.isPinned = Boolean(req.body.isPinned);
      if (req.body?.isDone !== undefined) patch.isDone = Boolean(req.body.isDone);
      if (req.body?.tags !== undefined) patch.tags = Array.isArray(req.body.tags) ? req.body.tags.map(String) : [];

      const updated = await store.updateNote(req.user, id, patch);
      if (!updated) {
        return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
      }
      return res.json({ note: updated });
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) {
        return res.status(400).json({ error: 'Mã ghi chú không hợp lệ.' });
      }
      const deleted = await store.deleteNote(req.user, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
      }
      return res.json({ deleted: true });
    })
  );

  router.post(
    '/ask',
    asyncHandler(async (req, res) => {
      const question = String(req.body?.question || '').trim();
      if (!question) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi cần tìm trong kho ghi chú.' });
      }
      const notes = await store.listNotes(req.user);
      const reply = await answerFromPersonalNotes({ notes, question });
      return res.json({ ok: true, ...reply });
    })
  );

  return router;
}
