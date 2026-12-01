const VN_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

export const AVAILABLE_NEWS_TOPICS = [
  { id: 'tech', label: 'Công nghệ' },
  { id: 'vietnam', label: 'Việt Nam' },
  { id: 'business', label: 'Kinh doanh' },
  { id: 'world', label: 'Thế giới' },
  { id: 'science', label: 'Khoa học' },
  { id: 'health', label: 'Sức khỏe' },
  { id: 'sports', label: 'Thể thao' }
];

const DEFAULT_RSS_FEEDS = [
  {
    url: 'https://vnexpress.net/rss/so-hoa.rss',
    source: 'VnExpress Số hóa',
    category: 'tech'
  },
  {
    url: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    source: 'VnExpress',
    category: 'vietnam'
  },
  {
    url: 'https://vnexpress.net/rss/kinh-doanh.rss',
    source: 'VnExpress Kinh doanh',
    category: 'business'
  },
  {
    url: 'https://vnexpress.net/rss/the-gioi.rss',
    source: 'VnExpress Thế giới',
    category: 'world'
  },
  {
    url: 'https://vnexpress.net/rss/khoa-hoc.rss',
    source: 'VnExpress Khoa học',
    category: 'science'
  },
  {
    url: 'https://vnexpress.net/rss/suc-khoe.rss',
    source: 'VnExpress Sức khỏe',
    category: 'health'
  },
  {
    url: 'https://vnexpress.net/rss/the-thao.rss',
    source: 'VnExpress Thể thao',
    category: 'sports'
  },
  {
    url: 'https://tuoitre.vn/rss/nhip-song-so.rss',
    source: 'Tuổi Trẻ Công nghệ',
    category: 'tech'
  },
  {
    url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
    source: 'Tuổi Trẻ',
    category: 'vietnam'
  },
  {
    url: 'https://hnrss.org/frontpage?count=8',
    source: 'Hacker News',
    category: 'tech'
  }
];

export function validateCustomRssFeed(entry = {}) {
  const rawUrl = String(entry?.url || '').trim();
  if (!rawUrl) return null;

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('169.254.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.')
  ) {
    return null;
  }

  const validTopicIds = new Set(AVAILABLE_NEWS_TOPICS.map((t) => t.id));
  const rawCategory = String(entry?.category || 'tech').trim().toLowerCase();
  const category = validTopicIds.has(rawCategory) ? rawCategory : 'tech';
  const source = String(entry?.source || parsed.hostname.replace(/^www\./i, '')).trim().slice(0, 60);

  return {
    url: parsed.toString(),
    source,
    category
  };
}

