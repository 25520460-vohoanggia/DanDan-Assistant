import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import { VIETNAM_CITIES } from './services/weatherService.js';
import { DEFAULT_EQUIPPED_ITEMS } from './services/fishingService.js';

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    googleId: row.google_id || null,
    avatarUrl: row.avatar_url || '',
    authProvider: row.auth_provider || 'local',
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    googleCalendarConnected: Boolean(row.google_calendar_connected),
    googleCalendarId: row.google_calendar_id || 'primary',
    createdAt: row.created_at
  };
}

export function mapSchedule(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    startTime: row.start_time,
    endTime: row.end_time,
    category: row.category,
    priority: row.priority || 'other',
    isCompleted: Boolean(row.is_completed),
    reminderMinutes: row.reminder_minutes,
    source: row.source,
    externalId: row.external_id || row.external_event_id || null,
    externalEventId: row.external_event_id || row.external_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapTimer(row) {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    durationSeconds: row.duration_seconds,
    targetTime: row.target_time,
    status: row.status,
    createdAt: row.created_at
  };
}

export function mapFinanceTransaction(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    platform: row.platform,
    type: row.type,
    amount: Number(row.amount) || 0,
    currency: row.currency || 'VND',
    category: row.category,
    description: row.description,
    transactionTime: toIso(row.transaction_time),
    source: row.source || 'manual',
    rawNotification: row.raw_notification || '',
    isFlagged: Boolean(row.is_flagged),
    note: row.note || '',
    createdAt: toIso(row.created_at)
  };
}

export function mapPersonalNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title || '',
    content: row.content || '',
    category: row.category || 'personal',
    dueAt: row.due_at ? toIso(row.due_at) : null,
    isPinned: Boolean(row.is_pinned),
    isDone: Boolean(row.is_done),
    tags: parseJsonArray(row.tags),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

export function mapHealthLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    logDate: typeof row.log_date === 'string' ? row.log_date.slice(0, 10) : toIso(row.log_date)?.slice(0, 10),
    sleepHours: Number(row.sleep_hours) || 0,
    sleepQuality: row.sleep_quality || 'good',
    steps: Number(row.steps) || 0,
    energyScore: Number(row.energy_score) || 80,
    waterMl: Number(row.water_ml) || 2000,
    notes: row.notes || '',
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_NEWS_TOPICS = ['tech', 'vietnam', 'business', 'world'];

export function computeNextMidnightIso(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const baseMs = Number.isNaN(date.getTime()) ? Date.now() : date.getTime();
  const vnTimeMs = baseMs + VN_OFFSET_MS;
  const nextMidnightVnMs = (Math.floor(vnTimeMs / DAY_MS) + 1) * DAY_MS;
  return new Date(nextMidnightVnMs - VN_OFFSET_MS).toISOString();
}

export function computeSavedExpiryIso(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const baseMs = Number.isNaN(date.getTime()) ? Date.now() : date.getTime();
  return new Date(baseMs + 7 * DAY_MS).toISOString();
}

function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? String(value) : new Date(parsed).toISOString();
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function mapNewsItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    source: row.source || '',
    url: row.url || '',
    category: row.category || 'general',
    summary: row.summary || '',
    aiHighlights: parseJsonArray(row.ai_highlights),
    isSaved: Boolean(row.is_saved),
    expiresAt: toIso(row.expires_at),
    fetchedAt: toIso(row.fetched_at),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

export function mapEmailMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    externalId: row.external_id || null,
    sender: row.sender || '',
    subject: row.subject || '',
    snippet: row.snippet || '',
    body: row.body || '',
    category: row.category || 'Khác',
    priority: row.priority || 'normal',
    extractedEvent: parseJsonObject(row.extracted_event_json),
    proposalStatus: row.proposal_status || 'none',
    linkedScheduleId: row.linked_schedule_id ?? null,
    isArchived: Boolean(row.is_archived),
    receivedAt: toIso(row.received_at),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

export function mapUserPreferences(row) {
  const topics = parseJsonArray(row?.news_topics).filter(Boolean);
  const rawCustom = parseJsonArray(row?.custom_rss_feeds);
  const customFeeds = rawCustom.filter((f) => f && f.url && f.kind !== 'morning_watchlist' && f.kind !== 'finance_budget');
  const watchlistEntry = rawCustom.find((f) => f && f.kind === 'morning_watchlist');
  const budgetEntry = rawCustom.find((f) => f && f.kind === 'finance_budget');
  const morningWatchlist = Array.isArray(watchlistEntry?.topics) ? watchlistEntry.topics : null;
  const parsedBudget = Number(budgetEntry?.weeklyBudgetVnd);
  const weeklyBudgetVnd = Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.round(parsedBudget) : null;
  return {
    newsTopics: topics.length > 0 ? topics : [...DEFAULT_NEWS_TOPICS],
    customRssFeeds: customFeeds,
    morningWatchlist,
    weeklyBudgetVnd,
    imapProvider: row?.imap_provider || 'gmail',
    imapHost: row?.imap_host || '',
    imapPort: Number(row?.imap_port || 993),
    imapUser: row?.imap_user || '',
    imapPassEnc: row?.imap_pass_enc || '',
    imapUseTls: row?.imap_use_tls === undefined ? true : Boolean(row.imap_use_tls),
    imapLastSyncAt: toIso(row?.imap_last_sync_at),
    imapLastError: row?.imap_last_error || '',
    googleAccessTokenEnc: row?.google_access_token_enc || '',
    googleRefreshTokenEnc: row?.google_refresh_token_enc || '',
    googleTokenExpiry: row?.google_token_expiry ? Number(row.google_token_expiry) : null,
    googleScopes: row?.google_scopes || '',
    emailNotifyEnabled: row?.email_notify_enabled === undefined ? true : Boolean(row.email_notify_enabled),
    emailNotifyDigest: row?.email_notify_digest === undefined ? true : Boolean(row.email_notify_digest),
    emailNotifySecurity: row?.email_notify_security === undefined ? true : Boolean(row.email_notify_security),
    updatedAt: toIso(row?.updated_at)
  };
}

export function mergeUserPreferencesData(currentRow, patch = {}) {
  const current = mapUserPreferences(currentRow);
  const newsTopics =
    Array.isArray(patch.newsTopics) && patch.newsTopics.length > 0 ? patch.newsTopics : current.newsTopics;
  const customFeeds = Array.isArray(patch.customRssFeeds) ? patch.customRssFeeds : current.customRssFeeds;
  const morningWatchlist =
    Array.isArray(patch.morningWatchlist) && patch.morningWatchlist.length > 0
      ? patch.morningWatchlist
      : current.morningWatchlist;
  const patchBudget = Number(patch.weeklyBudgetVnd);
  const weeklyBudgetVnd =
    Number.isFinite(patchBudget) && patchBudget > 0 ? Math.round(patchBudget) : current.weeklyBudgetVnd;
  const customRssFeeds = [
    ...customFeeds,
    ...(morningWatchlist ? [{ kind: 'morning_watchlist', topics: morningWatchlist }] : []),
    ...(weeklyBudgetVnd ? [{ kind: 'finance_budget', weeklyBudgetVnd }] : [])
  ];

  return {
    news_topics: newsTopics,
    custom_rss_feeds: customRssFeeds,
    imap_provider: patch.imapProvider !== undefined ? String(patch.imapProvider || 'gmail') : current.imapProvider,
    imap_host: patch.imapHost !== undefined ? String(patch.imapHost || '').trim() : current.imapHost,
    imap_port: patch.imapPort !== undefined ? Number(patch.imapPort) || 993 : current.imapPort,
    imap_user: patch.imapUser !== undefined ? String(patch.imapUser || '').trim() : current.imapUser,
    imap_pass_enc: patch.imapPassEnc !== undefined ? String(patch.imapPassEnc || '') : current.imapPassEnc,
    imap_use_tls:
      patch.imapUseTls !== undefined ? (patch.imapUseTls ? 1 : 0) : current.imapUseTls ? 1 : 0,
    imap_last_sync_at:
      patch.imapLastSyncAt !== undefined ? patch.imapLastSyncAt : current.imapLastSyncAt,
    imap_last_error:
      patch.imapLastError !== undefined ? String(patch.imapLastError || '') : current.imapLastError,
    google_access_token_enc:
      patch.googleAccessTokenEnc !== undefined ? String(patch.googleAccessTokenEnc || '') : current.googleAccessTokenEnc,
    google_refresh_token_enc:
      patch.googleRefreshTokenEnc !== undefined ? String(patch.googleRefreshTokenEnc || '') : current.googleRefreshTokenEnc,
    google_token_expiry:
      patch.googleTokenExpiry !== undefined ? (patch.googleTokenExpiry ? Number(patch.googleTokenExpiry) : null) : current.googleTokenExpiry,
    google_scopes:
      patch.googleScopes !== undefined ? String(patch.googleScopes || '') : current.googleScopes,
    email_notify_enabled:
      patch.emailNotifyEnabled !== undefined ? (patch.emailNotifyEnabled ? 1 : 0) : current.emailNotifyEnabled ? 1 : 0,
    email_notify_digest:
      patch.emailNotifyDigest !== undefined ? (patch.emailNotifyDigest ? 1 : 0) : current.emailNotifyDigest ? 1 : 0,
    email_notify_security:
      patch.emailNotifySecurity !== undefined ? (patch.emailNotifySecurity ? 1 : 0) : current.emailNotifySecurity ? 1 : 0
  };
}

/**
 * SQL-backed store (used for Direct PostgreSQL DATABASE_URL or local SQLite).
 */
