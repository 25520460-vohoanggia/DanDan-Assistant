import { GoogleGenAI } from '@google/genai';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export const EMAIL_CATEGORIES = ['Quan trọng', 'Công việc', 'Hóa đơn', 'Khuyến mãi', 'Cảnh báo lừa đảo', 'Khác'];
export const VALID_PRIORITIES = ['high', 'normal', 'low'];
export const VALID_EVENT_CATEGORIES = ['work', 'personal', 'health', 'reminder'];

let cachedEmailGemini = null;
function getEmailGeminiClient() {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey.startsWith('your-')) return null;
  if (!cachedEmailGemini || cachedEmailGemini.apiKey !== apiKey) {
    cachedEmailGemini = {
      apiKey,
      client: new GoogleGenAI({ apiKey, apiVersion: 'v1beta' })
    };
  }
  return cachedEmailGemini.client;
}

export const IMAP_PROVIDER_PRESETS = {
  gmail: { label: 'Gmail (App Password)', host: 'imap.gmail.com', port: 993, secure: true },
  outlook: { label: 'Outlook / Hotmail / Live', host: 'outlook.office365.com', port: 993, secure: true },
  yahoo: { label: 'Yahoo Mail', host: 'imap.mail.yahoo.com', port: 993, secure: true },
  icloud: { label: 'iCloud Mail', host: 'imap.mail.me.com', port: 993, secure: true },
  custom: { label: 'IMAP tùy chỉnh', host: '', port: 993, secure: true }
};

