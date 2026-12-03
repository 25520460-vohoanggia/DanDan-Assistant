/**
 * Google Calendar REST API integration + iCalendar (.ics) import/export helpers.
 * Supports immediate .ics sync out-of-the-box and full 2-way Google OAuth sync
 * once GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are configured in .env.
 */

export function isGoogleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function resolveGoogleRedirectUri(origin) {
  if (process.env.GOOGLE_REDIRECT_URI) return process.env.GOOGLE_REDIRECT_URI;
  const base = (process.env.APP_BASE_URL || origin || '').replace(/\/+$/, '');
  return base ? `${base}/api/calendar/google/callback` : '/api/calendar/google/callback';
}

export function buildGoogleAuthUrl(stateToken, origin) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || '',
    redirect_uri: resolveGoogleRedirectUri(origin),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: 'https://www.googleapis.com/auth/calendar',
    state: stateToken
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(code, origin) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: resolveGoogleRedirectUri(origin),
      grant_type: 'authorization_code'
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google token exchange failed: ${errText}`);
  }
  return res.json();
}

export async function refreshGoogleAccessToken(refreshToken) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      grant_type: 'refresh_token'
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google token refresh failed: ${errText}`);
  }
  return res.json();
}

export async function fetchGoogleCalendarEvents(accessToken, calendarId = 'primary') {
  const timeMin = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('maxResults', '50');

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Calendar list failed: ${errText}`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function pushScheduleToGoogleCalendar(accessToken, schedule, calendarId = 'primary') {
  const startIso = new Date(schedule.start_time).toISOString();
  const endIso = schedule.end_time
    ? new Date(schedule.end_time).toISOString()
    : new Date(new Date(schedule.start_time).getTime() + 60 * 60 * 1000).toISOString();

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        summary: schedule.title,
        description: schedule.description || 'Đồng bộ từ Life OS Assistant',
        start: { dateTime: startIso },
        end: { dateTime: endIso }
      })
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Calendar insert failed: ${errText}`);
  }
  return res.json();
}

export async function updateGoogleCalendarEvent(accessToken, externalEventId, schedule, calendarId = 'primary') {
  const cleanId = String(externalEventId || '').trim();
  if (!accessToken || !cleanId || !schedule?.start_time) return null;
  const startIso = new Date(schedule.start_time).toISOString();
  const endIso = schedule.end_time
    ? new Date(schedule.end_time).toISOString()
    : new Date(new Date(schedule.start_time).getTime() + 60 * 60 * 1000).toISOString();

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(cleanId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        summary: schedule.title,
        description: schedule.description || '',
        start: { dateTime: startIso },
        end: { dateTime: endIso }
      })
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Calendar patch failed (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function deleteGoogleCalendarEvent(accessToken, externalEventId, calendarId = 'primary') {
  const cleanId = String(externalEventId || '').trim();
  if (!accessToken || !cleanId) return false;
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(cleanId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (res.status === 404 || res.status === 410 || res.ok) return true;
  const errText = await res.text().catch(() => '');
  throw new Error(`Google Calendar delete failed (${res.status}): ${errText}`);
}

export async function syncGoogleCalendarForUser(store, userCtx, { accessToken, calendarId = 'primary' } = {}) {
  const remoteEvents = await fetchGoogleCalendarEvents(accessToken, calendarId);
  let pulledCount = 0;

  for (const ev of remoteEvents) {
    const startRaw = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00Z` : null);
    if (!startRaw || !ev.summary || !ev.id) continue;
    const endRaw = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00Z` : null);
    await store.upsertExternalSchedule(userCtx, {
      title: ev.summary,
      description: ev.description || '',
      startTime: new Date(startRaw).toISOString(),
      endTime: endRaw ? new Date(endRaw).toISOString() : null,
      category: 'work',
      externalId: ev.id,
      externalEventId: ev.id
    });
    pulledCount += 1;
  }

  const localOnly = await store.listLocalUnsyncedSchedules(userCtx);
  let pushedCount = 0;

  for (const item of localOnly) {
    const created = await pushScheduleToGoogleCalendar(accessToken, item, calendarId);
    if (created?.id) {
      await store.markScheduleExternalId(userCtx, item.id, created.id);
      pushedCount += 1;
    }
  }

  if (typeof store.addSyncLog === 'function') {
    await store.addSyncLog(userCtx, {
      provider: 'google_calendar',
      status: 'success',
      syncedCount: pulledCount + pushedCount,
      message: `Kéo về ${pulledCount} lịch, đẩy lên ${pushedCount} lịch.`
    });
  }

  return { pulledCount, importedCount: pulledCount, pushedCount };
}

function formatIcsDate(isoString) {
  const d = new Date(isoString);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function exportSchedulesToIcs(schedules) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Life OS Assistant//Stage 1//VI',
    'CALSCALE:GREGORIAN'
  ];

  for (const item of schedules) {
    const start = formatIcsDate(item.start_time);
    const end = item.end_time
      ? formatIcsDate(item.end_time)
      : formatIcsDate(new Date(new Date(item.start_time).getTime() + 60 * 60 * 1000).toISOString());
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:lifeos-${item.id}@local`);
    lines.push(`DTSTAMP:${formatIcsDate(item.created_at || item.start_time)}`);
    lines.push(`DTSTART:${start}`);
    lines.push(`DTEND:${end}`);
    lines.push(`SUMMARY:${escapeIcsText(item.title)}`);
    if (item.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(item.description)}`);
    }
    lines.push(`STATUS:${item.is_completed ? 'COMPLETED' : 'CONFIRMED'}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function parseIcsDate(raw) {
  const clean = raw.trim();
  // Format: YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS or YYYYMMDD
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!match) return null;
  const [, y, m, d, hh = '09', mm = '00', ss = '00', z] = match;
  if (z === 'Z') {
    return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`).toISOString();
  }
  return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)).toISOString();
}

export function parseIcsEvents(icsText) {
  const unfolded = String(icsText || '').replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const events = [];

  for (const block of blocks) {
    const body = block.split('END:VEVENT')[0] || '';
    const lines = body.split(/\r?\n/);
    const event = {};

    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const keyPart = line.slice(0, idx).split(';')[0].toUpperCase();
      const val = line.slice(idx + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';');
      if (keyPart === 'UID') event.uid = val.trim();
      if (keyPart === 'SUMMARY') event.title = val.trim();
      if (keyPart === 'DESCRIPTION') event.description = val.trim();
      if (keyPart === 'DTSTART') event.startTime = parseIcsDate(val);
      if (keyPart === 'DTEND') event.endTime = parseIcsDate(val);
    }

    if (event.title && event.startTime) {
      events.push(event);
    }
  }
  return events;
}