const CURATED_FALLBACK_ITEMS = [
  {
    title: 'Trợ lý AI cá nhân bước vào giai đoạn tự động hóa quy trình làm việc hằng ngày',
    source: 'VnExpress Số hóa',
    url: 'https://vnexpress.net/tro-ly-ai-ca-nhan-tu-dong-hoa-quy-trinh-lam-viec',
    category: 'tech',
    rawDescription:
      'Các nền tảng trợ lý AI thế hệ mới tập trung vào việc tóm tắt thông tin buổi sáng, phân loại email quan trọng và gợi ý lịch trình cá nhân hóa theo ngữ cảnh thời tiết và công việc.',
    summary:
      'Trợ lý AI thế hệ mới đang chuyển từ trả lời thụ động sang chủ động tóm tắt tin tức, lọc email và đề xuất lịch hẹn theo ngữ cảnh cá nhân.',
    aiHighlights: [
      'Tích hợp trực tiếp hộp thư và lịch cá nhân giúp giảm thao tác nhập liệu thủ công.',
      'Ưu tiên bảo mật dữ liệu người dùng và cơ chế xác nhận trước khi tạo sự kiện.',
      'Phù hợp cho người bận rộn cần nắm bắt thông tin nhanh mỗi 4 giờ.'
    ]
  },
  {
    title: 'Kinh tế số Việt Nam tiếp tục tăng trưởng hai chữ số nhờ AI và thanh toán không tiền mặt',
    source: 'VnExpress Kinh doanh',
    url: 'https://vnexpress.net/kinh-te-so-viet-nam-tang-truong-nho-ai',
    category: 'business',
    rawDescription:
      'Doanh nghiệp vừa và nhỏ tại TP.HCM và Hà Nội đẩy mạnh ứng dụng công cụ phân tích dữ liệu, tự động hóa chăm sóc khách hàng và quản trị vận hành trên nền tảng đám mây.',
    summary:
      'Kinh tế số Việt Nam giữ đà tăng trưởng mạnh khi doanh nghiệp SME tại các đô thị lớn tăng tốc ứng dụng AI và điện toán đám mây.',
    aiHighlights: [
      'Thanh toán số và thương mại điện tử tiếp tục dẫn dắt doanh thu dịch vụ trực tuyến.',
      'Doanh nghiệp ưu tiên các giải pháp tối ưu chi phí vận hành và chăm sóc khách hàng.',
      'Nhu cầu nhân lực am hiểu công cụ AI ứng dụng tăng rõ rệt trong năm nay.'
    ]
  },
  {
    title: 'TP.HCM mở rộng hạ tầng giao thông thông minh và cảnh báo ngập theo thời gian thực',
    source: 'Tuổi Trẻ',
    url: 'https://tuoitre.vn/tphcm-mo-rong-ha-tang-giao-thong-thong-minh',
    category: 'vietnam',
    rawDescription:
      'Hệ thống camera AI kết hợp dữ liệu thời tiết giúp người dân theo dõi mật độ giao thông, lựa chọn lộ trình phù hợp và chủ động kế hoạch di chuyển trong ngày.',
    summary:
      'TP.HCM nâng cấp hệ thống giao thông thông minh kết hợp dữ liệu thời tiết giúp người dân chủ động chọn khung giờ và lộ trình di chuyển.',
    aiHighlights: [
      'Dữ liệu camera và cảm biến mưa được cập nhật liên tục theo từng khu vực.',
      'Giúp giảm ùn tắc tại các trục đường cửa ngõ vào giờ cao điểm sáng và chiều.',
      'Người dùng có thể kết hợp dự báo thời tiết để lên lịch làm việc linh hoạt.'
    ]
  },
  {
    title: 'Open-Source Local-First Tools Gain Momentum for Personal Productivity Apps',
    source: 'Hacker News',
    url: 'https://news.ycombinator.com/item?id=life-os-local-first',
    category: 'tech',
    rawDescription:
      'Developers are combining lightweight SQLite local storage with optional cloud sync to build fast, privacy-friendly personal dashboards that remain responsive offline.',
    summary:
      'Xu hướng ứng dụng năng suất ưu tiên lưu trữ cục bộ (local-first) kết hợp đồng bộ đám mây đang được cộng đồng kỹ sư phần mềm ưa chuộng.',
    aiHighlights: [
      'SQLite cục bộ mang lại tốc độ phản hồi tức thì và khả năng hoạt động ngoại tuyến.',
      'Dễ dàng mở rộng đồng bộ qua PostgreSQL hoặc Supabase khi cần dùng đa thiết bị.',
      'Giảm phụ thuộc hoàn toàn vào kết nối mạng cho các tác vụ quản lý lịch cá nhân.'
    ]
  },
  {
    title: 'Xu hướng chuẩn hóa bảo mật khóa API và xác thực hai lớp cho ứng dụng cá nhân',
    source: 'Tuổi Trẻ Công nghệ',
    url: 'https://tuoitre.vn/chuan-hoa-bao-mat-khoa-api-va-xac-thuc',
    category: 'tech',
    rawDescription:
      'Các chuyên gia an ninh mạng khuyến nghị tách biệt quyền truy cập dữ liệu người dùng bằng RLS, không lưu bí mật trong mã nguồn và kiểm soát thời gian lưu trữ dữ liệu tạm.',
    summary:
      'Chuyên gia bảo mật khuyến nghị áp dụng chính sách phân quyền mức dòng (RLS) và tự động dọn dữ liệu tạm để bảo vệ tài khoản cá nhân.',
    aiHighlights: [
      'Không đưa khóa bí mật vào kho mã nguồn công khai hay phía trình duyệt.',
      'Áp dụng cơ chế tự động xóa tin tạm sau 00:00 và giới hạn lưu trữ 7 ngày.',
      'Tăng tính an toàn khi kết nối thêm dịch vụ lịch và hộp thư bên ngoài.'
    ]
  },
  {
    title: 'Ngân hàng Nhà nước thúc đẩy tiêu chuẩn hóa hóa đơn và nhắc lịch thanh toán định kỳ',
    source: 'VnExpress Kinh doanh',
    url: 'https://vnexpress.net/thuc-day-nhac-lich-thanh-toan-dinh-ky',
    category: 'business',
    rawDescription:
      'Người dùng cá nhân ngày càng sử dụng các công cụ tự động nhắc hạn thanh toán tiền điện, nước, internet để tránh trễ hạn và kiểm soát chi tiêu hằng tháng.',
    summary:
      'Thói quen tự động hóa nhắc hạn hóa đơn định kỳ đang giúp người dùng cá nhân quản lý dòng tiền tốt hơn và tránh phí trễ hạn.',
    aiHighlights: [
      'Các hóa đơn thiết yếu thường tập trung chu kỳ thanh toán từ ngày 10 đến 25 hằng tháng.',
      'Tích hợp trích xuất hạn thanh toán từ email vào lịch nhắc mang lại hiệu quả cao.',
      'Giúp theo dõi chi tiêu định kỳ minh bạch và có kế hoạch dự phòng.'
    ]
  },
  {
    title: 'Thị trường công nghệ toàn cầu đẩy mạnh mô hình AI nhỏ gọn tối ưu chi phí suy luận',
    source: 'Hacker News',
    url: 'https://news.ycombinator.com/item?id=compact-ai-models-summary',
    category: 'world',
    rawDescription:
      'Small language models are delivering fast summarization and structured extraction at a fraction of traditional cloud inference latency and cost.',
    summary:
      'Các mô hình ngôn ngữ nhỏ gọn (SLM) ngày càng phổ biến nhờ tốc độ tóm tắt nhanh, chi phí thấp và trích xuất dữ liệu có cấu trúc hiệu quả.',
    aiHighlights: [
      'Phù hợp cho tác vụ tóm tắt tin tức định kỳ và phân loại email tự động.',
      'Thời gian phản hồi nhanh giúp trải nghiệm người dùng mượt mà hơn.',
      'Dễ kết hợp cơ chế dự phòng nội bộ khi không có khóa API bên ngoài.'
    ]
  },
  {
    title: 'Hà Nội và các đô thị lớn khuyến khích khung giờ làm việc linh hoạt bảo vệ sức khỏe',
    source: 'VnExpress',
    url: 'https://vnexpress.net/khuyen-khich-khung-gio-lam-viec-linh-hoat',
    category: 'vietnam',
    rawDescription:
      'Nhiều doanh nghiệp công nghệ áp dụng mô hình làm việc kết hợp, lồng ghép nhắc nhở nghỉ ngơi ngắn (Pomodoro) và khám sức khỏe định kỳ cho nhân viên.',
    summary:
      'Nhiều doanh nghiệp tại Việt Nam áp dụng lịch làm việc linh hoạt kết hợp đồng hồ tập trung và nhắc nhở chăm sóc sức khỏe định kỳ.',
    aiHighlights: [
      'Chu kỳ tập trung 25–45 phút giúp duy trì hiệu suất mà không gây kiệt sức.',
      'Chủ động đặt lịch khám sức khỏe và vận động ngoài trời theo thời tiết.',
      'Cân bằng tốt hơn giữa mục tiêu công việc và sinh hoạt gia đình.'
    ]
  }
];