function stripAccents(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function buildEmailSnippet(body, maxLength = 180) {
  const cleaned = htmlToPlainText(body).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

function countKeywordMatches(normText, weightedKeywords) {
  let score = 0;
  const matched = [];
  for (const [phrase, weight] of weightedKeywords) {
    const normPhrase = stripAccents(phrase);
    if (normText.includes(normPhrase)) {
      score += weight;
      matched.push(phrase);
    }
  }
  return { score, matched };
}

const URGENT_IMPORTANT_RULES = [
  ['khẩn cấp', 5],
  ['khan cap', 5],
  ['quan trọng', 4],
  ['quan trong', 4],
  ['urgent', 5],
  ['important', 3],
  ['asap', 4],
  ['action required', 4],
  ['bệnh viện', 4],
  ['phòng khám', 4],
  ['tái khám', 5],
  ['khám bệnh', 4],
  ['bác sĩ', 4],
  ['medical', 4],
  ['hospital', 4],
  ['clinic', 4],
  ['doctor', 3],
  ['chuyến bay', 5],
  ['vé máy bay', 4],
  ['boarding', 4],
  ['flight', 4],
  ['cảnh báo bảo mật', 5],
  ['bảo mật', 3],
  ['tạm khóa', 5],
  ['xác minh tài khoản', 4],
  ['security alert', 5],
  ['critical security', 5],
  ['new sign-in', 4],
  ['đăng nhập mới', 4],
  ['otp', 3]
];

const BILL_RULES = [
  ['hóa đơn', 5],
  ['hoa don', 5],
  ['hạn thanh toán', 6],
  ['han thanh toan', 6],
  ['thanh toán', 4],
  ['tiền điện', 5],
  ['tiền nước', 5],
  ['tiền internet', 4],
  ['học phí', 4],
  ['bảo hiểm', 3],
  ['cước', 4],
  ['sao kê', 4],
  ['dư nợ', 4],
  ['thẻ tín dụng', 4],
  ['đến hạn', 4],
  ['quá hạn', 5],
  ['biên lai', 3],
  ['chuyển khoản thành công', 4],
  ['giao dịch thành công', 4],
  ['invoice', 5],
  ['billing', 4],
  ['payment due', 6],
  ['due date', 4],
  ['receipt', 3],
  ['order confirmation', 4],
  ['xác nhận đơn hàng', 4],
  ['evn', 4],
  ['vnpt', 3],
  ['viettel', 3],
  ['fpt telecom', 4],
  ['momo', 3],
  ['zalopay', 3],
  ['gia hạn dịch vụ', 3]
];

const WORK_RULES = [
  ['cuộc họp', 5],
  ['mời họp', 5],
  ['họp', 4],
  ['meeting', 5],
  ['standup', 4],
  ['sprint', 4],
  ['phỏng vấn', 5],
  ['interview', 5],
  ['tuyển dụng', 4],
  ['dự án', 4],
  ['project', 4],
  ['báo cáo', 4],
  ['report', 3],
  ['deadline', 4],
  ['hạn nộp', 4],
  ['kế hoạch', 3],
  ['khách hàng', 3],
  ['đối tác', 3],
  ['hợp đồng', 3],
  ['google meet', 4],
  ['google calendar', 4],
  ['invitation', 4],
  ['zoom', 3],
  ['microsoft teams', 4],
  ['github', 3],
  ['pull request', 3],
  ['vercel', 3],
  ['review', 3],
  ['biên bản', 3],
  ['triển khai', 3],
  ['kpi', 3],
  ['okr', 3]
];

const PROMO_RULES = [
  ['khuyến mãi', 5],
  ['giảm giá', 5],
  ['voucher', 5],
  ['coupon', 5],
  ['mã giảm', 5],
  ['flash sale', 6],
  ['mega sale', 5],
  ['ưu đãi', 4],
  ['freeship', 5],
  ['miễn phí vận chuyển', 5],
  ['cashback', 4],
  ['hoàn tiền', 4],
  ['quà tặng', 3],
  ['tích điểm', 3],
  ['black friday', 5],
  ['unsubscribe', 4],
  ['hủy đăng ký', 4],
  ['newsletter', 3],
  ['promo', 4],
  ['discount', 4],
  ['sale off', 5],
  ['deal hot', 5]
];

/**
 * Deterministic rule + keyword scoring classifier for Vietnamese & English emails.
 */
export function classifyEmailRuleBased({ sender = '', subject = '', body = '' } = {}) {
  const combined = `${sender}\n${subject}\n${body}`;
  const norm = stripAccents(combined);
  const normSender = stripAccents(sender);
  const normSubject = stripAccents(subject);

  const urgentMatch = countKeywordMatches(norm, URGENT_IMPORTANT_RULES);
  const billMatch = countKeywordMatches(norm, BILL_RULES);
  const workMatch = countKeywordMatches(norm, WORK_RULES);
  const promoMatch = countKeywordMatches(norm, PROMO_RULES);

  // Boost based on subject cues & sender domains
  if (/\[?(khan|khẩn|urgent|quan trong|quan trọng|important)\]?/i.test(normSubject)) {
    urgentMatch.score += 4;
  }
  if (/(accounts\.google\.com|security|noreply.*bank|mbbank|vietcombank|techcombank|tpbank|acb|bidv|vpbank)/i.test(normSender)) {
    if (/(security|bao mat|tam khoa|otp|dang nhap)/i.test(norm)) {
      urgentMatch.score += 4;
    } else {
      billMatch.score += 3;
    }
  }
  if (/(evn|billing|invoice|cskh|vnpay|momo|zalopay|bank)/i.test(normSender)) {
    billMatch.score += 3;
  }
  if (/(hr@|talent@|pm@|team@|github\.com|vercel\.com|supabase|calendar-notification|work|corp|tech|company)/i.test(normSender)) {
    workMatch.score += 3;
  }
  if (/(promo|deals|marketing|newsletter|sale|uudai|shopee|lazada|tiki|grab|baemin|tiktokshop)/i.test(normSender)) {
    promoMatch.score += 4;
  }

  // Promotional emails often also mention "hạn sử dụng voucher" - prevent false bill classification
  if (promoMatch.score >= 6 && billMatch.score <= 4) {
    billMatch.score = Math.max(0, billMatch.score - 3);
  }

  const candidates = [
    { category: 'Quan trọng', ...urgentMatch },
    { category: 'Hóa đơn', ...billMatch },
    { category: 'Công việc', ...workMatch },
    { category: 'Khuyến mãi', ...promoMatch }
  ].sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (!best || best.score < 3) {
    return {
      category: 'Khác',
      priority: 'normal',
      score: best?.score || 0,
      reason: 'Không khớp rõ ràng nhóm ưu tiên nào, xếp vào Khác.'
    };
  }

  let priority = 'normal';
  if (best.category === 'Quan trọng') {
    priority = 'high';
  } else if (best.category === 'Khuyến mãi') {
    priority = 'low';
  } else if (best.category === 'Hóa đơn') {
    const isDueUrgent = /(qua han|quá hạn|han cuoi|hạn cuối|hom nay|hôm nay|khan|khẩn|urgent|overdue)/i.test(norm);
    priority = isDueUrgent || urgentMatch.score >= 4 ? 'high' : 'normal';
  } else if (best.category === 'Công việc') {
    const isWorkUrgent =
      /(phong van|phỏng vấn|interview|gap|gấp|khan|khẩn|urgent|hom nay|hôm nay|deadline)/i.test(norm) ||
      urgentMatch.score >= 4;
    priority = isWorkUrgent ? 'high' : 'normal';
  }

  return {
    category: best.category,
    priority,
    score: best.score,
    reason: `Khớp từ khóa: ${best.matched.slice(0, 3).join(', ') || best.category}`
  };
}

async function refineClassificationWithLlm({ sender, subject, body, fallback }) {
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!geminiKey && !openaiKey) return fallback;

  const prompt = [
    'Bạn là DanDan — trợ lý cá nhân của người dùng. Phân loại email sau thành JSON duy nhất {"category": "...", "priority": "..."}.',
    `category chỉ thuộc: ${EMAIL_CATEGORIES.join(', ')}.`,
    'priority chỉ thuộc: high, normal, low.',
    `Người gửi: ${sender || ''}`,
    `Tiêu đề: ${subject || ''}`,
    `Nội dung: ${String(body || '').slice(0, 800)}`
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    let rawText = '';
    if (geminiKey) {
      const geminiModel = String(process.env.GEMINI_MODEL_ID || 'gemini-2.5-flash').trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }]
        })
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      rawText = data?.choices?.[0]?.message?.content || '';
    }

    const parsed = JSON.parse(rawText);
    const category = EMAIL_CATEGORIES.includes(parsed?.category) ? parsed.category : fallback.category;
    const priority = VALID_PRIORITIES.includes(parsed?.priority) ? parsed.priority : fallback.priority;
    return {
      ...fallback,
      category,
      priority,
      reason: `${fallback.reason} (DanDan đã rà soát)`
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Classifies an email into Vietnamese categories (`Quan trọng`, `Công việc`, `Hóa đơn`, `Khuyến mãi`, `Khác`)
 * and priority (`high` | `normal` | `low`). Uses rule scoring + optional Gemini/OpenAI refinement.
 */
export async function classifyEmail({ sender = '', subject = '', body = '' } = {}) {
  const ruleResult = classifyEmailRuleBased({ sender, subject, body });
  return refineClassificationWithLlm({ sender, subject, body, fallback: ruleResult });
}

function getVnParts(date) {
  const shifted = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dayOfWeek: shifted.getUTCDay()
  };
}

