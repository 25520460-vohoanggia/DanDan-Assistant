#!/usr/bin/env node
/**
 * Kiểm tra file .env và kết nối Supabase Cloud cho dự án DanDan / Life OS.
 * Không cần cài đặt npm dependency ngoài (chỉ dùng Node.js 20+ built-in).
 *
 * Cách dùng:
 *   node scripts/check-supabase-env.mjs
 *   node scripts/check-supabase-env.mjs path/to/.env
 *   node scripts/check-supabase-env.mjs --offline path/to/.env
 */

import fs from 'node:fs';
import path from 'node:path';

const PLACEHOLDER_MARKERS = [
  'PASTE_YOUR_',
  'your-project-id',
  'your-supabase-',
  'your-gemini-',
  'replace-with-',
  'change-this-',
  'dev-secret-change-me'
];

function isPlaceholder(value) {
  const v = String(value || '').trim();
  if (!v) return true;
  return PLACEHOLDER_MARKERS.some((marker) => v.includes(marker));
}

export function parseDotEnv(content) {
  const result = {};
  const lines = String(content || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

function resolveEnvPath(explicitPath) {
  if (explicitPath) {
    return path.resolve(explicitPath);
  }
  const candidates = [
    path.resolve('.env'),
    path.resolve('..', '.env'),
    path.resolve('backend', '.env'),
    path.resolve('.env.vercel')
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Connection: 'close',
        ...(options.headers || {})
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

async function checkSupabaseLive(supabaseUrl, publishableKey, serviceRoleKey) {
  const results = [];
  const baseUrl = supabaseUrl.replace(/\/+$/, '');

  const authRes = await fetchWithTimeout(`${baseUrl}/auth/v1/settings`, {
    headers: { apikey: publishableKey }
  });

  if (!authRes.ok) {
    const body = await authRes.text().catch(() => '');
    throw new Error(`Supabase Auth /auth/v1/settings trả về HTTP ${authRes.status}: ${body.slice(0, 180)}`);
  }

  const authSettings = await authRes.json().catch(() => ({}));
  results.push({
    ok: true,
    label: 'Supabase Auth API',
    detail: `Kết nối OK (autoconfirm=${String(authSettings?.mailer_autoconfirm ?? 'unknown')})`
  });

  if (serviceRoleKey && !isPlaceholder(serviceRoleKey)) {
    const checks = [
      { table: 'users', select: 'id' },
      { table: 'finance_transactions', select: 'id,is_flagged,note' },
      { table: 'health_logs', select: 'id' },
      { table: 'personal_notes', select: 'id,category' }
    ];

    for (const item of checks) {
      const restRes = await fetchWithTimeout(`${baseUrl}/rest/v1/${item.table}?select=${item.select}&limit=1`, {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`
        }
      });

      if (!restRes.ok) {
        const errText = await restRes.text().catch(() => '');
        results.push({
          ok: false,
          label: `Bảng public.${item.table}`,
          detail: `HTTP ${restRes.status} — cần chạy SQL schema/migration (${errText.slice(0, 140)})`
        });
      } else {
        await restRes.text().catch(() => '');
        results.push({
          ok: true,
          label: `Bảng public.${item.table}`,
          detail: 'Tồn tại & khớp cột'
        });
      }
    }
  } else {
    results.push({
      ok: true,
      label: 'Schema Tables Check',
      detail: 'Bỏ qua kiểm tra bảng qua REST vì chưa điền SUPABASE_SERVICE_ROLE_KEY'
    });
  }

  return results;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node scripts/check-supabase-env.mjs [--offline] [path/to/.env]');
    process.exitCode = 0;
    return;
  }

  const offline = args.includes('--offline');
  const explicitFile = args.find((arg) => !arg.startsWith('-'));
  const envPath = resolveEnvPath(explicitFile);

  if (!fs.existsSync(envPath)) {
    console.error(`[FAIL] Không tìm thấy file env tại: ${envPath}`);
    process.exitCode = 1;
    return;
  }

  const rawContent = fs.readFileSync(envPath, 'utf8');
  const env = parseDotEnv(rawContent);
  if (Object.keys(env).length === 0) {
    console.error(`[FAIL] File env rỗng hoặc không hợp lệ: ${envPath}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Đang kiểm tra: ${envPath}`);
  let hasError = false;

  const supabaseUrl = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '';
  const pubKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const jwtSecret = env.JWT_SECRET || '';
  const mailKey = env.MAIL_ENCRYPTION_KEY || '';
  const geminiKey = env.GEMINI_API_KEY || '';
  const databaseUrl = env.DATABASE_URL || env.POSTGRES_URL || env.SUPABASE_DATABASE_URL || '';
  const useSqlite = String(env.USE_LOCAL_SQLITE || 'false').trim().toLowerCase();

  const report = (status, name, msg) => {
    console.log(`  [${status}] ${name}: ${msg}`);
    if (status === 'FAIL') hasError = true;
  };

  if (isPlaceholder(supabaseUrl)) {
    report('FAIL', 'SUPABASE_URL', 'Chưa cấu hình URL Supabase');
  } else {
    try {
      const parsed = new URL(supabaseUrl);
      if (parsed.protocol !== 'https:') {
        report('FAIL', 'SUPABASE_URL', 'Phải bắt đầu bằng https://');
      } else {
        report('OK', 'SUPABASE_URL', parsed.origin);
      }
    } catch {
      report('FAIL', 'SUPABASE_URL', `URL không hợp lệ (${supabaseUrl})`);
    }
  }

  if (isPlaceholder(pubKey)) {
    report('FAIL', 'SUPABASE_PUBLISHABLE_KEY', 'Thiếu Publishable / Anon key');
  } else {
    report('OK', 'SUPABASE_PUBLISHABLE_KEY', `Đã điền (${pubKey.slice(0, 14)}...)`);
  }

  if (isPlaceholder(serviceKey)) {
    report('WARN', 'SUPABASE_SERVICE_ROLE_KEY', 'Chưa điền (cần thiết để nút "Trải nghiệm ngay" tạo tài khoản khách tự động khi bật Confirm email)');
  } else {
    report('OK', 'SUPABASE_SERVICE_ROLE_KEY', `Đã điền (${serviceKey.slice(0, 14)}...)`);
  }

  if (isPlaceholder(jwtSecret) || jwtSecret.length < 32) {
    report('FAIL', 'JWT_SECRET', 'Phải đặt chuỗi bí mật >= 32 ký tự');
  } else {
    report('OK', 'JWT_SECRET', `Độ dài ${jwtSecret.length} ký tự`);
  }

  if (isPlaceholder(mailKey) || mailKey.length < 32) {
    report('WARN', 'MAIL_ENCRYPTION_KEY', 'Nên đặt chuỗi >= 32 ký tự để mã hóa mật khẩu IMAP trên Production');
  } else {
    report('OK', 'MAIL_ENCRYPTION_KEY', `Độ dài ${mailKey.length} ký tự`);
  }

  if (isPlaceholder(geminiKey)) {
    report('WARN', 'GEMINI_API_KEY', 'Chưa điền (DanDan vẫn chạy bộ phân tích dự phòng tiếng Việt, nhưng chưa gọi được Gemini 2.5 Flash & Vision)');
  } else {
    report('OK', 'GEMINI_API_KEY', `Đã điền (${geminiKey.slice(0, 8)}...)`);
  }

  if (databaseUrl.trim()) {
    report('WARN', 'DATABASE_URL', 'Đang có giá trị — lưu ý backend ưu tiên DATABASE_URL (postgres) trước SUPABASE_URL (supabase-api). Để trống nếu muốn dùng Supabase Auth + RLS.');
  } else {
    report('OK', 'DATABASE_URL', 'Trống (backend sẽ dùng chế độ supabase-api đúng chuẩn)');
  }

  if (useSqlite === 'true') {
    report('WARN', 'USE_LOCAL_SQLITE', 'Đang bật true — chỉ dùng offline; nên đặt false khi kết nối Supabase Cloud');
  } else {
    report('OK', 'USE_LOCAL_SQLITE', 'false');
  }

  if (!offline && !hasError) {
    console.log('\nĐang kiểm tra kết nối trực tiếp tới Supabase...');
    try {
      const liveResults = await checkSupabaseLive(supabaseUrl, pubKey, serviceKey);
      for (const item of liveResults) {
        report(item.ok ? 'OK' : 'FAIL', item.label, item.detail);
      }
    } catch (err) {
      report('FAIL', 'Supabase Network', err.message || String(err));
    }
  } else if (offline) {
    console.log('\n[INFO] Đã bỏ qua kiểm tra mạng (--offline).');
  }

  console.log(hasError ? '\nKết quả: CÓ LỖI CẦN SỬA.' : '\nKết quả: CẤU HÌNH HỢP LỆ.');
  process.exitCode = hasError ? 1 : 0;
}

main().catch((err) => {
  console.error('[FATAL]', err?.message || String(err));
  process.exitCode = 1;
});
