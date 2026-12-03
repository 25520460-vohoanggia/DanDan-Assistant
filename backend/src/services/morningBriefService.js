import { GoogleGenAI } from '@google/genai';
import { calculateFinanceSummary } from './financeService.js';

export const AVAILABLE_WATCHLIST = [
  { id: 'vn-index', label: 'VN-Index', keywords: ['vn-index', 'vnindex', 'chứng khoán', 'cổ phiếu', 'hose', 'thanh khoản'] },
  { id: 'fpt', label: 'FPT', keywords: ['fpt', 'bán dẫn', 'ai factory', 'nvidia', 'phần mềm'] },
  { id: 'vcb', label: 'VCB', keywords: ['vcb', 'vietcombank', 'ngân hàng', 'tín dụng', 'lãi suất'] },
  { id: 'ai-semiconductor', label: 'AI & Bán dẫn', keywords: ['ai', 'webgpu', 'onnx', 'trí tuệ nhân tạo', 'bán dẫn', 'chip', 'llm', 'gemini'] },
  { id: 'fintech', label: 'Fintech & MoMo', keywords: ['fintech', 'momo', 'thanh toán số', 'sinh trắc học', 'ví điện tử', 'qr'] },
  { id: 'gold-fx', label: 'Vàng & Tỷ giá', keywords: ['vàng', 'sjc', 'tỷ giá', 'usd', 'lạm phát', 'fed'] }
];

export const DEFAULT_WATCHLIST = ['vn-index', 'fpt', 'ai-semiconductor', 'fintech'];

const BRIEF_CACHE_TTL_MS = 15 * 60 * 1000;
const COOLDOWN_MS = 60_000;

const RSS_SOURCES = [
  {
    name: 'VnExpress Số Hóa',
    url: 'https://vnexpress.net/rss/so-hoa.rss',
    defaultCategory: 'Công nghệ & AI'
  },
  {
    name: 'VnExpress Kinh Doanh',
    url: 'https://vnexpress.net/rss/kinh-doanh.rss',
    defaultCategory: 'Chứng khoán & Vĩ mô'
  },
  {
    name: 'CafeF Chứng Khoán',
    url: 'https://cafef.vn/thi-truong-chung-khoan.rss',
    defaultCategory: 'Chứng khoán & Vĩ mô'
  },
  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    defaultCategory: 'Công nghệ & AI'
  }
];

const digestCache = new Map();

let feedCache = {
  fetchedAt: 0,
  articles: [],
  sourceMode: 'curated'
};
let cachedGemini = null;
let geminiCooldownUntil = 0;

function getGeminiClient() {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey.startsWith('your-')) return null;
  if (!cachedGemini || cachedGemini.apiKey !== apiKey) {
    cachedGemini = {
      apiKey,
      client: new GoogleGenAI({ apiKey, apiVersion: 'v1beta' })
    };
  }
  return cachedGemini.client;
}

function stripHtmlTags(raw = '') {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? stripHtmlTags(match[1]) : '';
}