function vnPartsToIso({ year, month, day, hour, minute }) {
  const utcMs = Date.UTC(year, month - 1, day, hour - 7, minute, 0, 0);
  return new Date(utcMs).toISOString();
}

function addDaysVn({ year, month, day }, deltaDays) {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays, 0, 0, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate()
  };
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function extractTime(rawText) {
  // Prefer explicit hh:mm or hh h mm or hh giờ mm or hh am/pm
  const patterns = [
    /\b(\d{1,2})\s*[:hH]\s*(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?\b/i,
    /\b(\d{1,2})\s*(?:giờ|gio)\s*(\d{1,2})?\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi|đêm|dem)?\b/i,
    /\b(\d{1,2})\s*h\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi)?\b/i,
    /\b(\d{1,2})\s*(am|pm)\b/i
  ];

  for (const regex of patterns) {
    const match = rawText.match(regex);
    if (!match) continue;
    let hour = Number(match[1]);
    const minuteRaw = match[2];
    let minute = minuteRaw && /^\d+$/.test(minuteRaw) ? Number(minuteRaw) : 0;
    const periodRaw = stripAccents(match[3] || (minuteRaw && !/^\d+$/.test(minuteRaw) ? minuteRaw : '') || '');

    // Check surrounding text for Vietnamese time-of-day hints if not captured directly
    const afterSnippet = stripAccents(rawText.slice(match.index, match.index + match[0].length + 14));
    const period = periodRaw || (afterSnippet.match(/\b(sang|trua|chieu|toi|am|pm)\b/)?.[1] || '');

    if (hour > 23 || minute > 59) continue;
    if ((period === 'pm' || period === 'p.m.' || period === 'chieu' || period === 'toi') && hour < 12) {
      hour += 12;
    } else if ((period === 'am' || period === 'a.m.' || period === 'sang') && hour === 12) {
      hour = 0;
    } else if (period === 'trua' && hour >= 1 && hour <= 3) {
      hour += 12;
    }

    return { hour, minute, matchedText: match[0].trim(), explicit: true };
  }

  return null;
}

const ENGLISH_MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
};

const WEEKDAY_MAP = [
  { regex: /\b(?:thu\s*(?:2|hai)|monday|mon)\b/i, monIndex: 0 },
  { regex: /\b(?:thu\s*(?:3|ba)|tuesday|tue)\b/i, monIndex: 1 },
  { regex: /\b(?:thu\s*(?:4|tu)|wednesday|wed)\b/i, monIndex: 2 },
  { regex: /\b(?:thu\s*(?:5|nam)|thursday|thu)\b/i, monIndex: 3 },
  { regex: /\b(?:thu\s*(?:6|sau)|friday|fri)\b/i, monIndex: 4 },
  { regex: /\b(?:thu\s*(?:7|bay)|saturday|sat)\b/i, monIndex: 5 },
  { regex: /\b(?:chu\s*nhat|cn|sunday|sun)\b/i, monIndex: 6 }
];