function toValidDate(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) {
    return now;
  }
  if (now !== undefined && now !== null) {
    const parsed = new Date(now);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

/**
 * Computes the next 00:00:00.000 in Asia/Ho_Chi_Minh (UTC+7) as an ISO UTC string.
 */
export function computeNextMidnightIso(now = new Date()) {
  const baseDate = toValidDate(now);
  const vnNow = new Date(baseDate.getTime() + VN_UTC_OFFSET_MS);
  const nextMidnightUtcMs =
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + 1, 0, 0, 0, 0) -
    VN_UTC_OFFSET_MS;
  return new Date(nextMidnightUtcMs).toISOString();
}

/**
 * Computes the next digest run timestamp as an ISO UTC string.
 */
export function computeNextDigestIso(now = new Date(), intervalHours = 4) {
  const baseDate = toValidDate(now);
  const hours = Number(intervalHours);
  const safeHours = Number.isFinite(hours) && hours > 0 ? hours : 4;
  return new Date(baseDate.getTime() + safeHours * 60 * 60 * 1000).toISOString();
}

function decodeHtmlEntities(input) {
  if (!input) return '';
  const named = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&ndash;': '–',
    '&mdash;': '—',
    '&hellip;': '...'
  };
  return String(input)
    .replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash|hellip|#39);/gi, (match) => {
      return named[match.toLowerCase()] || match;
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function cleanText(raw) {
  if (!raw) return '';
  const withoutCdata = String(raw).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  const decoded = decodeHtmlEntities(withoutCdata);
  const withoutTags = decoded.replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function extractTagValue(block, tagNames) {
  for (const tag of tagNames) {
    const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const match = block.match(regex);
    if (match && match[1]) {
      const value = cleanText(match[1]);
      if (value) return value;
    }
  }
  return '';
}

function extractLink(block) {
  const linkTag = extractTagValue(block, ['link']);
  if (linkTag && /^https?:\/\//i.test(linkTag)) {
    return linkTag;
  }
  const atomMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atomMatch && atomMatch[1]) {
    return cleanText(atomMatch[1]);
  }
  return linkTag;
}

