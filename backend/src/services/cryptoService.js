import crypto from 'node:crypto';

const KEY_PREFIX = 'v1';

const DEV_FALLBACK_MAIL_KEY = 'life-os-dev-mail-key-change-me';

function deriveKey(rawSecret) {
  const configured = rawSecret || process.env.MAIL_ENCRYPTION_KEY || process.env.JWT_SECRET;
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  if (!configured && isProd) {
    throw new Error('MAIL_ENCRYPTION_KEY hoặc JWT_SECRET phải được cấu hình trong môi trường Production.');
  }
  const secret = String(configured || DEV_FALLBACK_MAIL_KEY);
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypts sensitive user credentials (e.g. IMAP App Password) using AES-256-GCM.
 */
export function encryptSecret(plainText, secret) {
  const text = String(plainText || '');
  if (!text) return '';

  const key = deriveKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${KEY_PREFIX}:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Decrypts AES-256-GCM encrypted credentials; returns empty string if invalid or missing.
 */
export function decryptSecret(payload, secret) {
  const raw = String(payload || '').trim();
  if (!raw) return '';

  const parts = raw.split(':');
  if (parts.length !== 4 || parts[0] !== KEY_PREFIX) {
    return '';
  }

  try {
    const key = deriveKey(secret);
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const encrypted = Buffer.from(parts[3], 'base64url');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}