function extractDate(rawText, refDate) {
  const vnRef = getVnParts(refDate);

  // 1. Full ISO datetime (YYYY-MM-DDTHH:mm...)
  const isoDateTimeMatch = rawText.match(/\b(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\b/);
  if (isoDateTimeMatch) {
    const parsed = new Date(isoDateTimeMatch[1]);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        isoDirect: parsed.toISOString(),
        matchedText: isoDateTimeMatch[1],
        hasExplicitTime: true
      };
    }
  }

  // 2. ISO date YYYY-MM-DD
  const isoDateMatch = rawText.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]);
    const day = Number(isoDateMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day, matchedText: isoDateMatch[0] };
    }
  }

  // 3. Vietnamese/EU DD/MM/YYYY or DD-MM-YYYY or DD/MM (skip 24/7)
  const sanitized = rawText.replace(/\b24\/7\b/g, '   ');
  const dmyFull = sanitized.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (dmyFull) {
    const day = Number(dmyFull[1]);
    const month = Number(dmyFull[2]);
    const year = Number(dmyFull[3]);
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day, matchedText: dmyFull[0] };
    }
  }

  const dmyShort = sanitized.match(/(?:ngày\s+|ngay\s+|date\s+|on\s+|hạn\s+|han\s+|lúc\s+|luc\s+|^|\s)(\d{1,2})[\/\-](\d{1,2})(?![\/\-]\d|\d|%)/i);
  if (dmyShort) {
    const day = Number(dmyShort[1]);
    const month = Number(dmyShort[2]);
    let year = vnRef.year;
    if (isValidCalendarDate(year, month, day)) {
      const candidateMs = Date.UTC(year, month - 1, day);
      const refMs = Date.UTC(vnRef.year, vnRef.month - 1, vnRef.day);
      if (candidateMs < refMs - 30 * 24 * 60 * 60 * 1000) {
        year += 1;
      }
      return { year, month, day, matchedText: `${dmyShort[1]}/${dmyShort[2]}` };
    }
  }

  // 4. English Month DD(, YYYY) or DD Month (YYYY)
  const norm = stripAccents(rawText);
  const engMonthFirst = norm.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i
  );
  if (engMonthFirst) {
    const month = ENGLISH_MONTHS[engMonthFirst[1].toLowerCase()];
    const day = Number(engMonthFirst[2]);
    const year = engMonthFirst[3] ? Number(engMonthFirst[3]) : vnRef.year;
    if (month && isValidCalendarDate(year, month, day)) {
      return { year, month, day, matchedText: engMonthFirst[0] };
    }
  }

  // 5. Relative Vietnamese & English dates
  if (/\b(ngay mai|tomorrow)\b/i.test(norm)) {
    return { ...addDaysVn(vnRef, 1), matchedText: 'ngày mai' };
  }
  if (/\b(ngay kia|ngay mot)\b/i.test(norm)) {
    return { ...addDaysVn(vnRef, 2), matchedText: 'ngày kia' };
  }
  if (/\b(hom nay|today)\b/i.test(norm)) {
    return { year: vnRef.year, month: vnRef.month, day: vnRef.day, matchedText: 'hôm nay' };
  }

  // 6. Weekdays (e.g. "thứ 2 tuần tới", "thứ 5 tuần sau", "next monday", "thứ 4")
  const refMonIdx = (vnRef.dayOfWeek + 6) % 7; // Mon=0..Sun=6
  const isNextWeek = /\b(tuan toi|tuan sau|next week|next)\b/i.test(norm);
  for (const wd of WEEKDAY_MAP) {
    const m = norm.match(wd.regex);
    if (m) {
      let delta;
      if (isNextWeek) {
        delta = 7 - refMonIdx + wd.monIndex;
      } else {
        delta = (wd.monIndex - refMonIdx + 7) % 7;
        if (delta === 0) delta = 7;
      }
      return { ...addDaysVn(vnRef, delta), matchedText: m[0] };
    }
  }

  return null;
}

function cleanEventTitle(subject, fallbackTitle) {
  const cleaned = String(subject || '')
    .replace(/^\s*(re|fwd?|trả lời|chuyển tiếp)\s*:\s*/gi, '')
    .replace(/^\s*\[[^\]]+\]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallbackTitle;
  return cleaned.length > 96 ? `${cleaned.slice(0, 93).trimEnd()}…` : cleaned;
}

