import { createClient } from '@supabase/supabase-js';
import { VIETNAM_CITIES } from './services/weatherService.js';

export const DEFAULT_SUPABASE_URL = 'https://kozcrlzkipndwdxffqpn.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_bPPhhK7SXImQPj73aFe4RQ_zV4QW-tu';

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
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
    isCompleted: Boolean(row.is_completed),
    reminderMinutes: row.reminder_minutes,
    source: row.source,
    externalId: row.external_id,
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
    async getUserById(userCtx) {
      return db.get('SELECT * FROM users WHERE id = ?', [userCtx.id]);
    },
    async createLocalUser({ email, passwordHash, fullName, cityObj }) {
      return db.get(
        `INSERT INTO users (email, password_hash, full_name, city, latitude, longitude)
         VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
        [email, passwordHash, fullName, cityObj.name, cityObj.latitude, cityObj.longitude]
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
      sql += ' ORDER BY is_completed ASC, start_time ASC';
      return db.all(sql, params);
    },
    async listUpcomingSchedules(userCtx, limit = 3) {
      return db.all(
        `SELECT * FROM schedules WHERE user_id = ? AND is_completed = 0 ORDER BY start_time ASC LIMIT ?`,
        [userCtx.id, limit]
      );
    },
    async getScheduleById(userCtx, id) {
      return db.get('SELECT * FROM schedules WHERE id = ? AND user_id = ?', [id, userCtx.id]);
    },
    async createSchedule(userCtx, data) {
      return db.get(
        `INSERT INTO schedules (user_id, title, description, start_time, end_time, category, reminder_minutes, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'local') RETURNING *`,
        [
          userCtx.id,
          data.title,
          data.description,
          data.startTime,
          data.endTime,
          data.category,
          data.reminderMinutes
        ]
      );
    },
    async updateSchedule(userCtx, id, data) {
      return db.get(
        `UPDATE schedules
         SET title = ?, description = ?, start_time = ?, end_time = ?, category = ?,
             is_completed = ?, reminder_minutes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ? RETURNING *`,
        [
          data.title,
          data.description,
          data.startTime,
          data.endTime,
          data.category,
          data.isCompleted,
          data.reminderMinutes,
          id,
          userCtx.id
        ]
      );
    },
    async deleteSchedule(userCtx, id) {
      const res = await db.run('DELETE FROM schedules WHERE id = ? AND user_id = ?', [id, userCtx.id]);
      return res.changes > 0;
    },
    async upsertExternalSchedule(userCtx, { title, description, startTime, endTime, category, externalId }) {
      await db.run(
        `INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id)
         VALUES (?, ?, ?, ?, ?, ?, 'google_calendar', ?)
         ON CONFLICT(user_id, source, external_id) WHERE external_id IS NOT NULL
         DO UPDATE SET title = excluded.title, description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time, updated_at = CURRENT_TIMESTAMP`,
        [userCtx.id, title, description, startTime, endTime, category, externalId]
      );
    },
    async listLocalUnsyncedSchedules(userCtx) {
      return db.all("SELECT * FROM schedules WHERE user_id = ? AND source = 'local' AND external_id IS NULL", [
        userCtx.id
      ]);
    },
    async markScheduleExternalId(userCtx, id, externalId) {
      await db.run('UPDATE schedules SET external_id = ? WHERE id = ? AND user_id = ?', [externalId, id, userCtx.id]);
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
    }
  };
}

/**
 * Supabase Auth + Data API (PostgREST) store using only the safe Publishable Key + RLS.
 * Zero DB password needed in GitHub or .env.
 */
export function createSupabaseApiStore({ supabaseUrl, supabaseKey }) {
  const anonClient = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  function userClient(accessToken) {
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
    async close() {},

    async verifyBearerToken(token) {
      const { data, error } = await anonClient.auth.getUser(token);
      if (error || !data?.user) return null;
      const sb = userClient(token);
      const profile = await ensureProfile(sb, data.user);
      return { id: profile.id, authUid: data.user.id, email: data.user.email, token, sb };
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
      return {
        token: data.session.access_token,
        user: sanitizeUser(profile)
      };
    },

    async getUserById(userCtx) {
      return unwrap(await userCtx.sb.from('users').select('*').eq('id', userCtx.id).maybeSingle());
    },
    async updateUserProfile(userCtx, { fullName, city, latitude, longitude }) {
      return unwrap(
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
      query = query.order('is_completed', { ascending: true }).order('start_time', { ascending: true });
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
    async deleteSchedule(userCtx, id) {
      const deleted = unwrap(
        await userCtx.sb.from('schedules').delete().eq('id', id).eq('user_id', userCtx.id).select('id')
      );
      return (deleted?.length || 0) > 0;
    },
    async upsertExternalSchedule(userCtx, { title, description, startTime, endTime, category, externalId }) {
      const existing = unwrap(
        await userCtx.sb
          .from('schedules')
          .select('id')
          .eq('user_id', userCtx.id)
          .eq('source', 'google_calendar')
          .eq('external_id', externalId)
          .maybeSingle()
      );

      if (existing) {
        unwrap(
          await userCtx.sb
            .from('schedules')
            .update({ title, description, start_time: startTime, end_time: endTime, updated_at: new Date().toISOString() })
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
            external_id: externalId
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
          .is('external_id', null)
      );
    },
    async markScheduleExternalId(userCtx, id, externalId) {
      unwrap(
        await userCtx.sb.from('schedules').update({ external_id: externalId }).eq('id', id).eq('user_id', userCtx.id)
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
    }
  };
}