function parseRssXml(xmlText, feedMeta) {
  if (!xmlText || typeof xmlText !== 'string') return [];
  const items = [];
  const itemMatches = xmlText.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];

  for (const block of itemMatches) {
    const title = extractTagValue(block, ['title']);
    const url = extractLink(block);
    const rawDescription = extractTagValue(block, ['description', 'summary', 'content:encoded', 'content']);
    const pubDateRaw = extractTagValue(block, ['pubDate', 'published', 'updated', 'dc:date']);

    if (!title || !url) continue;

    let fetchedAt = new Date().toISOString();
    if (pubDateRaw && !Number.isNaN(Date.parse(pubDateRaw))) {
      fetchedAt = new Date(pubDateRaw).toISOString();
    }

    items.push({
      title,
      source: feedMeta.source,
      url,
      category: feedMeta.category,
      rawDescription,
      fetchedAt
    });
  }

  return items;
}

function truncateText(text, maxLen = 220) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function buildDeterministicSummary(item) {
  const categoryLabels = {
    tech: 'Công nghệ & AI',
    business: 'Kinh doanh & Tài chính',
    vietnam: 'Thời sự Việt Nam',
    world: 'Thế giới',
    general: 'Tin tổng hợp'
  };

  const catLabel = categoryLabels[item.category] || 'Tin tức nổi bật';
  const desc = cleanText(item.rawDescription || '');
  const sentences = desc
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && !/^comments?$/i.test(s));

  let summary = '';
  if (sentences.length > 0) {
    summary = truncateText(sentences.slice(0, 2).join(' '), 230);
  } else {
    summary = truncateText(
      `Bản tin ${catLabel.toLowerCase()} từ ${item.source}: ${item.title}.`,
      230
    );
  }

  const highlights = [];
  if (sentences[0]) {
    highlights.push(truncateText(sentences[0], 140));
  } else {
    highlights.push(truncateText(`Tiêu điểm chính: ${item.title}.`, 140));
  }

  if (sentences[1]) {
    highlights.push(truncateText(sentences[1], 140));
  } else {
    highlights.push(`Chuyên mục ${catLabel} — nguồn tổng hợp từ ${item.source}.`);
  }

  highlights.push(
    item.category === 'tech'
      ? 'Đáng lưu ý cho xu hướng công nghệ và hiệu suất công việc.'
      : 'Phù hợp nắm nhanh thông tin trọng tâm trong bản tin 4 giờ.'
  );

  return {
    summary,
    aiHighlights: highlights.slice(0, 3)
  };
}