/**
 * Extracts an actionable calendar event from Vietnamese or English email text.
 * Returns null if no actionable event exists, or `{ title, startTime, category, reminderMinutes, confidence, reason }`.
 */
export function extractScheduleFromEmail({ sender = '', subject = '', body = '', receivedAt } = {}) {
  const refDate = receivedAt && !Number.isNaN(Date.parse(receivedAt)) ? new Date(receivedAt) : new Date();
  const fullText = `${subject}\n${body}`;
  const norm = stripAccents(fullText);

  // Reject promotional / marketing spam unless there's an explicit personal appointment/flight/bill
  const promoScore = countKeywordMatches(norm, PROMO_RULES).score;
  const hasHealthCue =
    /(benh vien|phong kham|tai kham|kham benh|kham suc khoe|bac si|nha khoa|hospital|clinic|doctor|medical|appointment)/i.test(
      norm
    );
  const hasFlightCue = /(chuyen bay|ve may bay|san bay|khoi hanh|boarding|flight|check-in)/i.test(norm);
  const hasBillCue =
    /(han thanh toan|thanh toan|hoa don|den han|qua han|tien dien|tien nuoc|sao ke|payment due|due date|invoice)/i.test(
      norm
    );
  const hasWorkCue =
    /(cuoc hop|moi hop|lich hop|\bhop\b|meeting|standup|sprint|phong van|interview|review|workshop|webinar|google meet|zoom|teams|deadline|han chot|nop bao cao)/i.test(
      norm
    );
  const hasGenericCue = /(lich hen|hen gap|nhac nho|reminder|su kien|event)/i.test(norm);

  const hasActionableIntent = hasHealthCue || hasFlightCue || hasBillCue || hasWorkCue || hasGenericCue;

  if (promoScore >= 5 && !hasHealthCue && !hasFlightCue && !hasBillCue) {
    return null;
  }

  const dateInfo = extractDate(fullText, refDate);
  const timeInfo = extractTime(fullText);

  if (!dateInfo && !(timeInfo && hasActionableIntent)) {
    return null;
  }

  if (!hasActionableIntent && !(dateInfo && timeInfo)) {
    return null;
  }

  let startTime;
  if (dateInfo?.isoDirect) {
    startTime = dateInfo.isoDirect;
  } else {
    const targetDate = dateInfo || getVnParts(refDate);
    const hour = timeInfo ? timeInfo.hour : 9;
    const minute = timeInfo ? timeInfo.minute : 0;
    startTime = vnPartsToIso({
      year: targetDate.year,
      month: targetDate.month,
      day: targetDate.day,
      hour,
      minute
    });
  }

  let category = 'personal';
  let reminderMinutes = 30;
  let fallbackTitle = 'Lịch hẹn từ email';
  let eventLabel = 'lịch hẹn';

  if (hasHealthCue) {
    category = 'health';
    reminderMinutes = 60;
    fallbackTitle = 'Lịch khám sức khỏe';
    eventLabel = 'lịch khám/y tế';
  } else if (hasBillCue) {
    category = 'reminder';
    reminderMinutes = 120;
    fallbackTitle = 'Nhắc hạn thanh toán hóa đơn';
    eventLabel = 'hạn thanh toán hóa đơn';
  } else if (hasWorkCue) {
    category = 'work';
    reminderMinutes = 15;
    fallbackTitle = 'Lịch họp / Công việc';
    eventLabel = 'lịch họp/công việc';
  } else if (hasFlightCue) {
    category = 'personal';
    reminderMinutes = 120;
    fallbackTitle = 'Lịch chuyến bay';
    eventLabel = 'lịch chuyến bay';
  }

  const title = cleanEventTitle(subject, fallbackTitle);
  const hasExplicitTime = Boolean(dateInfo?.hasExplicitTime || timeInfo?.explicit);
  const confidence = hasActionableIntent && dateInfo && hasExplicitTime ? 0.92 : hasActionableIntent && dateInfo ? 0.8 : 0.68;

  const reasonParts = [`Phát hiện ${eventLabel}`];
  if (dateInfo?.matchedText) reasonParts.push(`ngày "${dateInfo.matchedText}"`);
  if (timeInfo?.matchedText) reasonParts.push(`lúc "${timeInfo.matchedText}"`);
  if (sender) reasonParts.push(`từ ${sender}`);

  return {
    title,
    startTime,
    category,
    reminderMinutes,
    confidence,
    reason: `${reasonParts.join(' ')}.`
  };
}

function formatVnDmy(date) {
  const p = getVnParts(date);
  const dd = String(p.day).padStart(2, '0');
  const mm = String(p.month).padStart(2, '0');
  return `${dd}/${mm}/${p.year}`;
}