export function createSqlStore(db) {
  return {
    mode: db.dialect,
    async close() {
      await db.close();
    },

    async findUserByEmail(email) {
      return db.get('SELECT * FROM users WHERE email = ?', [email]);
    },
    async findUserByGoogleId(googleId) {
      if (!googleId) return null;
      return db.get('SELECT * FROM users WHERE google_id = ?', [String(googleId)]);
    },
    async getUserById(userCtx) {
      return db.get('SELECT * FROM users WHERE id = ?', [userCtx.id]);
    },
    async createLocalUser({ email, passwordHash, fullName, cityObj }) {
      return db.get(
        `INSERT INTO users (email, password_hash, full_name, city, latitude, longitude, auth_provider)
         VALUES (?, ?, ?, ?, ?, ?, 'local') RETURNING *`,
        [email, passwordHash, fullName, cityObj.name, cityObj.latitude, cityObj.longitude]
      );
    },
    async upsertGoogleUser({ googleId, email, fullName, avatarUrl, cityObj }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanGoogleId = String(googleId || '').trim();
      const existing =
        (cleanGoogleId ? await db.get('SELECT * FROM users WHERE google_id = ?', [cleanGoogleId]) : null) ||
        (cleanEmail ? await db.get('SELECT * FROM users WHERE email = ?', [cleanEmail]) : null);

      if (existing) {
        return db.get(
          `UPDATE users
           SET google_id = COALESCE(?, google_id),
               avatar_url = COALESCE(NULLIF(?, ''), avatar_url),
               full_name = CASE WHEN TRIM(COALESCE(full_name, '')) = '' THEN ? ELSE full_name END,
               auth_provider = 'google',
               google_calendar_connected = 1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ? RETURNING *`,
          [cleanGoogleId || null, avatarUrl || '', fullName || cleanEmail.split('@')[0], existing.id]
        );
      }

      const targetCity = cityObj || VIETNAM_CITIES[0];
      return db.get(
        `INSERT INTO users (
           email, password_hash, full_name, google_id, avatar_url, auth_provider,
           city, latitude, longitude, google_calendar_connected
         )
         VALUES (?, '', ?, ?, ?, 'google', ?, ?, ?, 1) RETURNING *`,
        [
          cleanEmail,
          fullName || cleanEmail.split('@')[0],
          cleanGoogleId || null,
          avatarUrl || '',
          targetCity.name,
          targetCity.latitude,
          targetCity.longitude
        ]
      );
    },
    async updateUserProfile(userCtx, { fullName, city, latitude, longitude }) {
      return db.get(
        `UPDATE users
         SET full_name = ?, city = ?, latitude = ?, longitude = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? RETURNING *`,
        [fullName, city, latitude, longitude, userCtx.id]
      );
    },
    async saveGoogleTokens(userId, { accessToken, refreshToken, expiryMs }) {
      await db.run(
        `UPDATE users
         SET google_calendar_connected = 1,
             google_access_token = ?,
             google_refresh_token = COALESCE(?, google_refresh_token),
             google_token_expiry = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [accessToken, refreshToken || null, expiryMs, userId]
      );
    },
    async updateGoogleAccessToken(userId, accessToken, expiryMs) {
      await db.run('UPDATE users SET google_access_token = ?, google_token_expiry = ? WHERE id = ?', [
        accessToken,
        expiryMs,
        userId
      ]);
    },
    async disconnectGoogle(userCtx) {
      await db.run(
        `UPDATE users
         SET google_calendar_connected = 0, google_access_token = NULL, google_refresh_token = NULL, google_token_expiry = NULL
         WHERE id = ?`,
        [userCtx.id]
      );
    },

    async listSchedules(userCtx, { category, completed, from, to } = {}) {
      let sql = 'SELECT * FROM schedules WHERE user_id = ?';
      const params = [userCtx.id];
      if (category) {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (completed === 'true' || completed === 'false') {
        sql += ' AND is_completed = ?';
        params.push(completed === 'true' ? 1 : 0);
      }
      if (from) {
        sql += ' AND start_time >= ?';
        params.push(from);
      }
      if (to) {
        sql += ' AND start_time <= ?';
        params.push(to);
      }
      sql += ` ORDER BY is_completed ASC, start_time ASC, CASE priority WHEN 'important_urgent' THEN 1 WHEN 'not_important_urgent' THEN 2 ELSE 3 END ASC`;
      return db.all(sql, params);
    },
    async listUpcomingSchedules(userCtx, limit = 3) {
      return db.all(
        `SELECT * FROM schedules WHERE user_id = ? AND is_completed = 0 ORDER BY start_time ASC, CASE priority WHEN 'important_urgent' THEN 1 WHEN 'not_important_urgent' THEN 2 ELSE 3 END ASC LIMIT ?`,
        [userCtx.id, limit]
      );
    },
    async getScheduleById(userCtx, id) {
      return db.get('SELECT * FROM schedules WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async createSchedule(userCtx, data) {
      return db.get(
        `INSERT INTO schedules (user_id, title, description, start_time, end_time, category, priority, reminder_minutes, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'local') RETURNING *`,
        [
          userCtx.id,
          data.title,
          data.description,
          data.startTime,
          data.endTime,
          data.category,
          data.priority || 'other',
          data.reminderMinutes
        ]
      );
    },
    async updateSchedule(userCtx, id, data) {
      return db.get(
        `UPDATE schedules
         SET title = ?, description = ?, start_time = ?, end_time = ?, category = ?, priority = ?,
             is_completed = ?, reminder_minutes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ? RETURNING *`,
        [
          data.title,
          data.description,
          data.startTime,
          data.endTime,
          data.category,
          data.priority || 'other',
          data.isCompleted,
          data.reminderMinutes,
          id,
          userCtx.id
        ]
      );
    },
    async patchSchedule(userCtx, id, patch = {}) {
      const sets = [];
      const params = [];
      if (patch.title !== undefined) {
        sets.push('title = ?');
        params.push(patch.title);
      }
      if (patch.description !== undefined) {
        sets.push('description = ?');
        params.push(patch.description);
      }
      if (patch.startTime !== undefined) {
        sets.push('start_time = ?');
        params.push(patch.startTime);
      }
      if (patch.endTime !== undefined) {
        sets.push('end_time = ?');
        params.push(patch.endTime);
      }
      if (patch.category !== undefined) {
        sets.push('category = ?');
        params.push(patch.category);
      }
      if (patch.priority !== undefined) {
        sets.push('priority = ?');
        params.push(patch.priority || 'other');
      }
      if (patch.isCompleted !== undefined) {
        sets.push('is_completed = ?');
        params.push(patch.isCompleted ? 1 : 0);
      }
      if (patch.reminderMinutes !== undefined) {
        sets.push('reminder_minutes = ?');
        params.push(patch.reminderMinutes);
      }
      if (sets.length === 0) {
        return db.get('SELECT * FROM schedules WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      }
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id, userCtx.id);
      return db.get(`UPDATE schedules SET ${sets.join(', ')} WHERE id = ? AND user_id = ? RETURNING *`, params);
    },
    async deleteSchedule(userCtx, id) {
      const res = await db.run('DELETE FROM schedules WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },
    async upsertExternalSchedule(userCtx, { title, description, startTime, endTime, category, externalId, externalEventId }) {
      const extKey = String(externalEventId || externalId || '').trim();
      if (!extKey) return null;
      const existing = await db.get(
        `SELECT id FROM schedules WHERE user_id = ? AND (external_event_id = ? OR external_id = ?) LIMIT 1`,
        [userCtx.id, extKey, extKey]
      );
      if (existing) {
        return db.get(
          `UPDATE schedules
           SET title = ?, description = ?, start_time = ?, end_time = ?, external_id = ?, external_event_id = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND user_id = ? RETURNING *`,
          [title, description, startTime, endTime, extKey, extKey, existing.id, userCtx.id]
        );
      }
      return db.get(
        `INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id, external_event_id)
         VALUES (?, ?, ?, ?, ?, ?, 'google_calendar', ?, ?) RETURNING *`,
        [userCtx.id, title, description, startTime, endTime, category, extKey, extKey]
      );
    },
    async listLocalUnsyncedSchedules(userCtx) {
      return db.all(
        "SELECT * FROM schedules WHERE user_id = ? AND source = 'local' AND external_event_id IS NULL AND external_id IS NULL",
        [userCtx.id]
      );
    },
    async markScheduleExternalId(userCtx, id, externalId) {
      await db.run(
        'UPDATE schedules SET external_id = ?, external_event_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
        [externalId, externalId, id, userCtx.id]
      );
    },

    async listTimers(userCtx) {
      return db.all('SELECT * FROM timers WHERE user_id = ? ORDER BY created_at DESC LIMIT 30', [userCtx.id]);
    },
    async getActiveTimer(userCtx) {
      return db.get(
        `SELECT * FROM timers WHERE user_id = ? AND status = 'running' ORDER BY target_time ASC LIMIT 1`,
        [userCtx.id]
      );
    },
    async getTimerById(userCtx, id) {
      return db.get('SELECT * FROM timers WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async createTimer(userCtx, { label, durationSeconds, targetTime }) {
      return db.get(
        `INSERT INTO timers (user_id, label, duration_seconds, target_time, status)
         VALUES (?, ?, ?, ?, 'running') RETURNING *`,
        [userCtx.id, label, durationSeconds, targetTime]
      );
    },
    async updateTimerStatus(userCtx, id, status) {
      return db.get('UPDATE timers SET status = ? WHERE id = ? AND user_id = ? RETURNING *', [
        status,
        id,
        userCtx.id
      ]);
    },
    async deleteTimer(userCtx, id) {
      const res = await db.run('DELETE FROM timers WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },

    async listSyncLogs(userCtx) {
      return db.all('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [userCtx.id]);
    },
    async addSyncLog(userCtx, { provider, status, syncedCount, message }) {
      await db.run(
        `INSERT INTO sync_logs (user_id, provider, status, synced_count, message) VALUES (?, ?, ?, ?, ?)`,
        [userCtx.id, provider, status, syncedCount, message]
      );
    },

    async listAllUserIdentities() {
      const rows = await db.all('SELECT id, email, full_name, city FROM users ORDER BY id ASC');
      return rows.map((row) => ({
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        city: row.city
      }));
    },

    async listNewsItems(userCtx, { category, savedOnly } = {}) {
      let sql = 'SELECT * FROM news_items WHERE user_id = ?';
      const params = [userCtx.id];
      if (category && category !== 'all') {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (savedOnly === true || savedOnly === 'true') {
        sql += ' AND is_saved = 1';
      }
      sql += ' ORDER BY is_saved DESC, fetched_at DESC, id DESC';
      return db.all(sql, params);
    },
    async getNewsItemById(userCtx, id) {
      return db.get('SELECT * FROM news_items WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async createNewsBatch(userCtx, items = []) {
      if (!Array.isArray(items) || items.length === 0) return [];
      const existing = await db.all('SELECT url, title FROM news_items WHERE user_id = ?', [userCtx.id]);
      const seenUrls = new Set(
        existing.map((r) => String(r.url || '').trim().toLowerCase()).filter(Boolean)
      );
      const seenTitles = new Set(
        existing.map((r) => String(r.title || '').trim().toLowerCase()).filter(Boolean)
      );

      const inserted = [];
      for (const item of items) {
        const title = String(item?.title || '').trim();
        const url = String(item?.url || '').trim();
        if (!title) continue;
        const normUrl = url.toLowerCase();
        const normTitle = title.toLowerCase();
        if ((normUrl && seenUrls.has(normUrl)) || seenTitles.has(normTitle)) continue;

        const isSaved = Boolean(item.isSaved);
        const fetchedAt = toIso(item.fetchedAt) || new Date().toISOString();
        const expiresAt =
          toIso(item.expiresAt) || (isSaved ? computeSavedExpiryIso(fetchedAt) : computeNextMidnightIso(fetchedAt));
        const aiHighlights = Array.isArray(item.aiHighlights) ? item.aiHighlights : [];

        const row = await db.get(
          `INSERT INTO news_items (
             user_id, auth_uid, title, source, url, category, summary, ai_highlights, is_saved, expires_at, fetched_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
          [
            userCtx.id,
            userCtx.authUid || null,
            title,
            String(item.source || '').trim(),
            url,
            String(item.category || 'general').trim() || 'general',
            String(item.summary || '').trim(),
            JSON.stringify(aiHighlights),
            isSaved ? 1 : 0,
            expiresAt,
            fetchedAt
          ]
        );
        if (row) inserted.push(row);
        if (normUrl) seenUrls.add(normUrl);
        seenTitles.add(normTitle);
      }
      return inserted;
    },
    async setNewsSaved(userCtx, id, isSaved) {
      const savedFlag = Boolean(isSaved);
      const expiresAt = savedFlag ? computeSavedExpiryIso(new Date()) : computeNextMidnightIso(new Date());
      return db.get(
        `UPDATE news_items
         SET is_saved = ?, expires_at = ?
         WHERE id = ? AND user_id = ? RETURNING *`,
        [savedFlag ? 1 : 0, expiresAt, id, userCtx.id]
      );
    },
    async deleteNewsItem(userCtx, id) {
      const res = await db.run('DELETE FROM news_items WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },
    async cleanupNewsRetention(userOrNull, nowIso = new Date().toISOString()) {
      const cutoff = toIso(nowIso) || new Date().toISOString();
      if (userOrNull?.id) {
        const unsavedRes = await db.run(
          'DELETE FROM news_items WHERE user_id = ? AND is_saved = 0 AND expires_at <= ?',
          [userOrNull.id, cutoff]
        );
        const savedRes = await db.run(
          'DELETE FROM news_items WHERE user_id = ? AND is_saved = 1 AND expires_at <= ?',
          [userOrNull.id, cutoff]
        );
        return {
          deletedUnsaved: unsavedRes.changes,
          deletedExpiredSaved: savedRes.changes
        };
      }
      const unsavedRes = await db.run('DELETE FROM news_items WHERE is_saved = 0 AND expires_at <= ?', [cutoff]);
      const savedRes = await db.run('DELETE FROM news_items WHERE is_saved = 1 AND expires_at <= ?', [cutoff]);
      return {
        deletedUnsaved: unsavedRes.changes,
        deletedExpiredSaved: savedRes.changes
      };
    },

    async listEmailMessages(userCtx, { category, proposalStatus, priority, archived } = {}) {
      let sql = 'SELECT * FROM email_messages WHERE user_id = ?';
      const params = [userCtx.id];
      if (category && category !== 'all' && category !== 'Tất cả') {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (proposalStatus && proposalStatus !== 'all') {
        sql += ' AND proposal_status = ?';
        params.push(proposalStatus);
      }
      if (priority && priority !== 'all') {
        sql += ' AND priority = ?';
        params.push(priority);
      }
      if (archived === 'only') {
        sql += ' AND is_archived = 1';
      } else if (archived !== 'all') {
        sql += ' AND (is_archived = 0 OR is_archived IS NULL)';
      }
      sql += ' ORDER BY received_at DESC, id DESC';
      return db.all(sql, params);
    },
    async getEmailMessageById(userCtx, id) {
      return db.get('SELECT * FROM email_messages WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async createEmailMessages(userCtx, emails = []) {
      if (!Array.isArray(emails) || emails.length === 0) return [];
      const existing = await db.all(
        'SELECT external_id FROM email_messages WHERE user_id = ? AND external_id IS NOT NULL',
        [userCtx.id]
      );
      const seenExt = new Set(existing.map((r) => String(r.external_id)));

      const inserted = [];
      for (const email of emails) {
        const externalId = email?.externalId ? String(email.externalId).trim() : null;
        if (externalId && seenExt.has(externalId)) continue;

        const body = String(email?.body || '');
        const snippet = String(email?.snippet || body.slice(0, 160)).trim();
        const extractedEvent = email?.extractedEvent || null;
        const proposalStatus = email?.proposalStatus || (extractedEvent ? 'pending' : 'none');
        const receivedAt = toIso(email?.receivedAt) || new Date().toISOString();

        const row = await db.get(
          `INSERT INTO email_messages (
             user_id, auth_uid, external_id, sender, subject, snippet, body, category, priority,
             extracted_event_json, proposal_status, linked_schedule_id, received_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
          [
            userCtx.id,
            userCtx.authUid || null,
            externalId,
            String(email?.sender || '').trim(),
            String(email?.subject || '').trim(),
            snippet,
            body,
            String(email?.category || 'Khác'),
            String(email?.priority || 'normal'),
            extractedEvent ? JSON.stringify(extractedEvent) : null,
            proposalStatus,
            email?.linkedScheduleId ?? null,
            receivedAt
          ]
        );
        if (row) inserted.push(row);
        if (externalId) seenExt.add(externalId);
      }
      return inserted;
    },
    async updateEmailProposalStatus(userCtx, id, status, linkedScheduleId = null) {
      return db.get(
        `UPDATE email_messages
         SET proposal_status = ?, linked_schedule_id = ?
         WHERE id = ? AND user_id = ? RETURNING *`,
        [status, linkedScheduleId ?? null, id, userCtx.id]
      );
    },
    async updateEmailArchive(userCtx, id, isArchived) {
      return db.get(
        `UPDATE email_messages
         SET is_archived = ?
         WHERE id = ? AND user_id = ? RETURNING *`,
        [isArchived ? 1 : 0, id, userCtx.id]
      );
    },
    async deleteEmailMessage(userCtx, id) {
      const res = await db.run('DELETE FROM email_messages WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },
    async getUserPreferences(userCtx) {
      const row = await db.get('SELECT * FROM user_preferences WHERE user_id = ?', [userCtx.id]);
      return mapUserPreferences(row);
    },
    async upsertUserPreferences(userCtx, patch = {}) {
      const current = await db.get('SELECT * FROM user_preferences WHERE user_id = ?', [userCtx.id]);
      const merged = mergeUserPreferencesData(current, patch);
      const topicsValue = db.dialect === 'sqlite' ? JSON.stringify(merged.news_topics) : merged.news_topics;
      const feedsValue = db.dialect === 'sqlite' ? JSON.stringify(merged.custom_rss_feeds) : merged.custom_rss_feeds;

      const row = await db.get(
        `INSERT INTO user_preferences (
           user_id, auth_uid, news_topics, custom_rss_feeds, imap_provider, imap_host, imap_port,
           imap_user, imap_pass_enc, imap_use_tls, imap_last_sync_at, imap_last_error,
           google_access_token_enc, google_refresh_token_enc, google_token_expiry, google_scopes,
           email_notify_enabled, email_notify_digest, email_notify_security, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id) DO UPDATE SET
           news_topics = excluded.news_topics,
           custom_rss_feeds = excluded.custom_rss_feeds,
           imap_provider = excluded.imap_provider,
           imap_host = excluded.imap_host,
           imap_port = excluded.imap_port,
           imap_user = excluded.imap_user,
           imap_pass_enc = excluded.imap_pass_enc,
           imap_use_tls = excluded.imap_use_tls,
           imap_last_sync_at = excluded.imap_last_sync_at,
           imap_last_error = excluded.imap_last_error,
           google_access_token_enc = excluded.google_access_token_enc,
           google_refresh_token_enc = excluded.google_refresh_token_enc,
           google_token_expiry = excluded.google_token_expiry,
           google_scopes = excluded.google_scopes,
           email_notify_enabled = excluded.email_notify_enabled,
           email_notify_digest = excluded.email_notify_digest,
           email_notify_security = excluded.email_notify_security,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          userCtx.id,
          userCtx.authUid || null,
          topicsValue,
          feedsValue,
          merged.imap_provider,
          merged.imap_host,
          merged.imap_port,
          merged.imap_user,
          merged.imap_pass_enc,
          merged.imap_use_tls,
          merged.imap_last_sync_at,
          merged.imap_last_error,
          merged.google_access_token_enc,
          merged.google_refresh_token_enc,
          merged.google_token_expiry,
          merged.google_scopes,
          merged.email_notify_enabled,
          merged.email_notify_digest,
          merged.email_notify_security
        ]
      );
      return mapUserPreferences(row);
    },

    // --- Finance (Stage 3) ---
    async listFinanceTransactions(userCtx, { limit = 50, offset = 0, platform = null, type = null, category = null, q = '' } = {}) {
      let sql = 'SELECT * FROM finance_transactions WHERE user_id = ?';
      const params = [userCtx.id];
      if (platform) {
        sql += ' AND platform = ?';
        params.push(platform);
      }
      if (type) {
        sql += ' AND type = ?';
        params.push(type);
      }
      if (category) {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (q) {
        sql += ' AND (description LIKE ? OR raw_notification LIKE ?)';
        params.push(`%${q}%`, `%${q}%`);
      }
      sql += ' ORDER BY transaction_time DESC, id DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);
      const rows = await db.all(sql, params);
      return rows.map(mapFinanceTransaction);
    },
    async createFinanceTransaction(userCtx, payload) {
      const row = await db.get(
        `INSERT INTO finance_transactions (
           user_id, auth_uid, platform, type, amount, currency, category, description, transaction_time, source, raw_notification, is_flagged, note
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        [
          userCtx.id,
          userCtx.authUid || null,
          payload.platform || 'other',
          payload.type || 'expense',
          Number(payload.amount) || 0,
          payload.currency || 'VND',
          payload.category || 'Khác',
          String(payload.description || '').trim(),
          toIso(payload.transactionTime) || new Date().toISOString(),
          payload.source || 'manual',
          payload.rawNotification || '',
          payload.isFlagged ? 1 : 0,
          String(payload.note || '').trim()
        ]
      );
      return mapFinanceTransaction(row);
    },
    async deleteFinanceTransaction(userCtx, id) {
      const res = await db.run('DELETE FROM finance_transactions WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },
    async getAllFinanceTransactionsForSummary(userCtx) {
      const rows = await db.all('SELECT * FROM finance_transactions WHERE user_id = ? ORDER BY transaction_time DESC', [userCtx.id]);
      return rows.map(mapFinanceTransaction);
    },

    // --- Health & Lifestyle (Stage 3) ---
    async getHealthLogByDate(userCtx, logDate) {
      const dateStr = String(logDate || '').slice(0, 10);
      const row = await db.get('SELECT * FROM health_logs WHERE user_id = ? AND log_date = ?', [userCtx.id, dateStr]);
      return mapHealthLog(row);
    },
    async upsertHealthLog(userCtx, payload) {
      const dateStr = String(payload.logDate || new Date().toISOString()).slice(0, 10);
      const row = await db.get(
        `INSERT INTO health_logs (
           user_id, auth_uid, log_date, sleep_hours, sleep_quality, steps, energy_score, water_ml, notes, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id, log_date) DO UPDATE SET
           sleep_hours = excluded.sleep_hours,
           sleep_quality = excluded.sleep_quality,
           steps = excluded.steps,
           energy_score = excluded.energy_score,
           water_ml = excluded.water_ml,
           notes = excluded.notes,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          userCtx.id,
          userCtx.authUid || null,
          dateStr,
          Number(payload.sleepHours) || 7.0,
          payload.sleepQuality || 'good',
          Number(payload.steps) || 0,
          Number(payload.energyScore) || 80,
          Number(payload.waterMl) || 2000,
          String(payload.notes || '').trim()
        ]
      );
      return mapHealthLog(row);
    },
    async getRecentHealthLogs(userCtx, limitDays = 7) {
      const rows = await db.all(
        'SELECT * FROM health_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT ?',
        [userCtx.id, limitDays]
      );
      return rows.map(mapHealthLog);
    },

    // --- Personal Notes Vault ---
    async listNotes(userCtx, { category = null, pinnedOnly = false, q = '' } = {}) {
      let sql = 'SELECT * FROM personal_notes WHERE user_id = ?';
      const params = [userCtx.id];
      if (category && category !== 'all') {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (pinnedOnly) {
        sql += ' AND is_pinned = 1';
      }
      if (q) {
        sql += ' AND (title LIKE ? OR content LIKE ?)';
        params.push(`%${q}%`, `%${q}%`);
      }
      sql += ' ORDER BY is_pinned DESC, is_done ASC, updated_at DESC, id DESC';
      const rows = await db.all(sql, params);
      return rows.map(mapPersonalNote);
    },
    async getNoteById(userCtx, id) {
      const row = await db.get('SELECT * FROM personal_notes WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return mapPersonalNote(row);
    },
    async createNote(userCtx, payload) {
      const tagsValue =
        db.dialect === 'sqlite'
          ? JSON.stringify(Array.isArray(payload.tags) ? payload.tags : [])
          : Array.isArray(payload.tags)
            ? payload.tags
            : [];
      const row = await db.get(
        `INSERT INTO personal_notes (
           user_id, auth_uid, title, content, category, due_at, is_pinned, is_done, tags, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) RETURNING *`,
        [
          userCtx.id,
          userCtx.authUid || null,
          String(payload.title || '').trim(),
          String(payload.content || '').trim(),
          payload.category || 'personal',
          payload.dueAt ? toIso(payload.dueAt) : null,
          payload.isPinned ? 1 : 0,
          payload.isDone ? 1 : 0,
          tagsValue
        ]
      );
      return mapPersonalNote(row);
    },
    async updateNote(userCtx, id, patch = {}) {
      const existing = await db.get('SELECT * FROM personal_notes WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      if (!existing) return null;
      const tagsValue =
        patch.tags !== undefined
          ? db.dialect === 'sqlite'
            ? JSON.stringify(Array.isArray(patch.tags) ? patch.tags : [])
            : Array.isArray(patch.tags)
              ? patch.tags
              : []
          : existing.tags;
      const row = await db.get(
        `UPDATE personal_notes SET
           title = ?,
           content = ?,
           category = ?,
           due_at = ?,
           is_pinned = ?,
           is_done = ?,
           tags = ?,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?
         RETURNING *`,
        [
          patch.title !== undefined ? String(patch.title).trim() : existing.title,
          patch.content !== undefined ? String(patch.content).trim() : existing.content,
          patch.category !== undefined ? patch.category : existing.category,
          patch.dueAt !== undefined ? (patch.dueAt ? toIso(patch.dueAt) : null) : existing.due_at,
          patch.isPinned !== undefined ? (patch.isPinned ? 1 : 0) : existing.is_pinned,
          patch.isDone !== undefined ? (patch.isDone ? 1 : 0) : existing.is_done,
          tagsValue,
          id,
          userCtx.id
        ]
      );
      return mapPersonalNote(row);
    },
    async deleteNote(userCtx, id) {
      const res = await db.run('DELETE FROM personal_notes WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },

    // --- Focus Fishing (Pomodoro Game) ---
    async getOrCreateFishingProfile(userCtx) {
      const existing = await db.get('SELECT * FROM fishing_profiles WHERE user_id = ?', [userCtx.id]);
      if (existing) return existing;
      const defaultEquipped = JSON.stringify(DEFAULT_EQUIPPED_ITEMS);
      const emptyAchievements = JSON.stringify([]);
      await db.run(
        `INSERT INTO fishing_profiles (user_id, auth_uid, equipped_items, achievements)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO NOTHING`,
        [userCtx.id, userCtx.authUid || null, defaultEquipped, emptyAchievements]
      );
      return db.get('SELECT * FROM fishing_profiles WHERE user_id = ?', [userCtx.id]);
    },
    async updateFishingProfile(userCtx, patch = {}) {
      const existing = await this.getOrCreateFishingProfile(userCtx);
      const sets = [];
      const params = [];
      if (patch.characterGender !== undefined) {
        sets.push('character_gender = ?');
        params.push(patch.characterGender === 'male' ? 'male' : 'female');
      }
      if (patch.fpBalance !== undefined) {
        sets.push('fp_balance = ?');
        params.push(Math.max(0, Math.floor(Number(patch.fpBalance) || 0)));
      }
      if (patch.totalValidMinutes !== undefined) {
        sets.push('total_valid_minutes = ?');
        params.push(Math.max(0, Math.floor(Number(patch.totalValidMinutes) || 0)));
      }
      if (patch.completedSessions !== undefined) {
        sets.push('completed_sessions = ?');
        params.push(Math.max(0, Math.floor(Number(patch.completedSessions) || 0)));
      }
      if (patch.currentStreak !== undefined) {
        sets.push('current_streak = ?');
        params.push(Math.max(0, Math.floor(Number(patch.currentStreak) || 0)));
      }
      if (patch.dailyStreak !== undefined) {
        sets.push('daily_streak = ?');
        params.push(Math.max(0, Math.floor(Number(patch.dailyStreak) || 0)));
      }
      if (patch.lastFocusDate !== undefined) {
        sets.push('last_focus_date = ?');
        params.push(patch.lastFocusDate);
      }
      if (patch.dailyValidMinutes !== undefined) {
        sets.push('daily_valid_minutes = ?');
        params.push(Math.max(0, Math.floor(Number(patch.dailyValidMinutes) || 0)));
      }
      if (patch.dailyGoalDate !== undefined) {
        sets.push('daily_goal_date = ?');
        params.push(patch.dailyGoalDate);
      }
      if (patch.dailyGoalClaimed !== undefined) {
        sets.push('daily_goal_claimed = ?');
        params.push(patch.dailyGoalClaimed ? 1 : 0);
      }
      if (patch.fishingLevel !== undefined) {
        sets.push('fishing_level = ?');
        params.push(Math.max(1, Math.min(12, Math.floor(Number(patch.fishingLevel) || 1))));
      }
      if (patch.equippedItems !== undefined) {
        sets.push('equipped_items = ?');
        params.push(JSON.stringify(patch.equippedItems || DEFAULT_EQUIPPED_ITEMS));
      }
      if (patch.achievements !== undefined) {
        sets.push('achievements = ?');
        params.push(JSON.stringify(Array.isArray(patch.achievements) ? patch.achievements : []));
      }
      if (sets.length === 0) return existing;
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userCtx.id);
      return db.get(`UPDATE fishing_profiles SET ${sets.join(', ')} WHERE user_id = ? RETURNING *`, params);
    },
    async listFishingInventory(userCtx) {
      return db.all('SELECT * FROM fishing_inventory WHERE user_id = ? ORDER BY purchased_at DESC', [userCtx.id]);
    },
    async addFishingInventoryItem(userCtx, { itemId, category }) {
      await db.run(
        `INSERT INTO fishing_inventory (user_id, auth_uid, item_id, category)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, item_id) DO NOTHING`,
        [userCtx.id, userCtx.authUid || null, itemId, category]
      );
      return db.get('SELECT * FROM fishing_inventory WHERE user_id = ? AND item_id = ?', [userCtx.id, itemId]);
    },
    async addFishingLedgerEntry(userCtx, { delta, balanceAfter, reason, referenceKey, description }) {
      const row = await db.get(
        `INSERT INTO fishing_fp_ledger (user_id, auth_uid, delta, balance_after, reason, reference_key, description)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, reference_key) DO NOTHING
         RETURNING *`,
        [userCtx.id, userCtx.authUid || null, delta, balanceAfter, reason, referenceKey, description || '']
      );
      return row || null;
    },
    async listFishingLedger(userCtx, limit = 30) {
      return db.all('SELECT * FROM fishing_fp_ledger WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?', [
        userCtx.id,
        limit
      ]);
    },
    async getActiveFishingSession(userCtx) {
      return db.get(
        `SELECT * FROM fishing_sessions
         WHERE user_id = ? AND status IN ('running', 'paused')
         ORDER BY created_at DESC, id DESC LIMIT 1`,
        [userCtx.id]
      );
    },
    async getFishingSessionById(userCtx, id) {
      return db.get('SELECT * FROM fishing_sessions WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async listFishingSessions(userCtx, limit = 20) {
      return db.all('SELECT * FROM fishing_sessions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?', [
        userCtx.id,
        limit
      ]);
    },
    async clearFishingHistory(userCtx) {
      const res = await db.run(
        `DELETE FROM fishing_sessions WHERE user_id = ? AND status IN ('completed', 'cancelled')`,
        [userCtx.id]
      );
      return res.changes || 0;
    },
    async createFishingSession(userCtx, { mode, label, durationSeconds, startedAt }) {
      const iso = startedAt || new Date().toISOString();
      return db.get(
        `INSERT INTO fishing_sessions (
           user_id, auth_uid, mode, label, duration_seconds, status,
           accumulated_seconds, started_at, last_resumed_at, is_interrupted,
           reward_eligible, reward_claimed, fp_awarded, last_caught_minute, temp_catches
         )
         VALUES (?, ?, ?, ?, ?, 'running', 0, ?, ?, 0, 1, 0, 0, 0, ?)
         RETURNING *`,
        [userCtx.id, userCtx.authUid || null, mode, label, durationSeconds, iso, iso, JSON.stringify([])]
      );
    },
    async updateFishingSession(userCtx, id, patch = {}) {
      const existing = await db.get('SELECT * FROM fishing_sessions WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      if (!existing) return null;
      const sets = [];
      const params = [];
      if (patch.status !== undefined) {
        sets.push('status = ?');
        params.push(patch.status);
      }
      if (patch.accumulatedSeconds !== undefined) {
        sets.push('accumulated_seconds = ?');
        params.push(Math.max(0, Math.floor(Number(patch.accumulatedSeconds) || 0)));
      }
      if (patch.lastResumedAt !== undefined) {
        sets.push('last_resumed_at = ?');
        params.push(patch.lastResumedAt);
      }
      if (patch.pausedAt !== undefined) {
        sets.push('paused_at = ?');
        params.push(patch.pausedAt);
      }
      if (patch.completedAt !== undefined) {
        sets.push('completed_at = ?');
        params.push(patch.completedAt);
      }
      if (patch.isInterrupted !== undefined) {
        sets.push('is_interrupted = ?');
        params.push(patch.isInterrupted ? 1 : 0);
      }
      if (patch.interruptReason !== undefined) {
        sets.push('interrupt_reason = ?');
        params.push(String(patch.interruptReason || ''));
      }
      if (patch.rewardEligible !== undefined) {
        sets.push('reward_eligible = ?');
        params.push(patch.rewardEligible ? 1 : 0);
      }
      if (patch.rewardClaimed !== undefined) {
        sets.push('reward_claimed = ?');
        params.push(patch.rewardClaimed ? 1 : 0);
      }
      if (patch.fpAwarded !== undefined) {
        sets.push('fp_awarded = ?');
        params.push(Math.max(0, Math.floor(Number(patch.fpAwarded) || 0)));
      }
      if (patch.lastCaughtMinute !== undefined) {
        sets.push('last_caught_minute = ?');
        params.push(Math.max(0, Math.floor(Number(patch.lastCaughtMinute) || 0)));
      }
      if (patch.tempCatches !== undefined) {
        sets.push('temp_catches = ?');
        params.push(JSON.stringify(Array.isArray(patch.tempCatches) ? patch.tempCatches : []));
      }
      if (sets.length === 0) return existing;
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id, userCtx.id);
      return db.get(`UPDATE fishing_sessions SET ${sets.join(', ')} WHERE id = ? AND user_id = ? RETURNING *`, params);
    },
    async addFishingCatchesBatch(userCtx, sessionId, catches = []) {
      const inserted = [];
      for (const c of catches) {
        const row = await db.get(
          `INSERT INTO fishing_catches (user_id, auth_uid, session_id, item_key, item_name, category, rarity, caught_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           RETURNING *`,
          [
            userCtx.id,
            userCtx.authUid || null,
            sessionId || null,
            c.itemKey,
            c.itemName,
            c.category || 'item',
            c.rarity || 'common',
            c.caughtAt || new Date().toISOString()
          ]
        );
        if (row) inserted.push(row);
      }
      return inserted;
    },
    async listFishingCatches(userCtx, limit = 250) {
      return db.all('SELECT * FROM fishing_catches WHERE user_id = ? ORDER BY caught_at DESC, id DESC LIMIT ?', [
        userCtx.id,
        limit
      ]);
    },

    async clearUserWorkspaceData(userCtx) {
      await db.run('DELETE FROM email_messages WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM schedules WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM timers WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM finance_transactions WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM health_logs WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM personal_notes WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM fishing_catches WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM fishing_sessions WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM fishing_inventory WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM fishing_fp_ledger WHERE user_id = ?', [userCtx.id]);
      await db.run('DELETE FROM fishing_profiles WHERE user_id = ?', [userCtx.id]);
    }
  };
}

/**
 * Supabase Auth + Data API (PostgREST) store using only the safe Publishable Key + RLS.
 * Zero DB password needed in GitHub or .env.
 */
export function createSupabaseApiStore({ supabaseUrl, supabaseKey, serviceRoleKey = '' }) {
  const anonClient = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const resolvedServiceRoleKey = String(serviceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const adminClient = resolvedServiceRoleKey
    ? createClient(supabaseUrl, resolvedServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : null;

  // Bounded warm-instance auth cache so CRUD calls skip repeated auth.getUser + profile roundtrips.
  // Postgres RLS still enforces JWT validity via userClient(token).
  const SESSION_CACHE_TTL_MS = 90_000;
  const SESSION_CACHE_MAX = 200;
  const sessionCache = new Map();

  function parseJwtExpMs(jwtToken) {
    try {
      const part = String(jwtToken || '').split('.')[1];
      if (!part) return 0;
      const json = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
      return Number.isFinite(json?.exp) ? json.exp * 1000 : 0;
    } catch {
      return 0;
    }
  }

  function cacheSession(token, { id, authUid, email, sb, profile }) {
    if (!token || !id || !sb) return;
    if (sessionCache.size >= SESSION_CACHE_MAX) {
      const firstKey = sessionCache.keys().next().value;
      if (firstKey) sessionCache.delete(firstKey);
    }
    const jwtExpMs = parseJwtExpMs(token);
    const maxExp = jwtExpMs > 0 ? jwtExpMs - 5_000 : Date.now() + SESSION_CACHE_TTL_MS;
    const expiresAt = Math.min(Date.now() + SESSION_CACHE_TTL_MS, maxExp);
    if (expiresAt > Date.now()) {
      sessionCache.set(token, { id, authUid, email, token, sb, profile, expiresAt });
    }
  }

  function userClient(accessToken) {
    const existing = sessionCache.get(accessToken);
    if (existing?.sb) return existing.sb;
    return createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } }
    });
  }

  function unwrap(res) {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async function ensureProfile(sb, authUser, fallbackMeta = {}) {
    const existing = unwrap(await sb.from('users').select('*').eq('auth_uid', authUser.id).maybeSingle());
    if (existing) return existing;

    const meta = authUser.user_metadata || {};
    const fullName = fallbackMeta.fullName || meta.full_name || authUser.email.split('@')[0];
    const cityName = fallbackMeta.city || meta.city || 'Ho Chi Minh City';
    const cityObj = VIETNAM_CITIES.find((c) => c.name === cityName) || VIETNAM_CITIES[0];

    return unwrap(
      await sb
        .from('users')
        .upsert(
          {
            auth_uid: authUser.id,
            email: authUser.email,
            full_name: fullName,
            city: cityObj.name,
            latitude: cityObj.latitude,
            longitude: cityObj.longitude
          },
          { onConflict: 'auth_uid' }
        )
        .select('*')
        .single()
    );
  }

  return {
    mode: 'supabase-api',
    getAdminClient() {
      return adminClient;
    },
    async close() {},

    async verifyBearerToken(token, jwtSecret) {
      const cached = sessionCache.get(token);
      if (cached) {
        if (Date.now() < cached.expiresAt) {
          return {
            id: cached.id,
            authUid: cached.authUid,
            email: cached.email,
            token: cached.token,
            sb: cached.sb,
            profile: cached.profile
          };
        }
        sessionCache.delete(token);
      }

      if (jwtSecret && adminClient) {
        try {
          const payload = jwt.verify(token, jwtSecret);
          if (payload?.sub) {
            const profile = unwrap(
              await adminClient.from('users').select('*').eq('id', payload.sub).maybeSingle()
            );
            if (profile) {
              const userCtx = {
                id: profile.id,
                authUid: profile.auth_uid,
                email: profile.email,
                token,
                sb: adminClient,
                profile
              };
              cacheSession(token, userCtx);
              return userCtx;
            }
          }
        } catch {
          // Not an app-signed JWT; fall through to Supabase Auth token verification
        }
      }

      const { data, error } = await anonClient.auth.getUser(token);
      if (error || !data?.user) return null;
      const sb = userClient(token);
      const profile = await ensureProfile(sb, data.user);
      const userCtx = {
        id: profile.id,
        authUid: data.user.id,
        email: data.user.email,
        token,
        sb,
        profile
      };
      cacheSession(token, userCtx);
      return userCtx;
    },

    async findUserByGoogleId(googleId) {
      if (!googleId || !adminClient) return null;
      return unwrap(await adminClient.from('users').select('*').eq('google_id', String(googleId)).maybeSingle());
    },

    async upsertGoogleUser({ googleId, email, fullName, avatarUrl, cityObj }) {
      if (!adminClient) {
        const err = new Error('Thiếu SUPABASE_SERVICE_ROLE_KEY để đồng bộ tài khoản Google trên Supabase.');
        err.status = 500;
        throw err;
      }
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanGoogleId = String(googleId || '').trim();
      const existingByGoogle = cleanGoogleId
        ? unwrap(await adminClient.from('users').select('*').eq('google_id', cleanGoogleId).maybeSingle())
        : null;
      const existing =
        existingByGoogle ||
        (cleanEmail
          ? unwrap(await adminClient.from('users').select('*').eq('email', cleanEmail).maybeSingle())
          : null);

      if (existing) {
        const patch = {
          google_id: existing.google_id || cleanGoogleId || null,
          avatar_url: avatarUrl || existing.avatar_url || '',
          auth_provider: 'google',
          google_calendar_connected: 1,
          updated_at: new Date().toISOString()
        };
        if (!String(existing.full_name || '').trim() && fullName) {
          patch.full_name = fullName;
        }
        return unwrap(
          await adminClient.from('users').update(patch).eq('id', existing.id).select('*').single()
        );
      }

      const targetCity = cityObj || VIETNAM_CITIES[0];
      let authUid = null;
      const createdAuth = await adminClient.auth.admin.createUser({
        email: cleanEmail,
        email_confirm: true,
        user_metadata: {
          full_name: fullName || cleanEmail.split('@')[0],
          avatar_url: avatarUrl || '',
          city: targetCity.name
        }
      });
      if (createdAuth?.data?.user?.id) {
        authUid = createdAuth.data.user.id;
      } else {
        const { data: listed } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });
        const matchedAuth = (listed?.users || []).find(
          (u) => String(u.email || '').trim().toLowerCase() === cleanEmail
        );
        authUid = matchedAuth?.id || null;
      }

      if (authUid) {
        return unwrap(
          await adminClient
            .from('users')
            .upsert(
              {
                auth_uid: authUid,
                email: cleanEmail,
                full_name: fullName || cleanEmail.split('@')[0],
                google_id: cleanGoogleId || null,
                avatar_url: avatarUrl || '',
                auth_provider: 'google',
                city: targetCity.name,
                latitude: targetCity.latitude,
                longitude: targetCity.longitude,
                google_calendar_connected: 1
              },
              { onConflict: 'auth_uid' }
            )
            .select('*')
            .single()
        );
      }

      return unwrap(
        await adminClient
          .from('users')
          .insert({
            email: cleanEmail,
            full_name: fullName || cleanEmail.split('@')[0],
            google_id: cleanGoogleId || null,
            avatar_url: avatarUrl || '',
            auth_provider: 'google',
            city: targetCity.name,
            latitude: targetCity.latitude,
            longitude: targetCity.longitude,
            google_calendar_connected: 1
          })
          .select('*')
          .single()
      );
    },

    async registerSupabase({ email, password, fullName, city }) {
      const cityObj = VIETNAM_CITIES.find((c) => c.name === city) || VIETNAM_CITIES[0];
      const { data, error } = await anonClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, city: cityObj.name }
        }
      });
      if (error) {
        if (error.message?.toLowerCase().includes('already registered')) {
          const err = new Error('Email này đã được đăng ký.');
          err.status = 409;
          throw err;
        }
        const err = new Error(error.message);
        err.status = 400;
        throw err;
      }

      if (!data.session) {
        return {
          requiresEmailConfirmation: true,
          message:
            'Đã tạo tài khoản trên Supabase! Vui lòng mở hộp thư email để bấm link xác nhận (hoặc tắt "Confirm email" trong Supabase Auth → Providers → Email để đăng nhập ngay không cần xác nhận).'
        };
      }

      const sb = userClient(data.session.access_token);
      const profile = await ensureProfile(sb, data.user, { fullName, city: cityObj.name });
      cacheSession(data.session.access_token, {
        id: profile.id,
        authUid: data.user.id,
        email: data.user.email,
        sb,
        profile
      });
      return {
        token: data.session.access_token,
        user: sanitizeUser(profile)
      };
    },

    async loginSupabase({ email, password }) {
      const { data, error } = await anonClient.auth.signInWithPassword({ email, password });
      if (error || !data?.session) {
        const msg = error?.message?.includes('Email not confirmed')
          ? 'Email chưa được xác nhận. Hãy bấm link trong email hoặc tắt "Confirm email" trong Supabase Auth.'
          : 'Sai email hoặc mật khẩu.';
        const err = new Error(msg);
        err.status = 401;
        throw err;
      }
      const sb = userClient(data.session.access_token);
      const profile = await ensureProfile(sb, data.user);
      cacheSession(data.session.access_token, {
        id: profile.id,
        authUid: data.user.id,
        email: data.user.email,
        sb,
        profile
      });
      return {
        token: data.session.access_token,
        user: sanitizeUser(profile)
      };
    },

    async loginOrCreateGuestSupabase({ email, password, fullName, city }) {
      const loginTry = await anonClient.auth.signInWithPassword({ email, password });
      if (!loginTry.error && loginTry.data?.session) {
        const sb = userClient(loginTry.data.session.access_token);
        const profile = await ensureProfile(sb, loginTry.data.user, { fullName, city });
        const userCtx = {
          id: profile.id,
          authUid: loginTry.data.user.id,
          email: loginTry.data.user.email,
          token: loginTry.data.session.access_token,
          sb,
          profile
        };
        cacheSession(loginTry.data.session.access_token, userCtx);
        return {
          token: loginTry.data.session.access_token,
          user: sanitizeUser(profile),
          userCtx
        };
      }

      if (adminClient) {
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName, city }
        });
        const retryLogin = await anonClient.auth.signInWithPassword({ email, password });
        if (!retryLogin.error && retryLogin.data?.session) {
          const sb = userClient(retryLogin.data.session.access_token);
          const profile = await ensureProfile(sb, retryLogin.data.user, { fullName, city });
          const userCtx = {
            id: profile.id,
            authUid: retryLogin.data.user.id,
            email: retryLogin.data.user.email,
            token: retryLogin.data.session.access_token,
            sb,
            profile
          };
          cacheSession(retryLogin.data.session.access_token, userCtx);
          return {
            token: retryLogin.data.session.access_token,
            user: sanitizeUser(profile),
            userCtx
          };
        }
      }

      const cityObj = VIETNAM_CITIES.find((c) => c.name === city) || VIETNAM_CITIES[0];
      const { data: signData, error: signErr } = await anonClient.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, city: cityObj.name } }
      });
      if (signErr || !signData?.session) {
        const err = new Error(
          signErr?.message ||
            'Chưa bật đăng nhập khách trên Supabase. Hãy tắt Confirm email hoặc bổ sung SUPABASE_SERVICE_ROLE_KEY.'
        );
        err.status = 400;
        throw err;
      }
      const sb = userClient(signData.session.access_token);
      const profile = await ensureProfile(sb, signData.user, { fullName, city: cityObj.name });
      const userCtx = {
        id: profile.id,
        authUid: signData.user.id,
        email: signData.user.email,
        token: signData.session.access_token,
        sb,
        profile
      };
      cacheSession(signData.session.access_token, userCtx);
      return {
        token: signData.session.access_token,
        user: sanitizeUser(profile),
        userCtx
      };
    },

    async requestPasswordResetSupabase({ email, redirectTo }) {
      const options = redirectTo ? { redirectTo } : undefined;
      const { error } = await anonClient.auth.resetPasswordForEmail(email, options);
      if (error) {
        const err = new Error(error.message);
        err.status = 400;
        throw err;
      }
      return { ok: true };
    },

    async completePasswordResetSupabase({ accessToken, newPassword }) {
      const sb = userClient(accessToken);
      const { data, error } = await sb.auth.updateUser({ password: newPassword });
      if (error || !data?.user) {
        const err = new Error(error?.message || 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
        err.status = 400;
        throw err;
      }
      return { ok: true, email: data.user.email };
    },

    async getUserById(userCtx) {
      if (userCtx?.profile) return userCtx.profile;
      return unwrap(await userCtx.sb.from('users').select('*').eq('id', userCtx.id).maybeSingle());
    },
    async updateUserProfile(userCtx, { fullName, city, latitude, longitude }) {
      const updated = unwrap(
        await userCtx.sb
          .from('users')
          .update({
            full_name: fullName,
            city,
            latitude,
            longitude,
            updated_at: new Date().toISOString()
          })
          .eq('id', userCtx.id)
          .select('*')
          .single()
      );
      if (userCtx?.token && sessionCache.has(userCtx.token)) {
        const cached = sessionCache.get(userCtx.token);
        sessionCache.set(userCtx.token, { ...cached, profile: updated });
      }
      return updated;
    },
    async saveGoogleTokens(userId, { accessToken, refreshToken, expiryMs }, sb) {
      if (!sb) return;
      const payload = {
        google_calendar_connected: 1,
        google_access_token: accessToken,
        google_token_expiry: expiryMs,
        updated_at: new Date().toISOString()
      };
      if (refreshToken) payload.google_refresh_token = refreshToken;
      unwrap(await sb.from('users').update(payload).eq('id', userId));
    },
    async updateGoogleAccessToken(userId, accessToken, expiryMs, sb) {
      if (!sb) return;
      unwrap(
        await sb
          .from('users')
          .update({ google_access_token: accessToken, google_token_expiry: expiryMs })
          .eq('id', userId)
      );
    },
    async disconnectGoogle(userCtx) {
      unwrap(
        await userCtx.sb
          .from('users')
          .update({
            google_calendar_connected: 0,
            google_access_token: null,
            google_refresh_token: null,
            google_token_expiry: null
          })
          .eq('id', userCtx.id)
      );
    },

    async listSchedules(userCtx, { category, completed, from, to } = {}) {
      let query = userCtx.sb.from('schedules').select('*').eq('user_id', userCtx.id);
      if (category) query = query.eq('category', category);
      if (completed === 'true' || completed === 'false') {
        query = query.eq('is_completed', completed === 'true' ? 1 : 0);
      }
      if (from) query = query.gte('start_time', from);
      if (to) query = query.lte('start_time', to);
      query = query
        .order('is_completed', { ascending: true })
        .order('start_time', { ascending: true })
        .order('priority', { ascending: true });
      return unwrap(await query);
    },
    async listUpcomingSchedules(userCtx, limit = 3) {
      return unwrap(
        await userCtx.sb
          .from('schedules')
          .select('*')
          .eq('user_id', userCtx.id)
          .eq('is_completed', 0)
          .order('start_time', { ascending: true })
          .limit(limit)
      );
    },
    async getScheduleById(userCtx, id) {
      return unwrap(
        await userCtx.sb.from('schedules').select('*').eq('id', id).eq('user_id', userCtx.id).maybeSingle()
      );
    },
    async createSchedule(userCtx, data) {
      return unwrap(
        await userCtx.sb
          .from('schedules')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            title: data.title,
            description: data.description,
            start_time: data.startTime,
            end_time: data.endTime,
            category: data.category,
            priority: data.priority || 'other',
            reminder_minutes: data.reminderMinutes,
            source: 'local'
          })
          .select('*')
          .single()
      );
    },
    async updateSchedule(userCtx, id, data) {
      return unwrap(
        await userCtx.sb
          .from('schedules')
          .update({
            title: data.title,
            description: data.description,
            start_time: data.startTime,
            end_time: data.endTime,
            category: data.category,
            priority: data.priority || 'other',
            is_completed: data.isCompleted,
            reminder_minutes: data.reminderMinutes,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .single()
      );
    },
    async patchSchedule(userCtx, id, patch = {}) {
      const body = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) body.title = patch.title;
      if (patch.description !== undefined) body.description = patch.description;
      if (patch.startTime !== undefined) body.start_time = patch.startTime;
      if (patch.endTime !== undefined) body.end_time = patch.endTime;
      if (patch.category !== undefined) body.category = patch.category;
      if (patch.priority !== undefined) body.priority = patch.priority || 'other';
      if (patch.isCompleted !== undefined) body.is_completed = patch.isCompleted ? 1 : 0;
      if (patch.reminderMinutes !== undefined) body.reminder_minutes = patch.reminderMinutes;
      return unwrap(
        await userCtx.sb
          .from('schedules')
          .update(body)
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
    },
    async deleteSchedule(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('schedules').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },
    async upsertExternalSchedule(userCtx, { title, description, startTime, endTime, category, externalId, externalEventId }) {
      const extKey = String(externalEventId || externalId || '').trim();
      if (!extKey) return;
      const existing = unwrap(
        await userCtx.sb
          .from('schedules')
          .select('id')
          .eq('user_id', userCtx.id)
          .or(`external_event_id.eq.${extKey},external_id.eq.${extKey}`)
          .maybeSingle()
      );

      if (existing) {
        unwrap(
          await userCtx.sb
            .from('schedules')
            .update({
              title,
              description,
              start_time: startTime,
              end_time: endTime,
              external_id: extKey,
              external_event_id: extKey,
              updated_at: new Date().toISOString()
            })
            .eq('id', existing.id)
        );
      } else {
        unwrap(
          await userCtx.sb.from('schedules').insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            title,
            description,
            start_time: startTime,
            end_time: endTime,
            category,
            source: 'google_calendar',
            external_id: extKey,
            external_event_id: extKey
          })
        );
      }
    },
    async listLocalUnsyncedSchedules(userCtx) {
      return unwrap(
        await userCtx.sb
          .from('schedules')
          .select('*')
          .eq('user_id', userCtx.id)
          .eq('source', 'local')
          .is('external_event_id', null)
          .is('external_id', null)
      );
    },
    async markScheduleExternalId(userCtx, id, externalId) {
      unwrap(
        await userCtx.sb
          .from('schedules')
          .update({ external_id: externalId, external_event_id: externalId })
          .eq('id', id)
          .eq('user_id', userCtx.id)
      );
    },

    async listTimers(userCtx) {
      return unwrap(
        await userCtx.sb
          .from('timers')
          .select('*')
          .eq('user_id', userCtx.id)
          .order('created_at', { ascending: false })
          .limit(30)
      );
    },
    async getActiveTimer(userCtx) {
      return unwrap(
        await userCtx.sb
          .from('timers')
          .select('*')
          .eq('user_id', userCtx.id)
          .eq('status', 'running')
          .order('target_time', { ascending: true })
          .limit(1)
          .maybeSingle()
      );
    },
    async getTimerById(userCtx, id) {
      return unwrap(await userCtx.sb.from('timers').select('*').eq('id', id).eq('user_id', userCtx.id).maybeSingle());
    },
    async createTimer(userCtx, { label, durationSeconds, targetTime }) {
      return unwrap(
        await userCtx.sb
          .from('timers')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            label,
            duration_seconds: durationSeconds,
            target_time: targetTime,
            status: 'running'
          })
          .select('*')
          .single()
      );
    },
    async updateTimerStatus(userCtx, id, status) {
      return unwrap(
        await userCtx.sb
          .from('timers')
          .update({ status })
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .single()
      );
    },
    async deleteTimer(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('timers').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },

    async listSyncLogs(userCtx) {
      return unwrap(
        await userCtx.sb
          .from('sync_logs')
          .select('*')
          .eq('user_id', userCtx.id)
          .order('created_at', { ascending: false })
          .limit(10)
      );
    },
    async addSyncLog(userCtx, { provider, status, syncedCount, message }) {
      unwrap(
        await userCtx.sb.from('sync_logs').insert({
          user_id: userCtx.id,
          auth_uid: userCtx.authUid,
          provider,
          status,
          synced_count: syncedCount,
          message
        })
      );
    },

    async listAllUserIdentities() {
      return [];
    },

    async listNewsItems(userCtx, { category, savedOnly } = {}) {
      let query = userCtx.sb.from('news_items').select('*').eq('user_id', userCtx.id);
      if (category && category !== 'all') query = query.eq('category', category);
      if (savedOnly === true || savedOnly === 'true') query = query.eq('is_saved', 1);
      query = query
        .order('is_saved', { ascending: false })
        .order('fetched_at', { ascending: false })
        .order('id', { ascending: false });
      return unwrap(await query);
    },
    async getNewsItemById(userCtx, id) {
      return unwrap(
        await userCtx.sb.from('news_items').select('*').eq('id', id).eq('user_id', userCtx.id).maybeSingle()
      );
    },
    async createNewsBatch(userCtx, items = []) {
      if (!Array.isArray(items) || items.length === 0) return [];
      const existing = unwrap(await userCtx.sb.from('news_items').select('url, title').eq('user_id', userCtx.id)) || [];
      const seenUrls = new Set(
        existing.map((r) => String(r.url || '').trim().toLowerCase()).filter(Boolean)
      );
      const seenTitles = new Set(
        existing.map((r) => String(r.title || '').trim().toLowerCase()).filter(Boolean)
      );

      const toInsert = [];
      for (const item of items) {
        const title = String(item?.title || '').trim();
        const url = String(item?.url || '').trim();
        if (!title) continue;
        const normUrl = url.toLowerCase();
        const normTitle = title.toLowerCase();
        if ((normUrl && seenUrls.has(normUrl)) || seenTitles.has(normTitle)) continue;

        const isSaved = Boolean(item.isSaved);
        const fetchedAt = toIso(item.fetchedAt) || new Date().toISOString();
        const expiresAt =
          toIso(item.expiresAt) || (isSaved ? computeSavedExpiryIso(fetchedAt) : computeNextMidnightIso(fetchedAt));

        toInsert.push({
          user_id: userCtx.id,
          auth_uid: userCtx.authUid,
          title,
          source: String(item.source || '').trim(),
          url,
          category: String(item.category || 'general').trim() || 'general',
          summary: String(item.summary || '').trim(),
          ai_highlights: Array.isArray(item.aiHighlights) ? item.aiHighlights : [],
          is_saved: isSaved ? 1 : 0,
          expires_at: expiresAt,
          fetched_at: fetchedAt
        });
        if (normUrl) seenUrls.add(normUrl);
        seenTitles.add(normTitle);
      }
      if (toInsert.length === 0) return [];
      return unwrap(await userCtx.sb.from('news_items').insert(toInsert).select('*')) || [];
    },
    async setNewsSaved(userCtx, id, isSaved) {
      const savedFlag = Boolean(isSaved);
      const expiresAt = savedFlag ? computeSavedExpiryIso(new Date()) : computeNextMidnightIso(new Date());
      return unwrap(
        await userCtx.sb
          .from('news_items')
          .update({ is_saved: savedFlag ? 1 : 0, expires_at: expiresAt })
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
    },
    async deleteNewsItem(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('news_items').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },
    async cleanupNewsRetention(userOrNull, nowIso = new Date().toISOString()) {
      if (!userOrNull?.sb) {
        return { deletedUnsaved: 0, deletedExpiredSaved: 0 };
      }
      const cutoff = toIso(nowIso) || new Date().toISOString();
      const deletedUnsaved =
        unwrap(
          await userOrNull.sb
            .from('news_items')
            .delete()
            .eq('user_id', userOrNull.id)
            .eq('is_saved', 0)
            .lte('expires_at', cutoff)
            .select('id')
        ) || [];
      const deletedSaved =
        unwrap(
          await userOrNull.sb
            .from('news_items')
            .delete()
            .eq('user_id', userOrNull.id)
            .eq('is_saved', 1)
            .lte('expires_at', cutoff)
            .select('id')
        ) || [];
      return {
        deletedUnsaved: deletedUnsaved.length,
        deletedExpiredSaved: deletedSaved.length
      };
    },

    async listEmailMessages(userCtx, { category, proposalStatus, priority, archived } = {}) {
      let query = userCtx.sb.from('email_messages').select('*').eq('user_id', userCtx.id);
      if (category && category !== 'all' && category !== 'Tất cả') query = query.eq('category', category);
      if (proposalStatus && proposalStatus !== 'all') query = query.eq('proposal_status', proposalStatus);
      if (priority && priority !== 'all') query = query.eq('priority', priority);
      if (archived === 'only') {
        query = query.eq('is_archived', 1);
      } else if (archived !== 'all') {
        query = query.eq('is_archived', 0);
      }
      query = query.order('received_at', { ascending: false }).order('id', { ascending: false });
      return unwrap(await query);
    },
    async getEmailMessageById(userCtx, id) {
      return unwrap(
        await userCtx.sb.from('email_messages').select('*').eq('id', id).eq('user_id', userCtx.id).maybeSingle()
      );
    },
    async createEmailMessages(userCtx, emails = []) {
      if (!Array.isArray(emails) || emails.length === 0) return [];
      const existing =
        unwrap(
          await userCtx.sb
            .from('email_messages')
            .select('external_id')
            .eq('user_id', userCtx.id)
            .not('external_id', 'is', null)
        ) || [];
      const seenExt = new Set(existing.map((r) => String(r.external_id)));

      const toInsert = [];
      for (const email of emails) {
        const externalId = email?.externalId ? String(email.externalId).trim() : null;
        if (externalId && seenExt.has(externalId)) continue;

        const body = String(email?.body || '');
        const snippet = String(email?.snippet || body.slice(0, 160)).trim();
        const extractedEvent = email?.extractedEvent || null;
        const proposalStatus = email?.proposalStatus || (extractedEvent ? 'pending' : 'none');
        const receivedAt = toIso(email?.receivedAt) || new Date().toISOString();

        toInsert.push({
          user_id: userCtx.id,
          auth_uid: userCtx.authUid,
          external_id: externalId,
          sender: String(email?.sender || '').trim(),
          subject: String(email?.subject || '').trim(),
          snippet,
          body,
          category: String(email?.category || 'Khác'),
          priority: String(email?.priority || 'normal'),
          extracted_event_json: extractedEvent,
          proposal_status: proposalStatus,
          linked_schedule_id: email?.linkedScheduleId ?? null,
          received_at: receivedAt
        });
        if (externalId) seenExt.add(externalId);
      }
      if (toInsert.length === 0) return [];
      return unwrap(await userCtx.sb.from('email_messages').insert(toInsert).select('*')) || [];
    },
    async updateEmailProposalStatus(userCtx, id, status, linkedScheduleId = null) {
      return unwrap(
        await userCtx.sb
          .from('email_messages')
          .update({
            proposal_status: status,
            linked_schedule_id: linkedScheduleId ?? null
          })
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
    },
    async updateEmailArchive(userCtx, id, isArchived) {
      return unwrap(
        await userCtx.sb
          .from('email_messages')
          .update({ is_archived: isArchived ? 1 : 0 })
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
    },
    async deleteEmailMessage(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('email_messages').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },
    async getUserPreferences(userCtx) {
      const row = unwrap(
        await userCtx.sb.from('user_preferences').select('*').eq('user_id', userCtx.id).maybeSingle()
      );
      return mapUserPreferences(row);
    },
    async upsertUserPreferences(userCtx, patch = {}) {
      const current = unwrap(
        await userCtx.sb.from('user_preferences').select('*').eq('user_id', userCtx.id).maybeSingle()
      );
      const merged = mergeUserPreferencesData(current, patch);
      const row = unwrap(
        await userCtx.sb
          .from('user_preferences')
          .upsert(
            {
              user_id: userCtx.id,
              auth_uid: userCtx.authUid,
              ...merged,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'user_id' }
          )
          .select('*')
          .single()
      );
      return mapUserPreferences(row);
    },

    // --- Finance (Stage 3) ---
    async listFinanceTransactions(userCtx, { limit = 50, offset = 0, platform = null, type = null, category = null, q = '' } = {}) {
      let query = userCtx.sb
        .from('finance_transactions')
        .select('*')
        .eq('user_id', userCtx.id)
        .order('transaction_time', { ascending: false })
        .range(offset, offset + limit - 1);
      if (platform) query = query.eq('platform', platform);
      if (type) query = query.eq('type', type);
      if (category) query = query.eq('category', category);
      if (q) query = query.ilike('description', `%${q}%`);
      const rows = unwrap(await query) || [];
      return rows.map(mapFinanceTransaction);
    },
    async createFinanceTransaction(userCtx, payload) {
      const row = unwrap(
        await userCtx.sb
          .from('finance_transactions')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            platform: payload.platform || 'other',
            type: payload.type || 'expense',
            amount: Number(payload.amount) || 0,
            currency: payload.currency || 'VND',
            category: payload.category || 'Khác',
            description: String(payload.description || '').trim(),
            transaction_time: toIso(payload.transactionTime) || new Date().toISOString(),
            source: payload.source || 'manual',
            raw_notification: payload.rawNotification || '',
            is_flagged: payload.isFlagged ? 1 : 0,
            note: String(payload.note || '').trim()
          })
          .select('*')
          .single()
      );
      return mapFinanceTransaction(row);
    },
    async deleteFinanceTransaction(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('finance_transactions').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },
    async getAllFinanceTransactionsForSummary(userCtx) {
      const rows = unwrap(
        await userCtx.sb
          .from('finance_transactions')
          .select('*')
          .eq('user_id', userCtx.id)
          .order('transaction_time', { ascending: false })
      ) || [];
      return rows.map(mapFinanceTransaction);
    },

    // --- Health & Lifestyle (Stage 3) ---
    async getHealthLogByDate(userCtx, logDate) {
      const dateStr = String(logDate || '').slice(0, 10);
      const row = unwrap(
        await userCtx.sb
          .from('health_logs')
          .select('*')
          .eq('user_id', userCtx.id)
          .eq('log_date', dateStr)
          .maybeSingle()
      );
      return mapHealthLog(row);
    },
    async upsertHealthLog(userCtx, payload) {
      const dateStr = String(payload.logDate || new Date().toISOString()).slice(0, 10);
      const row = unwrap(
        await userCtx.sb
          .from('health_logs')
          .upsert(
            {
              user_id: userCtx.id,
              auth_uid: userCtx.authUid,
              log_date: dateStr,
              sleep_hours: Number(payload.sleepHours) || 7.0,
              sleep_quality: payload.sleepQuality || 'good',
              steps: Number(payload.steps) || 0,
              energy_score: Number(payload.energyScore) || 80,
              water_ml: Number(payload.waterMl) || 2000,
              notes: String(payload.notes || '').trim(),
              updated_at: new Date().toISOString()
            },
            { onConflict: 'user_id,log_date' }
          )
          .select('*')
          .single()
      );
      return mapHealthLog(row);
    },
    async getRecentHealthLogs(userCtx, limitDays = 7) {
      const rows = unwrap(
        await userCtx.sb
          .from('health_logs')
          .select('*')
          .eq('user_id', userCtx.id)
          .order('log_date', { ascending: false })
          .limit(limitDays)
      ) || [];
      return rows.map(mapHealthLog);
    },

    // --- Personal Notes Vault ---
    async listNotes(userCtx, { category = null, pinnedOnly = false, q = '' } = {}) {
      let query = userCtx.sb
        .from('personal_notes')
        .select('*')
        .eq('user_id', userCtx.id)
        .order('is_pinned', { ascending: false })
        .order('is_done', { ascending: true })
        .order('updated_at', { ascending: false });
      if (category && category !== 'all') query = query.eq('category', category);
      if (pinnedOnly) query = query.eq('is_pinned', 1);
      if (q) query = query.ilike('title', `%${q}%`);
      const rows = unwrap(await query) || [];
      return rows.map(mapPersonalNote);
    },
    async getNoteById(userCtx, id) {
      const row = unwrap(
        await userCtx.sb
          .from('personal_notes')
          .select('*')
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .maybeSingle()
      );
      return mapPersonalNote(row);
    },
    async createNote(userCtx, payload) {
      const row = unwrap(
        await userCtx.sb
          .from('personal_notes')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            title: String(payload.title || '').trim(),
            content: String(payload.content || '').trim(),
            category: payload.category || 'personal',
            due_at: payload.dueAt ? toIso(payload.dueAt) : null,
            is_pinned: payload.isPinned ? 1 : 0,
            is_done: payload.isDone ? 1 : 0,
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            updated_at: new Date().toISOString()
          })
          .select('*')
          .single()
      );
      return mapPersonalNote(row);
    },
    async updateNote(userCtx, id, patch = {}) {
      const body = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) body.title = String(patch.title).trim();
      if (patch.content !== undefined) body.content = String(patch.content).trim();
      if (patch.category !== undefined) body.category = patch.category;
      if (patch.dueAt !== undefined) body.due_at = patch.dueAt ? toIso(patch.dueAt) : null;
      if (patch.isPinned !== undefined) body.is_pinned = patch.isPinned ? 1 : 0;
      if (patch.isDone !== undefined) body.is_done = patch.isDone ? 1 : 0;
      if (patch.tags !== undefined) body.tags = Array.isArray(patch.tags) ? patch.tags : [];
      const row = unwrap(
        await userCtx.sb
          .from('personal_notes')
          .update(body)
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
      return mapPersonalNote(row);
    },
    async deleteNote(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('personal_notes').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },

    // --- Focus Fishing (Pomodoro Game) ---
    async getOrCreateFishingProfile(userCtx) {
      const existing = unwrap(
        await userCtx.sb.from('fishing_profiles').select('*').eq('user_id', userCtx.id).maybeSingle()
      );
      if (existing) return existing;
      return unwrap(
        await userCtx.sb
          .from('fishing_profiles')
          .upsert(
            {
              user_id: userCtx.id,
              auth_uid: userCtx.authUid,
              equipped_items: DEFAULT_EQUIPPED_ITEMS,
              achievements: []
            },
            { onConflict: 'user_id' }
          )
          .select('*')
          .single()
      );
    },
    async updateFishingProfile(userCtx, patch = {}) {
      await this.getOrCreateFishingProfile(userCtx);
      const body = { updated_at: new Date().toISOString() };
      if (patch.characterGender !== undefined) {
        body.character_gender = patch.characterGender === 'male' ? 'male' : 'female';
      }
      if (patch.fpBalance !== undefined) body.fp_balance = Math.max(0, Math.floor(Number(patch.fpBalance) || 0));
      if (patch.totalValidMinutes !== undefined) body.total_valid_minutes = Math.max(0, Math.floor(Number(patch.totalValidMinutes) || 0));
      if (patch.completedSessions !== undefined) body.completed_sessions = Math.max(0, Math.floor(Number(patch.completedSessions) || 0));
      if (patch.currentStreak !== undefined) body.current_streak = Math.max(0, Math.floor(Number(patch.currentStreak) || 0));
      if (patch.dailyStreak !== undefined) body.daily_streak = Math.max(0, Math.floor(Number(patch.dailyStreak) || 0));
      if (patch.lastFocusDate !== undefined) body.last_focus_date = patch.lastFocusDate;
      if (patch.dailyValidMinutes !== undefined) body.daily_valid_minutes = Math.max(0, Math.floor(Number(patch.dailyValidMinutes) || 0));
      if (patch.dailyGoalDate !== undefined) body.daily_goal_date = patch.dailyGoalDate;
      if (patch.dailyGoalClaimed !== undefined) body.daily_goal_claimed = patch.dailyGoalClaimed ? 1 : 0;
      if (patch.fishingLevel !== undefined) body.fishing_level = Math.max(1, Math.min(12, Math.floor(Number(patch.fishingLevel) || 1)));
      if (patch.equippedItems !== undefined) body.equipped_items = patch.equippedItems || DEFAULT_EQUIPPED_ITEMS;
      if (patch.achievements !== undefined) body.achievements = Array.isArray(patch.achievements) ? patch.achievements : [];
      return unwrap(
        await userCtx.sb
          .from('fishing_profiles')
          .update(body)
          .eq('user_id', userCtx.id)
          .select('*')
          .single()
      );
    },
    async listFishingInventory(userCtx) {
      return (
        unwrap(
          await userCtx.sb
            .from('fishing_inventory')
            .select('*')
            .eq('user_id', userCtx.id)
            .order('purchased_at', { ascending: false })
        ) || []
      );
    },
    async addFishingInventoryItem(userCtx, { itemId, category }) {
      const existing = unwrap(
        await userCtx.sb
          .from('fishing_inventory')
          .select('*')
          .eq('user_id', userCtx.id)
          .eq('item_id', itemId)
          .maybeSingle()
      );
      if (existing) return existing;
      return unwrap(
        await userCtx.sb
          .from('fishing_inventory')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            item_id: itemId,
            category
          })
          .select('*')
          .single()
      );
    },
    async addFishingLedgerEntry(userCtx, { delta, balanceAfter, reason, referenceKey, description }) {
      const existing = unwrap(
        await userCtx.sb
          .from('fishing_fp_ledger')
          .select('id')
          .eq('user_id', userCtx.id)
          .eq('reference_key', referenceKey)
          .maybeSingle()
      );
      if (existing) return null;
      return unwrap(
        await userCtx.sb
          .from('fishing_fp_ledger')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            delta,
            balance_after: balanceAfter,
            reason,
            reference_key: referenceKey,
            description: description || ''
          })
          .select('*')
          .single()
      );
    },
    async listFishingLedger(userCtx, limit = 30) {
      return (
        unwrap(
          await userCtx.sb
            .from('fishing_fp_ledger')
            .select('*')
            .eq('user_id', userCtx.id)
            .order('created_at', { ascending: false })
            .limit(limit)
        ) || []
      );
    },
    async getActiveFishingSession(userCtx) {
      return unwrap(
        await userCtx.sb
          .from('fishing_sessions')
          .select('*')
          .eq('user_id', userCtx.id)
          .in('status', ['running', 'paused'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      );
    },
    async getFishingSessionById(userCtx, id) {
      return unwrap(
        await userCtx.sb
          .from('fishing_sessions')
          .select('*')
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .maybeSingle()
      );
    },
    async listFishingSessions(userCtx, limit = 20) {
      return (
        unwrap(
          await userCtx.sb
            .from('fishing_sessions')
            .select('*')
            .eq('user_id', userCtx.id)
            .order('created_at', { ascending: false })
            .limit(limit)
        ) || []
      );
    },
    async clearFishingHistory(userCtx) {
      const deleted = unwrap(
        await userCtx.sb
          .from('fishing_sessions')
          .delete()
          .eq('user_id', userCtx.id)
          .in('status', ['completed', 'cancelled'])
          .select('id')
      );
      return deleted?.length || 0;
    },
    async createFishingSession(userCtx, { mode, label, durationSeconds, startedAt }) {
      const iso = startedAt || new Date().toISOString();
      return unwrap(
        await userCtx.sb
          .from('fishing_sessions')
          .insert({
            user_id: userCtx.id,
            auth_uid: userCtx.authUid,
            mode,
            label,
            duration_seconds: durationSeconds,
            status: 'running',
            accumulated_seconds: 0,
            started_at: iso,
            last_resumed_at: iso,
            is_interrupted: 0,
            reward_eligible: 1,
            reward_claimed: 0,
            fp_awarded: 0,
            last_caught_minute: 0,
            temp_catches: []
          })
          .select('*')
          .single()
      );
    },
    async updateFishingSession(userCtx, id, patch = {}) {
      const body = { updated_at: new Date().toISOString() };
      if (patch.status !== undefined) body.status = patch.status;
      if (patch.accumulatedSeconds !== undefined) body.accumulated_seconds = Math.max(0, Math.floor(Number(patch.accumulatedSeconds) || 0));
      if (patch.lastResumedAt !== undefined) body.last_resumed_at = patch.lastResumedAt;
      if (patch.pausedAt !== undefined) body.paused_at = patch.pausedAt;
      if (patch.completedAt !== undefined) body.completed_at = patch.completedAt;
      if (patch.isInterrupted !== undefined) body.is_interrupted = patch.isInterrupted ? 1 : 0;
      if (patch.interruptReason !== undefined) body.interrupt_reason = String(patch.interruptReason || '');
      if (patch.rewardEligible !== undefined) body.reward_eligible = patch.rewardEligible ? 1 : 0;
      if (patch.rewardClaimed !== undefined) body.reward_claimed = patch.rewardClaimed ? 1 : 0;
      if (patch.fpAwarded !== undefined) body.fp_awarded = Math.max(0, Math.floor(Number(patch.fpAwarded) || 0));
      if (patch.lastCaughtMinute !== undefined) body.last_caught_minute = Math.max(0, Math.floor(Number(patch.lastCaughtMinute) || 0));
      if (patch.tempCatches !== undefined) body.temp_catches = Array.isArray(patch.tempCatches) ? patch.tempCatches : [];
      return unwrap(
        await userCtx.sb
          .from('fishing_sessions')
          .update(body)
          .eq('id', id)
          .eq('user_id', userCtx.id)
          .select('*')
          .maybeSingle()
      );
    },
    async addFishingCatchesBatch(userCtx, sessionId, catches = []) {
      if (!Array.isArray(catches) || catches.length === 0) return [];
      const payload = catches.map((c) => ({
        user_id: userCtx.id,
        auth_uid: userCtx.authUid,
        session_id: sessionId || null,
        item_key: c.itemKey,
        item_name: c.itemName,
        category: c.category || 'item',
        rarity: c.rarity || 'common',
        caught_at: c.caughtAt || new Date().toISOString()
      }));
      return unwrap(await userCtx.sb.from('fishing_catches').insert(payload).select('*')) || [];
    },
    async listFishingCatches(userCtx, limit = 250) {
      return (
        unwrap(
          await userCtx.sb
            .from('fishing_catches')
            .select('*')
            .eq('user_id', userCtx.id)
            .order('caught_at', { ascending: false })
            .limit(limit)
        ) || []
      );
    },

    async clearUserWorkspaceData(userCtx) {
      await Promise.all([
        userCtx.sb.from('email_messages').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('schedules').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('timers').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('finance_transactions').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('health_logs').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('personal_notes').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('fishing_catches').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('fishing_sessions').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('fishing_inventory').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('fishing_fp_ledger').delete().eq('user_id', userCtx.id),
        userCtx.sb.from('fishing_profiles').delete().eq('user_id', userCtx.id)
      ]);
    }
  };
}
