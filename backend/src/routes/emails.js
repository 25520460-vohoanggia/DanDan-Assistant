import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapEmailMessage, mapPersonalNote, mapSchedule } from '../store.js';
import { decryptSecret, encryptSecret } from '../services/cryptoService.js';
import { detectScheduleConflict } from '../services/aiAgentService.js';
import { getValidGoogleAccessToken, isGoogleAuthConfigured } from '../services/googleAuthService.js';
import { fetchEmailsFromGmailApi } from '../services/emailSyncService.js';
import {
  EMAIL_CATEGORIES,
  IMAP_PROVIDER_PRESETS,
  VALID_EVENT_CATEGORIES,
  VALID_PRIORITIES,
  fetchEmailsFromImap,
  getSampleEmails,
  resolveImapOptions,
  testImapConnection,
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

function normalizeSearchText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

async function resolveEffectiveImapForUser(store, userCtx) {
  const prefs =
    typeof store.getUserPreferences === 'function' ? await store.getUserPreferences(userCtx) : null;
  const userPass = prefs?.imapPassEnc ? decryptSecret(prefs.imapPassEnc) : '';

  if (prefs?.imapHost && prefs?.imapUser && userPass) {
    return {
      source: 'user',
      prefs,
      config: {
        provider: prefs.imapProvider || 'gmail',
        host: prefs.imapHost,
        port: prefs.imapPort || 993,
        secure: prefs.imapUseTls !== false,
        user: prefs.imapUser,
        pass: userPass
      }
    };
  }

  const envHost = String(process.env.IMAP_HOST || '').trim();
  const envUser = String(process.env.IMAP_USER || '').trim();
  const envPass = String(process.env.IMAP_PASS || '').trim();
  if (envHost && envUser && envPass) {
    return {
      source: 'env',
      prefs,
      config: {
        provider: 'custom',
        host: envHost,
        port: Number(process.env.IMAP_PORT || 993),
        secure: Number(process.env.IMAP_PORT || 993) === 993,
        user: envUser,
        pass: envPass
      }
    };
  }

  return { source: 'none', prefs, config: null };
}

function buildSafeImapSettingsDto(resolved) {
  const { source, prefs, config } = resolved;
  return {
    configured: source !== 'none',
    source,
    provider: config?.provider || prefs?.imapProvider || 'gmail',
    host: config?.host || prefs?.imapHost || 'imap.gmail.com',
    port: config?.port || prefs?.imapPort || 993,
    email: config?.user || prefs?.imapUser || '',
    useTls: config ? Boolean(config.secure) : prefs?.imapUseTls !== false,
    hasPassword: Boolean(config?.pass),
    lastSyncAt: prefs?.imapLastSyncAt || null,
    lastError: prefs?.imapLastError || '',
    presets: IMAP_PROVIDER_PRESETS
  };
}

export function createEmailsRouter(store, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const category = req.query?.category ? String(req.query.category).trim() : '';
      const proposalStatus = req.query?.proposalStatus ? String(req.query.proposalStatus).trim() : '';
      const priority = req.query?.priority ? String(req.query.priority).trim().toLowerCase() : '';
      const archivedParam = req.query?.archived ? String(req.query.archived).trim().toLowerCase() : 'active';
      const searchQuery = req.query?.q ? normalizeSearchText(req.query.q).trim() : '';

      const allRows = await store.listEmailMessages(req.user, { archived: 'all' });
      const allEmails = allRows.map(toEmailDto);
      const activeEmails = allEmails.filter((item) => !item.isArchived);
      const archivedCount = allEmails.length - activeEmails.length;

      const countsByCategory = {};
      for (const cat of EMAIL_CATEGORIES) {
        countsByCategory[cat] = 0;
      }
      let pendingEventCount = 0;
      let highPriorityCount = 0;

      for (const email of activeEmails) {
        const cat = countsByCategory[email.category] !== undefined ? email.category : 'Khác';
        countsByCategory[cat] = (countsByCategory[cat] || 0) + 1;
        if (email.proposalStatus === 'pending') {
          pendingEventCount += 1;
        }
        if (email.priority === 'high') {
          highPriorityCount += 1;
        }
      }

      let filtered =
        archivedParam === 'only'
          ? allEmails.filter((item) => item.isArchived)
          : archivedParam === 'all'
            ? allEmails
            : activeEmails;

      if (category && category !== 'all' && category !== 'Tất cả') {
        filtered = filtered.filter((item) => item.category === category);
      }
      if (proposalStatus && proposalStatus !== 'all') {
        filtered = filtered.filter((item) => item.proposalStatus === proposalStatus);
      }
      if (priority && priority !== 'all' && VALID_PRIORITIES.includes(priority)) {
        filtered = filtered.filter((item) => item.priority === priority);
      }
      if (searchQuery) {
        filtered = filtered.filter((item) => {
          const hay = normalizeSearchText(`${item.sender} ${item.subject} ${item.snippet}`);
          return hay.includes(searchQuery);
        });
      }

      const [imapResolved, googleState] = await Promise.all([
        resolveEffectiveImapForUser(store, req.user),
        getValidGoogleAccessToken(store, req.user).catch(() => ({ connected: false, hasGmailScope: false, email: '' }))
      ]);

      return res.json({
        emails: filtered,
        pendingEventCount,
        highPriorityCount,
        archivedCount,
        countsByCategory,
        imapConfigured: imapResolved.source !== 'none',
        imapEmail: imapResolved.config?.user || '',
        gmailConnected: Boolean(googleState.connected && googleState.hasGmailScope),
        googleEmail: googleState.email || '',
        googleOAuthConfigured: isGoogleAuthConfigured()
      });
    })
  );

  router.get(
    '/settings',
    requireAuth,
    asyncHandler(async (req, res) => {
      const [resolved, googleState] = await Promise.all([
        resolveEffectiveImapForUser(store, req.user),
        getValidGoogleAccessToken(store, req.user).catch(() => ({ connected: false, hasGmailScope: false, email: '' }))
      ]);
      return res.json({
        ...buildSafeImapSettingsDto(resolved),
        gmailConnected: Boolean(googleState.connected && googleState.hasGmailScope),
        googleEmail: googleState.email || '',
        googleOAuthConfigured: isGoogleAuthConfigured()
      });
    })
  );

  const testSettingsHandler = asyncHandler(async (req, res) => {
    const resolved = await resolveEffectiveImapForUser(store, req.user);
    const rawPassword = String(req.body?.appPassword ?? req.body?.password ?? '').replace(/\s+/g, '').trim();
    const effectivePass = rawPassword || resolved.config?.pass || '';

    const opts = resolveImapOptions({
      provider: req.body?.provider || resolved.config?.provider || 'gmail',
      host: req.body?.host || resolved.config?.host,
      port: req.body?.port || resolved.config?.port,
      secure: req.body?.useTls ?? resolved.config?.secure,
      user: req.body?.email || req.body?.user || resolved.config?.user,
      pass: effectivePass
    });

    const result = await testImapConnection(opts);
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.json(result);
  });

  const saveSettingsHandler = asyncHandler(async (req, res) => {
    const resolved = await resolveEffectiveImapForUser(store, req.user);
    const rawPassword = String(req.body?.appPassword ?? req.body?.password ?? '').replace(/\s+/g, '').trim();
    const existingPass = resolved.source === 'user' ? resolved.config?.pass || '' : '';
    const effectivePass = rawPassword || existingPass;

    const opts = resolveImapOptions({
      provider: req.body?.provider || resolved.prefs?.imapProvider || 'gmail',
      host: req.body?.host,
      port: req.body?.port,
      secure: req.body?.useTls,
      user: req.body?.email || req.body?.user,
      pass: effectivePass
    });

    if (!opts.user || !opts.user.includes('@')) {
      return res.status(400).json({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' });
    }
    if (!opts.host) {
      return res.status(400).json({ error: 'Vui lòng nhập địa chỉ máy chủ IMAP (ví dụ imap.gmail.com).' });
    }
    if (!opts.pass) {
      return res.status(400).json({ error: 'Vui lòng nhập Mật khẩu ứng dụng (App Password) để kết nối IMAP.' });
    }

    if (req.body?.testConnection !== false) {
      const testRes = await testImapConnection(opts);
      if (!testRes.ok) {
        return res.status(400).json({ error: testRes.error });
      }
    }

    const encrypted = encryptSecret(opts.pass);
    await store.upsertUserPreferences(req.user, {
      imapProvider: opts.provider,
      imapHost: opts.host,
      imapPort: opts.port,
      imapUser: opts.user,
      imapPassEnc: encrypted,
      imapUseTls: opts.secure,
      imapLastError: ''
    });

    const updated = await resolveEffectiveImapForUser(store, req.user);
    return res.json({
      ...buildSafeImapSettingsDto(updated),
      message: `Đã lưu kết nối IMAP cho ${opts.user}.`
    });
  });

  router.post('/settings/test', requireAuth, testSettingsHandler);
  router.post('/test', requireAuth, testSettingsHandler);
  router.put('/settings', requireAuth, saveSettingsHandler);
  router.post('/config', requireAuth, saveSettingsHandler);

  router.delete(
    '/settings',
    requireAuth,
    asyncHandler(async (req, res) => {
      await store.upsertUserPreferences(req.user, {
        imapProvider: 'gmail',
        imapHost: '',
        imapPort: 993,
        imapUser: '',
        imapPassEnc: '',
        imapUseTls: true,
        imapLastSyncAt: null,
        imapLastError: ''
      });
      const resolved = await resolveEffectiveImapForUser(store, req.user);
      return res.json({
        ...buildSafeImapSettingsDto(resolved),
        message: 'Đã ngắt kết nối hộp thư IMAP.'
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
      const requestedMode = String(req.body?.mode || 'auto').trim().toLowerCase();
      const requestedSource = String(req.body?.source || 'auto').trim().toLowerCase();
      const limit = Math.max(1, Math.min(30, Number(req.body?.limit || 15)));

      let source = 'sample-inbox';
      let rawFeed = [];
      let notice = '';

      const [imapResolved, googleState] = await Promise.all([
        resolveEffectiveImapForUser(store, req.user),
        getValidGoogleAccessToken(store, req.user).catch(() => ({ connected: false, hasGmailScope: false, accessToken: '' }))
      ]);

      if (requestedMode === 'sample') {
        rawFeed = getSampleEmails(new Date());
        notice = 'Đã nạp danh sách kiểm thử theo yêu cầu API.';
      } else if (
        requestedSource !== 'imap' &&
        googleState?.connected &&
        googleState?.hasGmailScope &&
        googleState?.accessToken
      ) {
        const gmailResult = await fetchEmailsFromGmailApi(googleState.accessToken, { maxResults: limit });
        source = 'gmail-api';
        rawFeed = gmailResult.emails || [];
        if (typeof store.upsertUserPreferences === 'function') {
          await store.upsertUserPreferences(req.user, {
            imapLastSyncAt: new Date().toISOString(),
            imapLastError: ''
          });
        }
        notice =
          rawFeed.length > 0
            ? `Đã đồng bộ ${rawFeed.length} email mới nhất từ Gmail (${googleState.email}).`
            : `Hộp thư Gmail (${googleState.email}) hiện chưa có thư mới.`;
      } else if (imapResolved.config) {
        const imapResult = await fetchEmailsFromImap({ ...imapResolved.config, limit });
        if (imapResult.available) {
          source = 'imap';
          rawFeed = imapResult.emails;
          if (typeof store.upsertUserPreferences === 'function') {
            await store.upsertUserPreferences(req.user, {
              imapLastSyncAt: new Date().toISOString(),
              imapLastError: ''
            });
          }
          notice =
            rawFeed.length > 0
              ? `Đã quét ${rawFeed.length} email mới nhất từ ${imapResolved.config.user}.`
              : `Hộp thư ${imapResolved.config.user} hiện chưa có email nào.`;
        } else {
          if (typeof store.upsertUserPreferences === 'function') {
            await store.upsertUserPreferences(req.user, {
              imapLastError: imapResult.warning || 'Không thể kết nối IMAP.'
            });
          }
          return res.status(400).json({
            error: imapResult.warning || 'Không thể đồng bộ hộp thư IMAP đã cấu hình.'
          });
        }
      } else {
        return res.status(400).json({
          error:
            'Chưa kết nối Gmail OAuth hoặc hộp thư IMAP thật. Hãy đăng nhập bằng Google hoặc nhập App Password trong Cài đặt IMAP.'
        });
      }

      const existingRows = await store.listEmailMessages(req.user, { archived: 'all' });
      const existingKeys = new Set(existingRows.map((row) => buildDedupeKey(toEmailDto(row))));

      const freshFeed = rawFeed.filter((item) => !existingKeys.has(buildDedupeKey(item)));
      if (freshFeed.length === 0) {
        return res.json({
          addedCount: 0,
          source,
          notice,
          emails: []
        });
      }

      const prepared = await Promise.all(freshFeed.map((item) => triageEmail(item)));
      const createdResult = await store.createEmailMessages(req.user, prepared);
      const emails = unwrapCreatedEmails(createdResult).map(toEmailDto);

      return res.json({
        addedCount: emails.length,
        source,
        notice,
        emails
      });
    })
  );

  router.patch(
    '/:id/archive',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'ID email không hợp lệ.' });
      }

      const isArchived = req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true;
      const updated = await store.updateEmailArchive(req.user, id, isArchived);
      if (!updated) {
        return res.status(404).json({ error: 'Không tìm thấy email.' });
      }

      return res.json({ email: toEmailDto(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'ID email không hợp lệ.' });
      }

      const deleted = await store.deleteEmailMessage(req.user, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy email.' });
      }

      return res.json({ deleted: true, id });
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

  function evaluateEmailAutopilotBucket(email, existingSchedules = []) {
    const blob = `${email.sender || ''} ${email.subject || ''} ${email.snippet || ''} ${email.body || ''}`.toLowerCase();
    const suspiciousDomain = /(\.xyz|\.top|\.click|\.vip|\.icu|\.apk\b|vcb-xacthuc|momo-xacthuc|m0m0)/i.test(blob);
    const phishingIntent = /(khóa tài khoản|khóa ví|xác thực sinh trắc học|sau 2 giờ|\[khẩn\]|cưỡng chế)/.test(blob) && /(http|xyz|top|otp|cccd)/.test(blob);

    if (suspiciousDomain || phishingIntent) {
      return {
        bucket: 'phishing',
        phishingRiskScore: suspiciousDomain ? 94 : 82,
        reasons: ['Tên miền đáng ngờ / Đe dọa khóa tài khoản yêu cầu xác thực'],
        conflict: null
      };
    }

    const isBill =
      email.category === 'Hóa đơn' ||
      email.extractedEvent?.kind === 'bill' ||
      /(cước internet|hóa đơn|tiền điện|thanh toán.*\d+[\.,]?\d*\s*(đ|vnd|k))/i.test(blob);

    if (isBill) {
      return {
        bucket: 'bills',
        phishingRiskScore: 5,
        reasons: [],
        conflict: null
      };
    }

    if (email.extractedEvent && email.extractedEvent.startTime) {
      const conflict = detectScheduleConflict(
        {
          title: email.extractedEvent.title || email.subject,
          startTime: email.extractedEvent.startTime,
          endTime: email.extractedEvent.endTime || null
        },
        existingSchedules
      );
      return {
        bucket: 'schedules',
        phishingRiskScore: 5,
        reasons: [],
        conflict
      };
    }

    return {
      bucket: 'newsletters',
      phishingRiskScore: 5,
      reasons: [],
      conflict: null
    };
  }

  router.post(
    '/autopilot-sync',
    requireAuth,
    asyncHandler(async (req, res) => {
      const commit = Boolean(req.body?.commit);
      const quarantinePhishing = req.body?.quarantinePhishing !== false;
      const requestedIds = Array.isArray(req.body?.emailIds)
        ? new Set(req.body.emailIds.map((v) => Number(v)))
        : null;

      const [emailRows, scheduleRows] = await Promise.all([
        store.listEmailMessages(req.user, { limit: 60, includeArchived: false }),
        store.listSchedules(req.user)
      ]);

      const activeEmails = (emailRows || []).map(toEmailDto);
      const existingSchedules = (scheduleRows || []).map(mapSchedule);

      const buckets = {
        schedules: [],
        bills: [],
        phishing: [],
        newsletters: []
      };

      activeEmails.forEach((email) => {
        const evalMeta = evaluateEmailAutopilotBucket(email, existingSchedules);
        buckets[evalMeta.bucket].push({
          ...email,
          autopilot: evalMeta
        });
      });

      const counts = {
        schedules: buckets.schedules.length,
        pendingSchedules: buckets.schedules.filter((e) => e.proposalStatus === 'pending').length,
        bills: buckets.bills.length,
        pendingBills: buckets.bills.filter((e) => e.proposalStatus !== 'confirmed').length,
        phishing: buckets.phishing.length,
        newsletters: buckets.newsletters.length
      };

      if (!commit) {
        return res.json({
          committed: false,
          buckets,
          counts
        });
      }

      const shouldInclude = (email) => !requestedIds || requestedIds.has(Number(email.id));

      const scheduleTargets = buckets.schedules.filter(
        (e) => e.proposalStatus === 'pending' && e.extractedEvent?.startTime && shouldInclude(e)
      );
      const billTargets = buckets.bills.filter(
        (e) => e.proposalStatus !== 'confirmed' && shouldInclude(e)
      );
      const phishingTargets = quarantinePhishing
        ? buckets.phishing.filter((e) => !e.isArchived && shouldInclude(e))
        : [];

      const createdSchedules = [];
      const createdNotes = [];
      const updatedEmails = [];
      const quarantinedIds = [];

      await Promise.all([
        ...scheduleTargets.map(async (email) => {
          const ev = email.extractedEvent;
          const rawCat = ev.category || 'work';
          const category = VALID_EVENT_CATEGORIES.includes(rawCat) ? rawCat : 'work';
          const createdSched = await store.createSchedule(req.user, {
            title: String(ev.title || email.subject).trim().slice(0, 160),
            description: `Email Autopilot từ ${email.sender}: ${email.subject}`,
            startTime: new Date(ev.startTime).toISOString(),
            endTime: ev.endTime ? new Date(ev.endTime).toISOString() : null,
            category,
            priority: VALID_PRIORITIES.includes(ev.priority) ? ev.priority : 'important_urgent',
            reminderMinutes: 15
          });
          const mappedSched = mapSchedule(createdSched);
          createdSchedules.push(mappedSched);

          const updatedRow = await store.updateEmailProposalStatus(req.user, email.id, 'confirmed', createdSched.id);
          if (updatedRow) updatedEmails.push(toEmailDto(updatedRow));
        }),
        ...billTargets.map(async (email) => {
          const ev = email.extractedEvent || {};
          const billTitle = String(ev.title || email.subject).trim().slice(0, 160);
          const createdNoteRow = await store.createNote(req.user, {
            title: billTitle,
            content: `${email.snippet || email.body || ''}\nNguồn email: ${email.sender}`.trim(),
            category: 'deadline',
            dueAt: ev.startTime && !Number.isNaN(Date.parse(ev.startTime)) ? new Date(ev.startTime).toISOString() : null,
            isPinned: true,
            isDone: false,
            tags: ['hóa đơn', 'email-autopilot']
          });
          createdNotes.push(mapPersonalNote(createdNoteRow));

          const updatedRow = await store.updateEmailProposalStatus(req.user, email.id, 'confirmed', null);
          if (updatedRow) updatedEmails.push(toEmailDto(updatedRow));
        }),
        ...phishingTargets.map(async (email) => {
          await store.updateEmailProposalStatus(req.user, email.id, 'dismissed', null);
          const archivedRow = await store.updateEmailArchive(req.user, email.id, true);
          quarantinedIds.push(email.id);
          if (archivedRow) updatedEmails.push(toEmailDto(archivedRow));
        })
      ]);

      return res.json({
        committed: true,
        createdSchedules,
        createdNotes,
        updatedEmails,
        quarantinedIds,
        counts,
        summary: `Đã thêm ${createdSchedules.length} lịch hẹn, ${createdNotes.length} hạn đóng cước và cách ly ${quarantinedIds.length} email lừa đảo.`
      });
    })
  );

  return router;
}