/**
 * Returns 4 realistic Vietnamese test emails covering:
 * 1) Work meeting with time
 * 2) Bill due reminder
 * 3) Urgent / Health appointment
 * 4) Promo email (no event)
 */
export function getSampleEmails(now = new Date()) {
  const baseDate = now instanceof Date ? now : new Date(now);
  const safeBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  const plus2Days = new Date(safeBase.getTime() + 2 * 24 * 60 * 60 * 1000);
  const plus3Days = new Date(safeBase.getTime() + 3 * 24 * 60 * 60 * 1000);

  return [
    {
      externalId: 'sample-work-meeting-01',
      sender: 'pm.minh@techcorp.vn',
      subject: 'Mời họp Review Sprint Q4 & Lộ trình sản phẩm',
      body:
        'Chào bạn, team mình sẽ họp Review Sprint Q4 vào ngày mai lúc 09:30 qua Google Meet. ' +
        'Nhờ bạn chuẩn bị số liệu tiến độ backend và danh sách đầu việc tuần tới.',
      receivedAt: new Date(safeBase.getTime() - 25 * 60 * 1000).toISOString()
    },
    {
      externalId: 'sample-bill-evn-02',
      sender: 'cskh@evnhcmc.vn',
      subject: 'Thông báo hóa đơn tiền điện tháng 11 - Hạn thanh toán',
      body:
        `Kính gửi Quý khách, hóa đơn tiền điện kỳ tháng 11/2026 là 685.000đ. ` +
        `Hạn thanh toán: 17:00 ngày ${formatVnDmy(plus3Days)}. Vui lòng thanh toán đúng hạn để tránh gián đoạn dịch vụ.`,
      receivedAt: new Date(safeBase.getTime() - 55 * 60 * 1000).toISOString()
    },
    {
      externalId: 'sample-health-urgent-03',
      sender: 'lichhen@benhviendhyd.vn',
      subject: '[Quan trọng] Xác nhận lịch tái khám chuyên khoa Nội',
      body:
        `Thông báo khẩn: Lịch tái khám của bạn tại Bệnh viện Đại học Y Dược được xếp vào 08:30 ngày ${formatVnDmy(plus2Days)}. ` +
        'Vui lòng mang theo kết quả xét nghiệm cũ và nhịn ăn sáng trước khi khám.',
      receivedAt: new Date(safeBase.getTime() - 90 * 60 * 1000).toISOString()
    },
    {
      externalId: 'sample-promo-sale-04',
      sender: 'uudai@shopeemail.vn',
      subject: 'Flash Sale cuối tuần - Giảm giá 50% + Freeship 0đ',
      body:
        'Săn ngay voucher giảm giá 50% tối đa 150K cho đơn hàng công nghệ và gia dụng! ' +
        'Hàng ngàn deal hot đang chờ bạn. Bấm hủy đăng ký nếu không muốn nhận email khuyến mãi.',
      receivedAt: new Date(safeBase.getTime() - 120 * 60 * 1000).toISOString()
    }
  ];
}

/**
 * Normalizes a webhook/API/IMAP email payload into a consistent object.
 */
export function normalizeIncomingEmail(raw = {}) {
  const sender = String(raw.sender || raw.from || raw.email || 'unknown@inbox.local').trim();
  const subject = String(raw.subject || '').trim() || '(Không có tiêu đề)';
  const body = String(raw.body || raw.text || raw.html || raw.content || '').trim();
  const snippet = String(raw.snippet || '').trim() || buildEmailSnippet(body || subject);
  const receivedAt =
    raw.receivedAt && !Number.isNaN(Date.parse(raw.receivedAt))
      ? new Date(raw.receivedAt).toISOString()
      : raw.date && !Number.isNaN(Date.parse(raw.date))
        ? new Date(raw.date).toISOString()
        : new Date().toISOString();
  const externalId = raw.externalId ? String(raw.externalId).trim() : raw.messageId ? String(raw.messageId).trim() : null;

  return { externalId, sender, subject, snippet, body, receivedAt };
}

/**
 * Classifies and extracts any actionable schedule from an email, producing a persistence-ready record.
 * Uses Gemini 2.5 Flash (@google/genai) when configured, with deterministic fallback.
 */
