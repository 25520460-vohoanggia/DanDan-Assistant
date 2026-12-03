import { normalizeIncomingEmail, triageEmail } from './emailTriageService.js';
import { mapEmailMessage } from '../store.js';

function decodeBase64Url(encoded = '') {
  const clean = String(encoded || '').replace(/-/g, '+').replace(/_/g, '/');
  if (!clean) return '';
  try {
    return Buffer.from(clean, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function stripHtml(html = '') {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBodyFromPayload(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (Array.isArray(payload.parts) && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        const plain = decodeBase64Url(part.body.data).trim();
        if (plain) return plain;
      }
      const nested = extractBodyFromPayload(part);
      if (nested) return nested;
    }
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        const htmlText = stripHtml(decodeBase64Url(part.body.data));
        if (htmlText) return htmlText;
      }
    }
  }
  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return payload.mimeType === 'text/html' ? stripHtml(raw) : raw.trim();
  }
  return '';
}

function pickHeader(headers = [], name = '') {
  const target = name.toLowerCase();
  const found = (headers || []).find((h) => String(h?.name || '').toLowerCase() === target);
  return found?.value ? String(found.value).trim() : '';
}

/**
 * Fetches latest real INBOX emails using the Gmail REST API (`gmail.readonly` OAuth token).
 */
export async function fetchEmailsFromGmailApi(accessToken, { maxResults = 15, fetchImpl = fetch } = {}) {
  if (!accessToken) {
    return { available: false, emails: [], warning: 'Chưa có token Google Gmail hợp lệ.' };
  }

  const count = Math.max(1, Math.min(25, Number(maxResults || 15)));
  const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  listUrl.searchParams.set('maxResults', String(count));
  listUrl.searchParams.set('q', 'in:inbox');

  const listRes = await fetchImpl(listUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!listRes.ok) {
    const errText = await listRes.text();
    const err = new Error(`Gmail API trả về lỗi (${listRes.status}): ${errText.slice(0, 180)}`);
    err.status = listRes.status;
    throw err;
  }

  const listData = await listRes.json();
  const refs = Array.isArray(listData?.messages) ? listData.messages.slice(0, count) : [];
  if (refs.length === 0) {
    return { available: true, emails: [] };
  }

  const detailItems = await Promise.all(
    refs.map(async (ref) => {
      const detailRes = await fetchImpl(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!detailRes.ok) return null;
      return detailRes.json();
    })
  );

  const emails = [];
  for (const msg of detailItems) {
    if (!msg || !msg.id) continue;
    const headers = msg.payload?.headers || [];
    const sender = pickHeader(headers, 'From') || 'Không rõ';
    const subject = pickHeader(headers, 'Subject') || '(Không có tiêu đề)';
    const dateHeader = pickHeader(headers, 'Date');
    const internalMs = Number(msg.internalDate);
    const receivedAt = Number.isFinite(internalMs) && internalMs > 0
      ? new Date(internalMs).toISOString()
      : dateHeader && !Number.isNaN(Date.parse(dateHeader))
        ? new Date(dateHeader).toISOString()
        : new Date().toISOString();

    const bodyText = extractBodyFromPayload(msg.payload) || String(msg.snippet || '').trim();
    emails.push(
      normalizeIncomingEmail({
        externalId: `gmail:${msg.id}`,
        sender,
        subject,
        snippet: String(msg.snippet || bodyText).replace(/\s+/g, ' ').trim().slice(0, 260),
        body: bodyText.slice(0, 4000),
        receivedAt
      })
    );
  }

  return { available: true, emails };
}

function buildEmailDedupeKey(item) {
  if (item.externalId) return `ext:${String(item.externalId).trim().toLowerCase()}`;
  return `ss:${String(item.sender || '').trim().toLowerCase()}|${String(item.subject || '').trim().toLowerCase()}`;
}

export async function syncGmailInboxForUser(store, userCtx, { accessToken, email = '', limit = 15 } = {}) {
  const gmailResult = await fetchEmailsFromGmailApi(accessToken, { maxResults: limit });
  const rawFeed = gmailResult.emails || [];

  if (typeof store.upsertUserPreferences === 'function') {
    await store.upsertUserPreferences(userCtx, {
      imapLastSyncAt: new Date().toISOString(),
      imapLastError: ''
    });
  }

  const existingRows = await store.listEmailMessages(userCtx, { archived: 'all' });
  const existingKeys = new Set(
    existingRows.map((row) => {
      const dto = row && 'proposalStatus' in row && !('proposal_status' in row) ? row : mapEmailMessage(row);
      return buildEmailDedupeKey(dto);
    })
  );

  const freshFeed = rawFeed.filter((item) => !existingKeys.has(buildEmailDedupeKey(item)));
  const notice =
    rawFeed.length > 0
      ? `Đã đồng bộ ${rawFeed.length} email mới nhất từ Gmail (${email || 'Google'}).`
      : `Hộp thư Gmail (${email || 'Google'}) hiện chưa có thư mới.`;

  if (freshFeed.length === 0) {
    return { addedCount: 0, source: 'gmail-api', notice, emails: [] };
  }

  const prepared = await Promise.all(freshFeed.map((item) => triageEmail(item)));
  const createdResult = await store.createEmailMessages(userCtx, prepared);
  const rows = Array.isArray(createdResult)
    ? createdResult
    : Array.isArray(createdResult?.emails)
      ? createdResult.emails
      : Array.isArray(createdResult?.rows)
        ? createdResult.rows
        : [];
  const emails = rows.map((row) =>
    row && 'proposalStatus' in row && !('proposal_status' in row) ? row : mapEmailMessage(row)
  );

  return {
    addedCount: emails.length,
    source: 'gmail-api',
    notice,
    emails
  };
}