function classifyArticleMeta(title = '', summary = '', fallbackCategory = 'Công nghệ & AI') {
  const blob = `${title} ${summary}`.toLowerCase();

  let category = fallbackCategory;
  if (/(fintech|momo|thanh toán|ví điện tử|sinh trắc|qr|ngân hàng số|chống lừa đảo)/.test(blob)) {
    category = 'Fintech & Thanh toán';
  } else if (/(vn-index|chứng khoán|cổ phiếu|vcb|fpt|tỷ giá|vàng|lãi suất|gdp|vĩ mô|ngân hàng)/.test(blob)) {
    category = /(ai |chip|bán dẫn|nvidia|fpt)/.test(blob) && !/(cổ phiếu|vn-index)/.test(blob)
      ? 'Công nghệ & AI'
      : 'Chứng khoán & Vĩ mô';
  } else if (/(ai|trí tuệ|webgpu|chip|bán dẫn|phần mềm|công nghệ|mô hình|onnx)/.test(blob)) {
    category = 'Công nghệ & AI';
  }

  let sentiment = 'Trung lập';
  if (/(tăng|bứt phá|kỷ lục|lạc quan|mở rộng|hợp tác|đột phá|hưởng lợi|an toàn|tích cực)/.test(blob)) {
    sentiment = 'Tích cực';
  } else if (/(giảm|cảnh báo|lừa đảo|rủi ro|biến động|thắt chặt|thận trọng|sụt)/.test(blob)) {
    sentiment = 'Thận trọng';
  }

  const tickers = [];
  if (/(vn-index|vnindex|chứng khoán|hose)/.test(blob)) tickers.push('VN-Index');
  if (/fpt/.test(blob)) tickers.push('FPT');
  if (/(vcb|vietcombank)/.test(blob)) tickers.push('VCB');
  if (/(ai|llm|webgpu|onnx|bán dẫn|chip)/.test(blob)) tickers.push('AI');
  if (/(momo|fintech|ví điện tử|thanh toán|sinh trắc)/.test(blob)) tickers.push('MoMo/Fintech');
  if (/(vàng|tỷ giá|usd|sjc)/.test(blob)) tickers.push('Vàng/Tỷ giá');
  if (tickers.length === 0) {
    tickers.push(category === 'Công nghệ & AI' ? 'AI' : category === 'Fintech & Thanh toán' ? 'MoMo/Fintech' : 'VN-Index');
  }

  return { category, sentiment, tickers: tickers.slice(0, 3) };
}

