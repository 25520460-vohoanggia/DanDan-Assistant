import { decryptSecret, encryptSecret } from './cryptoService.js';

export const DEFAULT_PRODUCTION_BASE_URL = 'https://dandanait.vercel.app';
export const DEFAULT_LOCAL_BASE_URL = 'http://localhost:4000';

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const GOOGLE_GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export const GOOGLE_LOGIN_SCOPES = ['openid', 'email', 'profile'];

export const GOOGLE_WORKSPACE_SCOPES = [
  'openid',
  'email',
  'profile',
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_GMAIL_READONLY_SCOPE
];

export const GOOGLE_COMBINED_SCOPES = GOOGLE_WORKSPACE_SCOPES;

export function isGoogleAuthConfigured() {
  return Boolean(
    String(process.env.GOOGLE_CLIENT_ID || '').trim() &&
      String(process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
}

export function resolveAppBaseUrl(req = null) {
  const configured = String(process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const isProd = process.env.VERCEL === '1' || process.env.VERCEL === 'true' || process.env.NODE_ENV === 'production';
  if (isProd) return DEFAULT_PRODUCTION_BASE_URL;

  const host = req?.get?.('host');
  if (host) {
    const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return DEFAULT_LOCAL_BASE_URL;
}

export function resolveGoogleAuthRedirectUri(reqOrBaseUrl = null) {
  const explicit = String(process.env.GOOGLE_AUTH_REDIRECT_URI || '').trim();
  if (explicit) return explicit;
  const base =
    typeof reqOrBaseUrl === 'string' && reqOrBaseUrl.trim()
      ? reqOrBaseUrl.trim().replace(/\/+$/, '')
      : resolveAppBaseUrl(reqOrBaseUrl);
  return `${base}/api/auth/google/callback`;
}

export function buildGoogleLoginAuthUrl(stateToken, reqOrBaseUrl = null) {
  const params = new URLSearchParams({
    client_id: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
    redirect_uri: resolveGoogleAuthRedirectUri(reqOrBaseUrl),
    response_type: 'code',
    prompt: 'select_account',
    scope: GOOGLE_LOGIN_SCOPES.join(' '),
    state: String(stateToken || '')
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function buildGoogleConnectAuthUrl(stateToken, reqOrBaseUrl = null) {
  const params = new URLSearchParams({
    client_id: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
    redirect_uri: resolveGoogleAuthRedirectUri(reqOrBaseUrl),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    scope: GOOGLE_WORKSPACE_SCOPES.join(' '),
    state: String(stateToken || '')
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export const buildCombinedGoogleAuthUrl = buildGoogleConnectAuthUrl;

export function parseScopeSet(scopeRaw = '') {
  return new Set(
    String(scopeRaw || '')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export function hasCalendarScope(scopeRaw = '') {
  const set = parseScopeSet(scopeRaw);
  return (
    set.has(GOOGLE_CALENDAR_SCOPE) ||
    set.has('https://www.googleapis.com/auth/calendar')
  );
}

export function hasGmailReadScope(scopeRaw = '') {
  const set = parseScopeSet(scopeRaw);
  return (
    set.has(GOOGLE_GMAIL_READONLY_SCOPE) ||
    set.has('https://mail.google.com/') ||
    set.has('https://www.googleapis.com/auth/gmail.modify')
  );
}

export async function exchangeGoogleCode(code, redirectUri) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code || ''),
      client_id: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
      client_secret: String(process.env.GOOGLE_CLIENT_SECRET || '').trim(),
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể trao đổi mã OAuth Google (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function fetchGoogleUserInfo(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể lấy hồ sơ tài khoản Google (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function refreshGoogleToken(refreshToken) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: String(refreshToken || ''),
      client_id: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
      client_secret: String(process.env.GOOGLE_CLIENT_SECRET || '').trim(),
      grant_type: 'refresh_token'
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể làm mới Google access token (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function persistGoogleOAuthTokens(
  store,
  userCtx,
  { accessToken, refreshToken, expiryMs, scopes }
) {
  const currentPrefs =
    typeof store.getUserPreferences === 'function' ? await store.getUserPreferences(userCtx) : null;
  const cleanAccess = String(accessToken || '').trim();
  const cleanRefresh = String(refreshToken || '').trim();
  const nextAccessEnc = cleanAccess ? encryptSecret(cleanAccess) : currentPrefs?.googleAccessTokenEnc || '';
  const nextRefreshEnc = cleanRefresh
    ? encryptSecret(cleanRefresh)
    : currentPrefs?.googleRefreshTokenEnc || '';
  const nextScopes = String(scopes || currentPrefs?.googleScopes || GOOGLE_LOGIN_SCOPES.join(' ')).trim();
  const nextExpiry = Number.isFinite(Number(expiryMs)) ? Number(expiryMs) : currentPrefs?.googleTokenExpiry || null;

  if (typeof store.upsertUserPreferences === 'function') {
    await store.upsertUserPreferences(userCtx, {
      googleAccessTokenEnc: nextAccessEnc,
      googleRefreshTokenEnc: nextRefreshEnc,
      googleTokenExpiry: nextExpiry,
      googleScopes: nextScopes
    });
  }

  if (hasCalendarScope(nextScopes) && typeof store.saveGoogleTokens === 'function' && userCtx?.id) {
    await store.saveGoogleTokens(
      userCtx.id,
      {
        accessToken: '',
        refreshToken: '',
        expiryMs: nextExpiry
      },
      userCtx.sb
    );
  }
}

export async function getValidGoogleAccessToken(store, userCtx) {
  const [prefs, userRow] = await Promise.all([
    typeof store.getUserPreferences === 'function' ? store.getUserPreferences(userCtx) : Promise.resolve(null),
    typeof store.getUserById === 'function' ? store.getUserById(userCtx) : Promise.resolve(null)
  ]);

  let accessToken = prefs?.googleAccessTokenEnc ? decryptSecret(prefs.googleAccessTokenEnc) : '';
  let refreshToken = prefs?.googleRefreshTokenEnc ? decryptSecret(prefs.googleRefreshTokenEnc) : '';
  let expiryMs = prefs?.googleTokenExpiry || userRow?.google_token_expiry || null;
  let scopes = prefs?.googleScopes || '';

  // Legacy plain user columns compatibility fallback
  if (!accessToken && userRow?.google_access_token) {
    accessToken = String(userRow.google_access_token || '').trim();
    if (!scopes && userRow.google_calendar_connected) {
      scopes = GOOGLE_CALENDAR_SCOPE;
    }
  }
  if (!refreshToken && userRow?.google_refresh_token) {
    refreshToken = String(userRow.google_refresh_token || '').trim();
  }

  if (!accessToken && !refreshToken) {
    return {
      connected: false,
      accessToken: '',
      scopes: '',
      hasCalendarScope: false,
      hasGmailScope: false,
      email: userRow?.email || userCtx?.email || ''
    };
  }

  const expiringSoon = !accessToken || (expiryMs && Date.now() > Number(expiryMs) - 60_000);
  if (expiringSoon && refreshToken) {
    const refreshed = await refreshGoogleToken(refreshToken);
    accessToken = String(refreshed.access_token || '').trim();
    expiryMs = Date.now() + Number(refreshed.expires_in || 3600) * 1000;
    if (refreshed.scope) scopes = refreshed.scope;
    await persistGoogleOAuthTokens(store, userCtx, {
      accessToken,
      refreshToken: refreshed.refresh_token || refreshToken,
      expiryMs,
      scopes
    });
  }

  return {
    connected: Boolean(accessToken),
    accessToken,
    expiryMs,
    scopes,
    hasCalendarScope: hasCalendarScope(scopes) || Boolean(userRow?.google_calendar_connected),
    hasGmailScope: hasGmailReadScope(scopes),
    email: userRow?.email || userCtx?.email || ''
  };
}

export async function disconnectGoogleAccount(store, userCtx) {
  if (typeof store.upsertUserPreferences === 'function') {
    await store.upsertUserPreferences(userCtx, {
      googleAccessTokenEnc: '',
      googleRefreshTokenEnc: '',
      googleTokenExpiry: null,
      googleScopes: ''
    });
  }
  if (typeof store.disconnectGoogle === 'function') {
    await store.disconnectGoogle(userCtx);
  }
}