export async function triageEmail(raw) {
  const normalized = normalizeIncomingEmail(raw);
  const ruleClassification = classifyEmailRuleBased(normalized);
  let category = ruleClassification.category;
  let priority = ruleClassification.priority;
  let extractedEvent = extractScheduleFromEmail(normalized);

  const client = getEmailGeminiClient();
  if (client && process.env.NODE_ENV !== 'test') {
    let timer;
    try {
      const model = String(process.env.GEMINI_MODEL_ID || 'gemini-2.5-flash').trim();
      const nowIso = new Date().toISOString();
      const prompt = [
        'Bạn là trợ lý DanDan. Phân loại email sau và trích xuất lịch hẹn/hạn thanh toán (nếu có) thành JSON duy nhất:',
        `{"category":"${EMAIL_CATEGORIES.join('|')}","priority":"high|normal|low","extractedEvent":null | {"title":"...","startTime":"ISO-8601 UTC","endTime":"ISO-8601 UTC hoặc null","category":"work|personal|health|reminder","notes":"..."}}`,
        `Thời gian hiện tại (UTC ISO): ${nowIso} (Múi giờ Việt Nam UTC+7). Không bịa lịch nếu email chỉ là quảng cáo hoặc thông báo chung.`,
        `Người gửi: ${normalized.sender}`,
        `Tiêu đề: ${normalized.subject}`,
        `Nội dung: ${String(normalized.body || '').slice(0, 1800)}`
      ].join('\n');

      const response = await Promise.race([
        client.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            ...(model.includes('2.5-flash') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
          }
        }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Gemini email triage timeout')), 8000);
        })
      ]);
      const rawJson = String(response?.text || '').trim();
      const match = rawJson.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : rawJson);
      if (EMAIL_CATEGORIES.includes(parsed?.category)) {
        category = parsed.category;
      }
      if (VALID_PRIORITIES.includes(parsed?.priority)) {
        priority = parsed.priority;
      }
      if (parsed?.extractedEvent && parsed.extractedEvent.title && parsed.extractedEvent.startTime) {
        const stMs = Date.parse(parsed.extractedEvent.startTime);
        if (Number.isFinite(stMs)) {
          const endMs = parsed.extractedEvent.endTime ? Date.parse(parsed.extractedEvent.endTime) : NaN;
          extractedEvent = {
            title: String(parsed.extractedEvent.title).trim().slice(0, 120),
            startTime: new Date(stMs).toISOString(),
            endTime: Number.isFinite(endMs) ? new Date(endMs).toISOString() : new Date(stMs + 60 * 60 * 1000).toISOString(),
            category: VALID_EVENT_CATEGORIES.includes(parsed.extractedEvent.category)
              ? parsed.extractedEvent.category
              : category === 'Hóa đơn'
                ? 'reminder'
                : 'work',
            notes: String(parsed.extractedEvent.notes || '').trim().slice(0, 300)
          };
        }
      } else if (parsed?.extractedEvent === null && category === 'Cảnh báo lừa đảo') {
        extractedEvent = null;
      }
    } catch {
      // Fallback safely to rule-based classification + regex extraction
    } finally {
      clearTimeout(timer);
    }
  } else if (!client && (process.env.OPENAI_API_KEY || '').trim()) {
    const refined = await refineClassificationWithLlm({ ...normalized, fallback: ruleClassification });
    category = refined.category;
    priority = refined.priority;
  }

  return {
    ...normalized,
    category,
    priority,
    extractedEvent,
    proposalStatus: extractedEvent ? 'pending' : 'none',
    linkedScheduleId: null
  };
}

export function resolveImapOptions(options = {}) {
  const provider = String(options.provider || 'gmail').trim().toLowerCase();
  const preset = IMAP_PROVIDER_PRESETS[provider] || IMAP_PROVIDER_PRESETS.gmail;
  const host = String(options.host || preset.host || process.env.IMAP_HOST || '').trim();
  const port = Number(options.port || preset.port || process.env.IMAP_PORT || 993) || 993;
  const secure = options.secure !== undefined ? Boolean(options.secure) : port === 993;
  const user = String(options.user || process.env.IMAP_USER || '').trim();
  const pass = String(options.pass || process.env.IMAP_PASS || '').replace(/\s+/g, '');
  const limit = Math.max(1, Math.min(30, Number(options.limit || 15)));

  return { provider, host, port, secure, user, pass, limit };
}

function formatImapErrorMessage(err) {
  const raw = String(err?.responseText || err?.message || 'Lỗi kết nối IMAP');
  const lower = raw.toLowerCase();
  if (lower.includes('invalid credentials') || lower.includes('authentication failed') || lower.includes('login')) {
    return 'Sai email hoặc Mật khẩu ứng dụng (App Password). Với Gmail, bạn cần bật Xác minh 2 bước và dùng App Password 16 ký tự thay cho mật khẩu đăng nhập thường.';
  }
  if (lower.includes('enotfound') || lower.includes('econnrefused') || lower.includes('timed out')) {
    return `Không kết nối được tới máy chủ IMAP (${raw}). Vui lòng kiểm tra Host/Port (thường là imap.gmail.com:993).`;
  }
  return `Không thể kết nối IMAP (${raw}).`;
}

