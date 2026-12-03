import nodemailer from 'nodemailer';
import { DEFAULT_PRODUCTION_BASE_URL } from './googleAuthService.js';

function escapeHtml(text = '') {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveSmtpConfig() {
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465) || 465;
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).trim().toLowerCase() !== 'false'
      : port === 465;
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const from = String(process.env.MAIL_FROM || (user ? `DanDan Assistant <${user}>` : '')).trim();
  return { host, port, secure, user, pass, from };
}

export function isSmtpConfigured() {
  const cfg = resolveSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

function resolvePublicAppUrl() {
  const configured = String(process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  return configured || DEFAULT_PRODUCTION_BASE_URL;
}

function wrapCeramicEmailHtml({ badge, title, subtitle, bodyHtml, footerNote }) {
  const appUrl = escapeHtml(resolvePublicAppUrl());
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#F5F6F5;color:#141619;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F5F6F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:24px 26px 18px;border-bottom:1px solid #F1F5F9;">
              <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#EEF2FF;color:#4F46E5;font-size:11px;font-weight:700;letter-spacing:0.03em;text-transform:uppercase;">
                ${escapeHtml(badge)}
              </div>
              <h1 style="margin:12px 0 6px;font-size:21px;line-height:1.3;color:#141619;font-weight:700;">
                ${escapeHtml(title)}
              </h1>
              ${subtitle ? `<p style="margin:0;font-size:13.5px;color:#64748B;line-height:1.5;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 26px;font-size:14px;line-height:1.6;color:#1E293B;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 26px 24px;border-top:1px solid #F1F5F9;background:#FAFAFA;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:12px;color:#64748B;line-height:1.5;">
                    ${escapeHtml(footerNote || 'Thông báo tự động từ DanDan — Personal Operating System')}
                  </td>
                  <td align="right">
                    <a href="${appUrl}" style="display:inline-block;padding:8px 14px;background:#141619;color:#FFFFFF;text-decoration:none;border-radius:999px;font-size:12px;font-weight:600;">
                      Mở DanDan
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendMailViaSmtp(
  { to, subject, text, html },
  { transportFactory = null } = {}
) {
  const recipient = String(to || '').trim();
  if (!recipient || !recipient.includes('@')) {
    const err = new Error('Địa chỉ email người nhận không hợp lệ.');
    err.status = 400;
    throw err;
  }

  const cfg = resolveSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    const err = new Error('Chưa cấu hình SMTP_USER hoặc SMTP_PASS trên máy chủ để gửi email.');
    err.status = 503;
    throw err;
  }

  const createTransport = transportFactory || nodemailer.createTransport;
  const transporter = createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000
  });

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: recipient,
      subject: String(subject || 'Thông báo từ DanDan'),
      text: String(text || ''),
      html: String(html || '')
    });
    return {
      ok: true,
      messageId: info?.messageId || null,
      accepted: info?.accepted || [recipient],
      to: recipient
    };
  } catch (err) {
    const smtpErr = new Error(`Không thể gửi email qua SMTP Gmail: ${err?.message || 'Lỗi kết nối SMTP.'}`);
    smtpErr.status = 502;
    throw smtpErr;
  }
}

export function buildMorningBriefEmail({ userName, brief, schedules = [] }) {
  const dateLabel = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const bullets = Array.isArray(brief?.digestBullets) ? brief.digestBullets.slice(0, 5) : [];
  const upcoming = Array.isArray(schedules)
    ? schedules.filter((s) => !s.isCompleted).slice(0, 5)
    : [];

  const bulletHtml = bullets.length > 0
    ? `<ul style="margin:0 0 18px;padding-left:18px;">${bullets
        .map((b) => `<li style="margin-bottom:8px;">${escapeHtml(b)}</li>`)
        .join('')}</ul>`
    : `<p style="margin:0 0 18px;color:#64748B;">Hôm nay chưa có mục tin nổi bật nào được tổng hợp.</p>`;

  const scheduleHtml = upcoming.length > 0
    ? `<div style="margin-top:8px;padding:14px 16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">
         <div style="font-size:12px;font-weight:700;color:#4F46E5;text-transform:uppercase;margin-bottom:8px;">
           Lịch hẹn &amp; Deadline sắp tới (${upcoming.length})
         </div>
         ${upcoming
           .map((s) => {
             const timeStr = s.startTime
               ? new Date(s.startTime).toLocaleString('vi-VN', {
                   day: '2-digit',
                   month: '2-digit',
                   hour: '2-digit',
                   minute: '2-digit'
                 })
               : '--';
             return `<div style="padding:6px 0;border-bottom:1px solid #E2E8F0;font-size:13px;">
               <strong>${escapeHtml(s.title)}</strong>
               <span style="color:#64748B;font-family:monospace;"> · ${escapeHtml(timeStr)}</span>
             </div>`;
           })
           .join('')}
       </div>`
    : '';

  const subject = `DanDan Bản tin sáng · ${dateLabel}`;
  const html = wrapCeramicEmailHtml({
    badge: 'Bản tin sáng',
    title: `Chào ${userName || 'bạn'}, tóm tắt ngày mới`,
    subtitle: dateLabel,
    bodyHtml: `<h2 style="margin:0 0 10px;font-size:15px;color:#141619;">Điểm nhấn hôm nay</h2>${bulletHtml}${scheduleHtml}`,
    footerNote: 'Gửi theo yêu cầu từ mục Bản tin sáng trên DanDan.'
  });
  const text = `${subject}\n\n${bullets.map((b) => `- ${b}`).join('\n')}\n\nLịch sắp tới:\n${upcoming
    .map((s) => `- ${s.title} (${s.startTime || '--'})`)
    .join('\n')}`.trim();

  return { subject, html, text };
}

export function buildScheduleReminderEmail({ userName, schedule }) {
  const timeText = schedule?.startTime
    ? new Date(schedule.startTime).toLocaleString('vi-VN', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Chưa xác định';

  const subject = `Nhắc lịch: ${String(schedule?.title || 'Lịch hẹn')}`;
  const html = wrapCeramicEmailHtml({
    badge: 'Nhắc lịch hẹn',
    title: String(schedule?.title || 'Lịch hẹn sắp tới'),
    subtitle: `Thời gian: ${timeText}`,
    bodyHtml: `<p style="margin:0 0 12px;">Xin chào <strong>${escapeHtml(userName || 'bạn')}</strong>,</p>
      <div style="padding:14px 16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">
        <div style="font-size:13.5px;margin-bottom:6px;"><strong>Thời gian:</strong> <span style="font-family:monospace;">${escapeHtml(timeText)}</span></div>
        <div style="font-size:13.5px;margin-bottom:6px;"><strong>Nhóm:</strong> ${escapeHtml(schedule?.category || 'personal')}</div>
        ${schedule?.description ? `<div style="font-size:13.5px;color:#475569;"><strong>Ghi chú:</strong> ${escapeHtml(schedule.description)}</div>` : ''}
      </div>`,
    footerNote: `Nhắc trước ${Number(schedule?.reminderMinutes || 15)} phút · DanDan Lịch trình.`
  });
  const text = `Nhắc lịch: ${schedule?.title}\nThời gian: ${timeText}\nGhi chú: ${schedule?.description || ''}`;
  return { subject, html, text };
}

export function buildScamAlertEmail({ userName, verdict, riskScore, summary, suspiciousUrls = [] }) {
  const cleanScore = Math.max(0, Math.min(100, Number(riskScore || 0)));
  const cleanVerdict =
    verdict === 'nguy_co_lua_dao'
      ? 'Nguy cơ lừa đảo cao'
      : verdict === 'can_than_trong'
        ? 'Cần thận trọng'
        : 'Báo cáo an toàn';
  const urls = Array.isArray(suspiciousUrls) ? suspiciousUrls.slice(0, 5) : [];

  const urlsHtml =
    urls.length > 0
      ? `<div style="margin-top:12px;padding:12px 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:12px;">
           <div style="font-size:12px;font-weight:700;color:#B91C1C;margin-bottom:6px;">Liên kết nghi ngờ phát hiện</div>
           ${urls.map((u) => `<div style="font-family:monospace;font-size:12.5px;word-break:break-all;color:#7F1D1D;">${escapeHtml(u)}</div>`).join('')}
         </div>`
      : '';

  const subject = `[Khiên DanDan] ${cleanVerdict} (${cleanScore}%)`;
  const html = wrapCeramicEmailHtml({
    badge: 'Khiên chống lừa đảo',
    title: `${cleanVerdict} · ${cleanScore}% rủi ro`,
    subtitle: `Báo cáo kiểm tra cho tài khoản ${userName || ''}`.trim(),
    bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(summary || 'Đã hoàn tất phân tích nội dung nghi ngờ.')}</p>${urlsHtml}
      <p style="margin:14px 0 0;font-size:12.5px;color:#64748B;">Khuyến nghị: Tuyệt đối không nhập mã OTP, mật khẩu ngân hàng hoặc cài tệp lạ từ nguồn chưa xác thực.</p>`,
    footerNote: 'Báo cáo bảo mật được gửi theo yêu cầu từ Khiên DanDan.'
  });
  const text = `${subject}\n\n${summary || ''}\n${urls.length ? `URL: ${urls.join(', ')}` : ''}`.trim();
  return { subject, html, text };
}