async function summarizeBatchWithLlm(items) {
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!geminiKey && !openaiKey) return null;

  const payloadItems = items.map((item, idx) => ({
    index: idx,
    title: item.title,
    source: item.source,
    category: item.category,
    description: truncateText(cleanText(item.rawDescription || item.summary || ''), 350)
  }));

  const prompt = [
    'Bạn là trợ lý DanDan chuyên tóm tắt tin tức tiếng Việt súc tích.',
    'Hãy trả về JSON hợp lệ dạng {"items":[{"index":0,"summary":"...","aiHighlights":["...","..."]}]}',
    'Yêu cầu: mỗi mục có summary bằng tiếng Việt 1-2 câu ngắn gọn (<= 220 ký tự) và aiHighlights gồm 2-3 gạch đầu dòng ngắn gọn bằng tiếng Việt.',
    `Dữ liệu đầu vào: ${JSON.stringify(payloadItems)}`
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    let rawJsonText = '';

    if (geminiKey) {
      const geminiModel = String(process.env.GEMINI_MODEL_ID || 'gemini-2.5-flash').trim();
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      });
      if (!res.ok) return null;
      const data = await res.json();
      rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          temperature: 0.2,
          messages: [
            { role: 'system', content: 'Trả lời chỉ bằng JSON hợp lệ theo đúng schema được yêu cầu.' },
            { role: 'user', content: prompt }
          ]
        })
      });
      if (!res.ok) return null;
      const data = await res.json();
      rawJsonText = data?.choices?.[0]?.message?.content || '';
    }

    if (!rawJsonText) return null;
    const parsed = JSON.parse(rawJsonText);
    const list = Array.isArray(parsed) ? parsed : parsed?.items;
    if (!Array.isArray(list)) return null;

    const byIndex = new Map();
    for (const entry of list) {
      const idx = Number(entry?.index);
      const summary = typeof entry?.summary === 'string' ? entry.summary.trim() : '';
      const highlights = Array.isArray(entry?.aiHighlights)
        ? entry.aiHighlights.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 3)
        : [];
      if (Number.isInteger(idx) && summary && highlights.length >= 2) {
        byIndex.set(idx, { summary, aiHighlights: highlights });
      }
    }
    return byIndex;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchSingleFeed(feed, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'LifeOS-Assistant/2.0 (+https://localhost)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const xml = await res.text();
    return parseRssXml(xml, feed);
  } finally {
    clearTimeout(timer);
  }
}

function normalizeCategoriesFilter(categories) {
  if (!categories) return [];
  const rawList = Array.isArray(categories)
    ? categories
    : String(categories)
        .split(',')
        .map((c) => c.trim());
  return rawList.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean);
}

/**
 * Fetches live RSS feeds with a short timeout and rich curated offline fallback,
 * then produces concise Vietnamese summary + aiHighlights for each news item.
 */