/**
 * Tests IMAP connectivity and returns mailbox counts without importing messages.
 */
export async function testImapConnection(options = {}) {
  const { host, port, secure, user, pass } = resolveImapOptions(options);
  if (!host || !user || !pass) {
    return {
      ok: false,
      error: 'Vui lòng nhập đầy đủ Máy chủ IMAP, Email và Mật khẩu ứng dụng (App Password).'
    };
  }

  let ImapFlow;
  try {
    ({ ImapFlow } = await import('imapflow'));
  } catch {
    return {
      ok: false,
      error: 'Thiếu thư viện imapflow trên server.'
    };
  }

  const client = new ImapFlow({
    host,
    port,
    secure,
    auth: { user, pass },
    logger: false,
    connectionTimeout: 12000,
    greetingTimeout: 10000
  });

  try {
    await client.connect();
    const status = await client.status('INBOX', { messages: true, unseen: true });
    return {
      ok: true,
      host,
      port,
      user,
      totalMessages: Number(status?.messages ?? 0),
      unseenMessages: Number(status?.unseen ?? 0),
      message: `Kết nối thành công tới ${user} (${Number(status?.messages ?? 0)} email trong INBOX, ${Number(status?.unseen ?? 0)} chưa đọc).`
    };
  } catch (err) {
    return {
      ok: false,
      error: formatImapErrorMessage(err)
    };
  } finally {
    await client.logout().catch(() => {});
  }
}

/**
 * Fetches and MIME-decodes recent emails from an IMAP INBOX using imapflow + mailparser.
 */
export async function fetchEmailsFromImap(options = {}) {
  const { host, port, secure, user, pass, limit } = resolveImapOptions(options);

  if (!host || !user || !pass) {
    return {
      configured: false,
      available: false,
      emails: [],
      message: 'Chưa cấu hình IMAP (host/user/appPassword).'
    };
  }

  let ImapFlow;
  let simpleParser;
  try {
    ({ ImapFlow } = await import('imapflow'));
    ({ simpleParser } = await import('mailparser'));
  } catch {
    return {
      configured: true,
      available: false,
      emails: [],
      warning: 'Chưa cài đặt gói imapflow hoặc mailparser trên backend.'
    };
  }

  const client = new ImapFlow({
    host,
    port,
    secure,
    auth: { user, pass },
    logger: false,
    connectionTimeout: 12000,
    greetingTimeout: 10000
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    const emails = [];
    try {
      const total = client.mailbox?.exists || 0;
      if (total > 0) {
        const startSeq = Math.max(1, total - limit + 1);
        for await (const msg of client.fetch(`${startSeq}:${total}`, { envelope: true, source: true })) {
          let sender = msg.envelope?.from?.[0]?.address || 'unknown@imap.local';
          let subject = msg.envelope?.subject || '(Không có tiêu đề)';
          let body = '';
          let receivedAt = msg.envelope?.date || new Date().toISOString();
          let messageId = msg.envelope?.messageId || `imap-${msg.uid}`;

          if (msg.source && typeof simpleParser === 'function') {
            try {
              const parsed = await simpleParser(msg.source);
              const fromValue = parsed.from?.value?.[0];
              if (fromValue?.address) {
                sender = fromValue.name ? `${fromValue.name} <${fromValue.address}>` : fromValue.address;
              } else if (parsed.from?.text) {
                sender = parsed.from.text;
              }
              if (parsed.subject) {
                subject = parsed.subject;
              }
              const rawPlain = parsed.text ? String(parsed.text).trim() : '';
              const htmlPlain = parsed.html ? htmlToPlainText(parsed.html) : '';
              body = (rawPlain || htmlPlain).slice(0, 6000);
              if (parsed.date) {
                receivedAt = parsed.date.toISOString();
              }
              if (parsed.messageId) {
                messageId = parsed.messageId;
              }
            } catch {
              body = msg.source.toString('utf8').slice(0, 3000);
            }
          }

          emails.push(
            normalizeIncomingEmail({
              externalId: messageId,
              sender,
              subject,
              body,
              receivedAt
            })
          );
        }
      }
    } finally {
      lock.release();
    }
    emails.reverse();
    return { configured: true, available: true, emails };
  } catch (err) {
    return {
      configured: true,
      available: false,
      emails: [],
      warning: formatImapErrorMessage(err)
    };
  } finally {
    await client.logout().catch(() => {});
  }
}