function buildCuratedFallbackArticles() {
  const now = Date.now();
  const base = [
    {
      id: 'brief-ai-edge-1',
      title: 'WebGPU và mô hình AI lượng tử hóa Q8 tăng tốc xử lý trực tiếp ngay trên trình duyệt',
      source: 'VnExpress Số Hóa',
      category: 'Công nghệ & AI',
      sentiment: 'Tích cực',
      tickers: ['AI', 'FPT'],
      takeaway: 'Các mô hình nhúng đa ngữ nhẹ chạy cục bộ giúp bảo vệ dữ liệu nhạy cảm của người dùng trước khi kết nối Cloud.',
      url: 'https://vnexpress.net/so-hoa',
      publishedAt: new Date(now - 35 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-stock-vnindex-2',
      title: 'VN-Index giữ vững vùng tích lũy, dòng tiền ưu tiên nhóm Công nghệ và Ngân hàng đầu ngành',
      source: 'CafeF Chứng Khoán',
      category: 'Chứng khoán & Vĩ mô',
      sentiment: 'Tích cực',
      tickers: ['VN-Index', 'VCB', 'FPT'],
      takeaway: 'Thanh khoản cải thiện ở nhóm vốn hóa lớn; nhà đầu tư cá nhân được khuyến nghị duy trì kỷ luật phân bổ ngân sách.',
      url: 'https://cafef.vn/thi-truong-chung-khoan.chn',
      publishedAt: new Date(now - 68 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-fintech-momo-3',
      title: 'Cảnh báo chiêu trò giả mạo ví điện tử & ngân hàng yêu cầu xác thực sinh trắc học qua link lạ',
      source: 'Fintech & An toàn ví',
      category: 'Fintech & Thanh toán',
      sentiment: 'Thận trọng',
      tickers: ['MoMo/Fintech', 'VCB'],
      takeaway: 'Tuyệt đối không bấm tên miền đuôi .xyz/.top hoặc cài file .apk; mọi xác thực chỉ thực hiện trên app chính thức.',
      url: 'https://vnexpress.net/kinh-doanh',
      publishedAt: new Date(now - 95 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-fpt-chip-4',
      title: 'FPT mở rộng hạ tầng AI Factory và đào tạo kỹ sư bán dẫn phục vụ chuyển đổi số doanh nghiệp',
      source: 'VnExpress Số Hóa',
      category: 'Công nghệ & AI',
      sentiment: 'Tích cực',
      tickers: ['FPT', 'AI'],
      takeaway: 'Nhu cầu nhân lực AI ứng dụng và tối ưu hệ thống Agentic Workflow tại Việt Nam tiếp tục tăng mạnh cuối năm.',
      url: 'https://vnexpress.net/so-hoa',
      publishedAt: new Date(now - 140 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-gold-fx-5',
      title: 'Giá vàng và tỷ giá USD đi ngang khi thị trường chờ tín hiệu chính sách điều hành mới',
      source: 'VnExpress Kinh Doanh',
      category: 'Chứng khoán & Vĩ mô',
      sentiment: 'Trung lập',
      tickers: ['Vàng/Tỷ giá', 'VN-Index'],
      takeaway: 'Biên độ dao động hẹp giúp chi phí sinh hoạt và kế hoạch tiết kiệm ngắn hạn của người dùng ít chịu áp lực.',
      url: 'https://vnexpress.net/kinh-doanh',
      publishedAt: new Date(now - 190 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-fintech-qr-6',
      title: 'Thanh toán không tiền mặt qua ví MoMo và QR liên ngân hàng tăng trưởng hai chữ số',
      source: 'VnExpress Kinh Doanh',
      category: 'Fintech & Thanh toán',
      sentiment: 'Tích cực',
      tickers: ['MoMo/Fintech'],
      takeaway: 'Thói quen ghi nhận biến động số dư tự động giúp người trẻ kiểm soát ngân sách tuần chính xác hơn.',
      url: 'https://vnexpress.net/kinh-doanh',
      publishedAt: new Date(now - 230 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-vcb-credit-7',
      title: 'VCB đẩy mạnh tín dụng xanh và gói hỗ trợ sinh viên công nghệ khởi nghiệp',
      source: 'CafeF Chứng Khoán',
      category: 'Chứng khoán & Vĩ mô',
      sentiment: 'Tích cực',
      tickers: ['VCB', 'VN-Index'],
      takeaway: 'Nhóm ngân hàng thương mại quốc doanh giữ nền tảng an toàn vốn ổn định trong quý cuối năm.',
      url: 'https://cafef.vn/thi-truong-chung-khoan.chn',
      publishedAt: new Date(now - 270 * 60 * 1000).toISOString()
    },
    {
      id: 'brief-ai-agent-8',
      title: 'Xu hướng trợ lý AI Hybrid: Giữ dữ liệu cá nhân tại máy, chỉ gửi ngữ cảnh đã ẩn danh lên Cloud',
      source: 'VnExpress Số Hóa',
      category: 'Công nghệ & AI',
      sentiment: 'Tích cực',
      tickers: ['AI', 'MoMo/Fintech'],
      takeaway: 'Kiến trúc Hybrid Edge + Cloud trở thành chuẩn mực bảo mật mới cho các trợ lý cá nhân thế hệ 2026.',
      url: 'https://vnexpress.net/so-hoa',
      publishedAt: new Date(now - 310 * 60 * 1000).toISOString()
    }
  ];
  return base;
}

async function fetchSingleRssSource(source, timeoutMs = 3800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'DanDan-MorningBrief/2.0' }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const itemBlocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const parsed = [];
    for (let i = 0; i < Math.min(itemBlocks.length, 5); i += 1) {
      const block = itemBlocks[i];
      const title = extractTag(block, 'title');
      const link = extractTag(block, 'link');
      const desc = extractTag(block, 'description');
      const pubDate = extractTag(block, 'pubDate');
      if (!title || title.length < 10) continue;

      const takeaway = desc
        ? desc.slice(0, 175) + (desc.length > 175 ? '...' : '')
        : title;
      const meta = classifyArticleMeta(title, desc, source.defaultCategory);
      const publishedMs = Date.parse(pubDate);

      parsed.push({
        id: `rss-${Buffer.from(link || title).toString('base64').slice(0, 12)}-${i}`,
        title,
        source: source.name,
        category: meta.category,
        sentiment: meta.sentiment,
        tickers: meta.tickers,
        takeaway,
        url: /^https?:\/\//i.test(link) ? link : '',
        publishedAt: Number.isFinite(publishedMs) ? new Date(publishedMs).toISOString() : new Date().toISOString()
      });
    }
    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMorningArticles({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && feedCache.articles.length > 0 && now - feedCache.fetchedAt < BRIEF_CACHE_TTL_MS) {
    return { articles: feedCache.articles, sourceMode: feedCache.sourceMode, cached: true };
  }

  const skipNetwork =
    process.env.NODE_ENV === 'test' ||
    String(process.env.DISABLE_EXTERNAL_RSS || '').toLowerCase() === 'true';

  let liveArticles = [];
  if (!skipNetwork) {
    const settled = await Promise.allSettled(RSS_SOURCES.map((src) => fetchSingleRssSource(src, 3800)));
    settled.forEach((res) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        liveArticles.push(...res.value);
      }
    });
  }

  const allowOfflineStub =
    process.env.NODE_ENV === 'test' ||
    String(process.env.NEWS_OFFLINE_FALLBACK || '').toLowerCase() === 'true';

  const fallback = allowOfflineStub ? buildCuratedFallbackArticles() : [];
  const seenTitles = new Set();
  const combined = [];
  for (const item of [...liveArticles, ...fallback]) {
    const normTitle = item.title.toLowerCase().trim();
    if (seenTitles.has(normTitle)) continue;
    seenTitles.add(normTitle);
    combined.push(item);
    if (combined.length >= 12) break;
  }

  const sourceMode = liveArticles.length > 0
    ? 'live_rss'
    : allowOfflineStub
      ? 'curated_test_offline'
      : 'live_rss_empty';
  feedCache = {
    fetchedAt: now,
    articles: combined,
    sourceMode
  };

  return { articles: combined, sourceMode, cached: false };
}

export function normalizeWatchlistIds(rawList) {
  const validIds = new Set(AVAILABLE_WATCHLIST.map((w) => w.id));
  const cleaned = Array.isArray(rawList)
    ? Array.from(new Set(rawList.map((t) => String(t || '').trim().toLowerCase()).filter((id) => validIds.has(id))))
    : [];
  return cleaned.length > 0 ? cleaned : [...DEFAULT_WATCHLIST];
}

function buildDeterministicBullets({ articles, watchlist, financeSummary }) {
  const labels = watchlist
    .map((id) => AVAILABLE_WATCHLIST.find((w) => w.id === id)?.label)
    .filter(Boolean)
    .join(', ');
  const topTech = articles.find((a) => a.category === 'Công nghệ & AI') || articles[0];
  const topMarket = articles.find((a) => a.category === 'Chứng khoán & Vĩ mô') || articles[1] || articles[0];
  const weeklyExpense = Number(financeSummary?.weeklyExpense || 0);
  const weeklyBudget = Number(financeSummary?.weeklyBudgetVnd || 1500000);
  const pct = weeklyBudget > 0 ? Math.round((weeklyExpense / weeklyBudget) * 100) : 0;

  return [
    topTech?.title
      ? `Tin công nghệ đáng chú ý: ${topTech.title}.`
      : `Theo dõi chủ đề ${labels || 'công nghệ'} — chưa có bài RSS mới trong lần cập nhật này.`,
    topMarket?.title
      ? `Diễn biến thị trường: ${topMarket.title}.`
      : 'Chưa có bài RSS thị trường mới; bấm Làm mới để tải lại nguồn tin trực tiếp.',
    `Chi tiêu tuần hiện tại: ${weeklyExpense.toLocaleString('vi-VN')}đ / ${weeklyBudget.toLocaleString('vi-VN')}đ ngân sách (${pct}%).`
  ];
}

export async function synthesizeExecutiveBrief({ articles = [], watchlist = DEFAULT_WATCHLIST, financeSummary = {}, forceRefresh = false } = {}) {
  const topIds = articles.slice(0, 6).map((a) => a.id).join(',');
  const cacheKey = `${watchlist.join(',')}|${topIds}|${financeSummary.weeklyExpense || 0}|${financeSummary.weeklyBudgetVnd || 1500000}`;
  const cached = digestCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.at < BRIEF_CACHE_TTL_MS) {
    return cached.bullets;
  }

  const client = getGeminiClient();
  if (client && articles.length > 0 && Date.now() >= geminiCooldownUntil && process.env.NODE_ENV !== 'test') {
    let timer;
    try {
      const topLines = articles
        .slice(0, 6)
        .map((a, idx) => `${idx + 1}. [${a.source} | ${a.category}] ${a.title} — ${a.takeaway}`)
        .join('\n');
      const labels = watchlist
        .map((id) => AVAILABLE_WATCHLIST.find((w) => w.id === id)?.label || id)
        .join(', ');
      const weeklyExpense = Number(financeSummary.weeklyExpense || 0);
      const weeklyBudget = Number(financeSummary.weeklyBudgetVnd || 1500000);
      const prompt = [
        'Bạn là trợ lý điều hành DanDan. Dựa CHÍNH XÁC trên các bài báo RSS hôm nay và số liệu chi tiêu thật dưới đây, hãy viết đúng 3 gạch đầu dòng tóm tắt sắc sảo bằng tiếng Việt (mỗi dòng <= 28 từ, không bịa sự kiện, không markdown thừa):',
        '- Dòng 1: Điểm tin Công nghệ / AI đáng chú ý nhất.',
        '- Dòng 2: Nhịp Chứng khoán / Kinh doanh hôm nay.',
        '- Dòng 3: Nhận xét sát thực tế về ngân sách tuần cá nhân của người dùng.',
        `Chủ đề người dùng theo dõi: ${labels}. Chi tiêu tuần: ${weeklyExpense.toLocaleString('vi-VN')}đ / ${weeklyBudget.toLocaleString('vi-VN')}đ.`,
        topLines
      ].join('\n');

      const model = String(process.env.GEMINI_MODEL_ID || 'gemini-2.5-flash').trim();
      const response = await Promise.race([
        client.models.generateContent({
          model,
          contents: prompt,
          config: {
            temperature: 0.2,
            ...(model.includes('2.5-flash') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
          }
        }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Gemini morning brief timeout')), 9000);
        })
      ]);
      const text = response?.text || '';
      const lines = text
        .split('\n')
        .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
        .filter((l) => l.length > 12)
        .slice(0, 3);
      if (lines.length === 3) {
        digestCache.set(cacheKey, { at: Date.now(), bullets: lines });
        return lines;
      }
    } catch {
      geminiCooldownUntil = Date.now() + COOLDOWN_MS;
    } finally {
      clearTimeout(timer);
    }
  }

  return buildDeterministicBullets({ articles, watchlist, financeSummary });
}

export async function getMorningBrief({ store, userCtx, requestedTopics, forceRefresh = false } = {}) {
  const [{ articles, sourceMode }, prefs, allTx] = await Promise.all([
    fetchMorningArticles({ forceRefresh }),
    typeof store.getUserPreferences === 'function' ? store.getUserPreferences(userCtx) : Promise.resolve({}),
    store.getAllFinanceTransactionsForSummary(userCtx)
  ]);

  const savedWatchlist = normalizeWatchlistIds(prefs?.morningWatchlist || DEFAULT_WATCHLIST);
  const watchlist =
    Array.isArray(requestedTopics) && requestedTopics.length > 0
      ? normalizeWatchlistIds(requestedTopics)
      : savedWatchlist;

  const financeSummary = calculateFinanceSummary(allTx || [], { weeklyBudgetVnd: prefs?.weeklyBudgetVnd });
  const digestBullets = await synthesizeExecutiveBrief({ articles, watchlist, financeSummary, forceRefresh });

  return {
    articles,
    digestBullets,
    watchlist,
    availableWatchlist: AVAILABLE_WATCHLIST,
    sourceMode,
    updatedAt: new Date().toISOString(),
    financeContext: {
      weeklyExpense: financeSummary.weeklyExpense,
      weeklyBudgetVnd: financeSummary.weeklyBudgetVnd,
      netBalance: financeSummary.netBalance
    }
  };
}
