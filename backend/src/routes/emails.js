import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapEmailMessage, mapSchedule } from '../store.js';
import {
  EMAIL_CATEGORIES,
  VALID_EVENT_CATEGORIES,
  fetchEmailsFromImap,
  getSampleEmails,
  triageEmail
} from '../services/emailTriageService.js';

function toEmailDto(row) {
  if (!row) return null;
  if ('proposalStatus' in row && !('proposal_status' in row)) {
    return row;
  }
  return mapEmailMessage(row);
}

function unwrapCreatedEmails(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.emails)) return result.emails;
  if (Array.isArray(result?.rows)) return result.rows;
  return [];
}

function buildDedupeKey(item) {
  if (item.externalId) return `ext:${String(item.externalId).trim().toLowerCase()}`;
  return `ss:${String(item.sender || '').trim().toLowerCase()}|${String(item.subject || '').trim().toLowerCase()}`;
}

export function createEmailsRouter(store, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const category = req.query?.category ? String(req.query.category).trim() : '';
      const proposalStatus = req.query?.proposalStatus ? String(req.query.proposalStatus).trim() : '';

      const allRows = await store.listEmailMessages(req.user, {});
      const allEmails = allRows.map(toEmailDto);

      const countsByCategory = {};
      for (const cat of EMAIL_CATEGORIES) {
        countsByCategory[cat] = 0;
      }
      let pendingEventCount = 0;

      for (const email of allEmails) {
        const cat = countsByCategory[email.category] !== undefined ? email.category : 'Khác';
        countsByCategory[cat] = (countsByCategory[cat] || 0) + 1;
        if (email.proposalStatus === 'pending') {
          pendingEventCount += 1;
        }
      }

      let filtered = allEmails;
      if (category && category !== 'all' && category !== 'Tất cả') {
        filtered = filtered.filter((item) => item.category === category);
      }
      if (proposalStatus && proposalStatus !== 'all') {
        filtered = filtered.filter((item) => item.proposalStatus === proposalStatus);
      }

      return res.json({
        emails: filtered,
        pendingEventCount,
        countsByCategory
      });
    })
  );

  router.post(
    '/ingest',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawList = Array.isArray(req.body?.emails)
        ? req.body.emails
        : req.body && (req.body.subject !== undefined || req.body.body !== undefined || req.body.sender !== undefined)
          ? [req.body]
          : [];

      if (rawList.length === 0) {
        return res.status(400).json({ error: 'Vui lòng cung cấp danh sách hoặc nội dung email cần phân tích.' });
      }

      const invalid = rawList.some(
        (item) => !String(item?.subject || '').trim() && !String(item?.body || item?.text || '').trim()
      );
      if (invalid) {
        return res.status(400).json({ error: 'Mỗi email phải có ít nhất tiêu đề hoặc nội dung.' });
      }

      const prepared = await Promise.all(rawList.map((item) => triageEmail(item)));
      const createdResult = await store.createEmailMessages(req.user, prepared);
      const emails = unwrapCreatedEmails(createdResult).map(toEmailDto);

      return res.status(201).json({
        addedCount: emails.length,
        emails
      });
    })
  );

  router.post(
    '/sync',
    requireAuth,
    asyncHandler(async (req, res) => {
      let source = 'sample-inbox';
      let rawFeed = [];

      const imapResult = await fetchEmailsFromImap();
      if (imapResult.available && imapResult.emails.length > 0) {
        source = 'imap';
        rawFeed = imapResult.emails;
      } else {
        rawFeed = getSampleEmails(new Date());
      }

      const existingRows = await store.listEmailMessages(req.user, {});
      const existingKeys = new Set(existingRows.map((row) => buildDedupeKey(toEmailDto(row))));

      const freshFeed = rawFeed.filter((item) => !existingKeys.has(buildDedupeKey(item)));
      if (freshFeed.length === 0) {
        return res.json({
          addedCount: 0,
          source,
          emails: []
        });
      }

      const prepared = await Promise.all(freshFeed.map((item) => triageEmail(item)));
      const createdResult = await store.createEmailMessages(req.user, prepared);
      const emails = unwrapCreatedEmails(createdResult).map(toEmailDto);

      return res.json({
        addedCount: emails.length,
        source,
        emails
      });
    })
  );

  router.post(
    '/:id/confirm-event',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'ID email không hợp lệ.' });
      }

      const existingRow = await store.getEmailMessageById(req.user, id);
      if (!existingRow) {
        return res.status(404).json({ error: 'Không tìm thấy email.' });
      }

      const existing = toEmailDto(existingRow);
      if (existing.proposalStatus === 'confirmed' && existing.linkedScheduleId) {
        return res.status(409).json({ error: 'Sự kiện từ email này đã được xác nhận thêm vào lịch trước đó.' });
      }

      const extracted = existing.extractedEvent || {};
      const title = String(req.body?.title ?? extracted.title ?? '').trim();
      const startTimeRaw = String(req.body?.startTime ?? extracted.startTime ?? '').trim();
      const rawCategory = req.body?.category ?? extracted.category ?? 'reminder';
      const category = VALID_EVENT_CATEGORIES.includes(rawCategory) ? rawCategory : 'reminder';
      const reminderMinutes = Math.max(0, Number(req.body?.reminderMinutes ?? extracted.reminderMinutes ?? 15));
      const description = String(
        req.body?.description ?? `Tự động trích xuất từ email: ${existing.sender} — ${existing.subject}`
      ).trim();

      if (!title) {
        return res.status(400).json({ error: 'Không có tiêu đề sự kiện để thêm vào lịch.' });
      }
      if (!startTimeRaw || Number.isNaN(Date.parse(startTimeRaw))) {
        return res.status(400).json({ error: 'Thời gian bắt đầu sự kiện không hợp lệ (ISO string).' });
      }

      const createdSchedule = await store.createSchedule(req.user, {
        title,
        description,
        startTime: new Date(startTimeRaw).toISOString(),
        endTime: null,
        category,
        reminderMinutes
      });

      const updatedEmail = await store.updateEmailProposalStatus(req.user, id, 'confirmed', createdSchedule.id);

      return res.json({
        email: toEmailDto(updatedEmail),
        schedule: mapSchedule(createdSchedule)
      });
    })
  );

  router.post(
    '/:id/dismiss-event',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'ID email không hợp lệ.' });
      }

      const existingRow = await store.getEmailMessageById(req.user, id);
      if (!existingRow) {
        return res.status(404).json({ error: 'Không tìm thấy email.' });
      }

      const updatedEmail = await store.updateEmailProposalStatus(req.user, id, 'dismissed', null);
      return res.json({ email: toEmailDto(updatedEmail) });
    })
  );

  return router;
}