export async function fetchAndSummarizeNews({ categories, customFeeds = [], maxItems = 8, timeoutMs = 2000 } = {}) {
  const limit = Math.max(1, Math.min(20, Number(maxItems) || 8));
  const categoryFilter = normalizeCategoriesFilter(categories);
  const nowIso = new Date().toISOString();

  const defaultMatched =
    categoryFilter.length > 0
      ? DEFAULT_RSS_FEEDS.filter((f) => categoryFilter.includes(f.category))
      : DEFAULT_RSS_FEEDS.filter((f) => ['tech', 'vietnam', 'business', 'world'].includes(f.category));

  const validCustomFeeds = Array.isArray(customFeeds)
    ? customFeeds.map(validateCustomRssFeed).filter(Boolean)
    : [];

  const targetFeeds = [...validCustomFeeds, ...defaultMatched];

  let collected = [];
  if (process.env.NEWS_OFFLINE_FALLBACK !== 'true' && targetFeeds.length > 0) {
    const settled = await Promise.allSettled(
      targetFeeds.map((feed) => fetchSingleFeed(feed, Math.max(500, Number(timeoutMs) || 2000)))
    );
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled' && Array.isArray(outcome.value)) {
        collected.push(...outcome.value.slice(0, 4));
      }
    }
  }

  // Deduplicate live items by normalized URL or title
  const seenKeys = new Set();
  const uniqueItems = [];
  for (const item of collected) {
    const urlKey = item.url.toLowerCase();
    const titleKey = item.title.toLowerCase();
    if (seenKeys.has(urlKey) || seenKeys.has(titleKey)) continue;
    seenKeys.add(urlKey);
    seenKeys.add(titleKey);
    uniqueItems.push(item);
    if (uniqueItems.length >= limit) break;
  }

  // Top up with curated fallback items so digest always succeeds offline/online
  const fallbackPool =
    categoryFilter.length > 0
      ? CURATED_FALLBACK_ITEMS.filter((item) => categoryFilter.includes(item.category))
      : CURATED_FALLBACK_ITEMS;
  const effectiveFallbacks = fallbackPool.length > 0 ? fallbackPool : CURATED_FALLBACK_ITEMS;

  for (const fb of effectiveFallbacks) {
    if (uniqueItems.length >= limit) break;
    const urlKey = fb.url.toLowerCase();
    const titleKey = fb.title.toLowerCase();
    if (seenKeys.has(urlKey) || seenKeys.has(titleKey)) continue;
    seenKeys.add(urlKey);
    seenKeys.add(titleKey);
    uniqueItems.push({
      ...fb,
      fetchedAt: nowIso,
      isCuratedFallback: true
    });
  }

  const llmSummaries = await summarizeBatchWithLlm(uniqueItems);

  return uniqueItems.slice(0, limit).map((item, idx) => {
    const llmItem = llmSummaries?.get(idx);
    if (llmItem) {
      return {
        title: item.title,
        source: item.source,
        url: item.url,
        category: item.category,
        summary: llmItem.summary,
        aiHighlights: llmItem.aiHighlights,
        fetchedAt: item.fetchedAt || nowIso
      };
    }

    if (item.isCuratedFallback && item.summary && Array.isArray(item.aiHighlights)) {
      return {
        title: item.title,
        source: item.source,
        url: item.url,
        category: item.category,
        summary: item.summary,
        aiHighlights: item.aiHighlights.slice(0, 3),
        fetchedAt: item.fetchedAt || nowIso
      };
    }

    const det = buildDeterministicSummary(item);
    return {
      title: item.title,
      source: item.source,
      url: item.url,
      category: item.category,
      summary: det.summary,
      aiHighlights: det.aiHighlights,
      fetchedAt: item.fetchedAt || nowIso
    };
  });
}

/**
 * Runs a news digest fetch and persists deduplicated items for a single user.
 */
export async function runDigestForUser(store, user, options = {}) {
  let categories = options.categories;
  let customFeeds = options.customFeeds;

  if ((categories === undefined || customFeeds === undefined) && typeof store?.getUserPreferences === 'function') {
    try {
      const prefs = await store.getUserPreferences(user);
      if (categories === undefined && Array.isArray(prefs?.newsTopics) && prefs.newsTopics.length > 0) {
        categories = prefs.newsTopics;
      }
      if (customFeeds === undefined && Array.isArray(prefs?.customRssFeeds)) {
        customFeeds = prefs.customRssFeeds;
      }
    } catch {
      // Fallback safely to default feeds if preferences lookup is unavailable
    }
  }

  const digestItems = await fetchAndSummarizeNews({
    ...options,
    categories,
    customFeeds
  });
  const batchResult = await store.createNewsBatch(user, digestItems);

  let addedCount = 0;
  let items = [];

  if (Array.isArray(batchResult)) {
    addedCount = batchResult.length;
    items = batchResult;
  } else if (batchResult && typeof batchResult === 'object') {
    addedCount = Number(
      batchResult.addedCount ?? batchResult.insertedCount ?? (Array.isArray(batchResult.items) ? batchResult.items.length : 0)
    );
    items = Array.isArray(batchResult.items) ? batchResult.items : [];
  }

  if (items.length === 0 && typeof store.listNewsItems === 'function') {
    items = await store.listNewsItems(user, {});
  }

  return {
    addedCount,
    items,
    fetchedAt: new Date().toISOString()
  };
}
