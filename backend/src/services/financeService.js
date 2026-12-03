import { GoogleGenAI } from '@google/genai';

/**
 * Finance Service — Phân tích biến động số dư thông báo ngân hàng / ví điện tử
 * và tổng hợp báo cáo thu chi thông minh (Stage 3).
 */

export const WEEKLY_BUDGET_VND = 1_500_000;

let cachedFinanceGemini = null;

function getFinanceGeminiClient() {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey.startsWith('your-')) return null;
  if (!cachedFinanceGemini || cachedFinanceGemini.apiKey !== apiKey) {
    cachedFinanceGemini = {
      apiKey,
      client: new GoogleGenAI({ apiKey, apiVersion: 'v1beta' })
    };
  }
  return cachedFinanceGemini.client;
}

export const FINANCE_PLATFORMS = [
  { id: 'momo', name: 'MoMo', icon: '👛', color: '#db2777' },
  { id: 'zalopay', name: 'ZaloPay', icon: '⚡', color: '#0284c7' },
  { id: 'shopeepay', name: 'ShopeePay', icon: '🛍️', color: '#ea580c' },
  { id: 'vcb', name: 'Vietcombank', icon: '🏦', color: '#059669' },
  { id: 'tcb', name: 'Techcombank', icon: '🔴', color: '#dc2626' },
  { id: 'mb', name: 'MB Bank', icon: '🎖️', color: '#2563eb' },
  { id: 'tpbank', name: 'TPBank', icon: '🟣', color: '#7c3aed' },
  { id: 'cash', name: 'Tiền mặt', icon: '💵', color: '#16a34a' },
  { id: 'other', name: 'Khác', icon: '💳', color: '#475569' }
];

export const FINANCE_CATEGORIES = [
  'Ăn uống',
  'Mua sắm',
  'Di chuyển',
  'Hóa đơn',
  'Lương/Thu nhập',
  'Giải trí',
  'Sức khỏe',
  'Khác'
];

/**
 * Trích xuất số tiền từ chuỗi văn bản (hỗ trợ định dạng VNĐ: 45.000, 150,000, 1.250.000đ, 50k...)
 */
export function extractAmount(text) {
  if (!text) return 0;
  const str = String(text);

  // Match dạng "45k", "150k"
  const kMatch = str.match(/(?:^|[^\d])(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngan)(?:[^\w]|$)/i);
  if (kMatch) {
    const val = parseFloat(kMatch[1].replace(',', '.'));
    if (!Number.isNaN(val)) return Math.round(val * 1000);
  }

  // Match dạng tiền có dấu chấm/phẩy: 45.000, 150,000, 1.250.000 VND
  const numMatches = str.match(/([+-]?\s*\d{1,3}(?:[.,]\d{3})+(?:\s*(?:VND|VNĐ|đ|d))?)/gi);
  if (numMatches && numMatches.length > 0) {
    for (const match of numMatches) {
      const cleanNum = match.replace(/[^\d]/g, '');
      const parsed = parseInt(cleanNum, 10);
      if (!Number.isNaN(parsed) && parsed > 500 && parsed < 5000000000) {
        return parsed;
      }
    }
  }

  // Fallback số nguyên bình thường > 1000
  const plainMatch = str.match(/\b\d{4,9}\b/);
  if (plainMatch) {
    const val = parseInt(plainMatch[0], 10);
    if (!Number.isNaN(val)) return val;
  }

  return 0;
}

/**
 * Xác định nền tảng (MoMo, ZaloPay, ShopeePay, Ngân hàng...)
 */
export function detectPlatform(text, packageName = '') {
  const lowerText = String(text || '').toLowerCase();
  const lowerPkg = String(packageName || '').toLowerCase();

  if (lowerPkg.includes('momo') || lowerText.includes('momo') || lowerText.includes('ví momo')) return 'momo';
  if (lowerPkg.includes('zalopay') || lowerText.includes('zalopay') || lowerText.includes('zalo pay')) return 'zalopay';
  if (lowerPkg.includes('shopee') || lowerPkg.includes('airpay') || lowerText.includes('shopeepay') || lowerText.includes('shopee pay') || lowerText.includes('shopee')) return 'shopeepay';
  if (lowerPkg.includes('vcb') || lowerText.includes('vietcombank') || lowerText.includes('vcb') || lowerText.includes('vcb digibank') || lowerText.includes('sd tk')) return 'vcb';
  if (lowerPkg.includes('techcombank') || lowerText.includes('techcombank') || lowerText.includes('tcb')) return 'tcb';
  if (lowerPkg.includes('mbmobile') || lowerText.includes('mbbank') || lowerText.includes('mb bank') || lowerText.includes('mb:') || lowerText.includes('ngan hang quan doi')) return 'mb';
  if (lowerPkg.includes('tpbank') || lowerText.includes('tpbank') || lowerText.includes('tpb')) return 'tpbank';
  if (lowerText.includes('tiền mặt') || lowerText.includes('tien mat') || lowerText.includes('cash')) return 'cash';
  return 'other';
}

/**
 * Phân loại loại giao dịch (chi tiêu hay thu tiền vào)
 */
export function detectType(text) {
  const lower = String(text || '').toLowerCase();
  if (
    lower.includes('nhận được') ||
    lower.includes('nhận tiền') ||
    lower.includes('tiền vào') ||
    lower.includes('cộng tiền') ||
    lower.includes('hoàn tiền') ||
    lower.includes('lương') ||
    /\+\s*\d/.test(text)
  ) {
    return 'income';
  }
  return 'expense';
}

/**
 * Tự động đoán danh mục chi tiêu theo từ khóa ngữ nghĩa tiếng Việt
 */
export function detectCategory(text, type = 'expense') {
  if (type === 'income') return 'Lương/Thu nhập';
  const lower = String(text || '').toLowerCase();

  if (
    lower.includes('cafe') ||
    lower.includes('cà phê') ||
    lower.includes('coffee') ||
    lower.includes('highland') ||
    lower.includes('phở') ||
    lower.includes('cơm') ||
    lower.includes('bánh') ||
    lower.includes('trà sữa') ||
    lower.includes('quán ăn') ||
    lower.includes('nhà hàng') ||
    lower.includes('kfc') ||
    lower.includes('lotteria') ||
    lower.includes('circle k') ||
    lower.includes('gs25') ||
    lower.includes('7-eleven')
  ) {
    return 'Ăn uống';
  }

  if (
    lower.includes('shopee') ||
    lower.includes('lazada') ||
    lower.includes('tiki') ||
    lower.includes('siêu thị') ||
    lower.includes('winmart') ||
    lower.includes('coopmart') ||
    lower.includes('bách hóa xanh') ||
    lower.includes('mua sắm') ||
    lower.includes('thời trang') ||
    lower.includes('quần áo')
  ) {
    return 'Mua sắm';
  }

  if (
    lower.includes('grab') ||
    lower.includes('be:') ||
    lower.includes('be ') ||
    lower.includes('xanh sm') ||
    lower.includes('gojek') ||
    lower.includes('xăng') ||
    lower.includes('petrolimex') ||
    lower.includes('gửi xe') ||
    lower.includes('vé xe') ||
    lower.includes('taxi')
  ) {
    return 'Di chuyển';
  }

  if (
    lower.includes('tiền điện') ||
    lower.includes('tiền nước') ||
    lower.includes('internet') ||
    lower.includes('viettel') ||
    lower.includes('vinaphone') ||
    lower.includes('mobifone') ||
    lower.includes('fpt') ||
    lower.includes('hóa đơn') ||
    lower.includes('cước') ||
    lower.includes('học phí')
  ) {
    return 'Hóa đơn';
  }

  if (
    lower.includes('cgv') ||
    lower.includes('lotte cinema') ||
    lower.includes('rạp phim') ||
    lower.includes('netflix') ||
    lower.includes('spotify') ||
    lower.includes('steam') ||
    lower.includes('game')
  ) {
    return 'Giải trí';
  }

  if (
    lower.includes('thuốc') ||
    lower.includes('bệnh viện') ||
    lower.includes('phòng khám') ||
    lower.includes('pharmacity') ||
    lower.includes('long châu') ||
    lower.includes('khám bệnh')
  ) {
    return 'Sức khỏe';
  }

  return 'Khác';
}

/**
 * Bóc tách nội dung chi tiết từ thông báo ngân hàng / ví điện tử (Notification Parser)
 */
export function parseBankingNotification(rawText, packageName = '') {
  const clean = String(rawText || '').trim();
  if (!clean) {
    return null;
  }

  const platform = detectPlatform(clean, packageName);
  const type = detectType(clean);
  const amount = extractAmount(clean);
  const category = detectCategory(clean, type);

  // Trích xuất mô tả ngắn gọn
  let description = clean
    .replace(/^\[.*?\]\s*/, '')
    .replace(/^(?:bạn đã|giao dịch|thanh toán thành công|biến động số dư|sd tk)\s*[:\-]?\s*/i, '')
    .slice(0, 90)
    .trim();

  if (!description) {
    description = type === 'income' ? 'Nhận tiền vào' : 'Chi tiêu thanh toán';
  }

  return {
    platform,
    type,
    amount: amount || 0,
    currency: 'VND',
    category,
    description,
    source: 'notification',
    rawNotification: clean,
    transactionTime: new Date().toISOString()
  };
}

/**
 * Bóc tách SMS / thông báo biến động số dư hoặc ảnh biên lai bằng Gemini 2.5 Flash (có fallback cục bộ cho SMS).
 */
export async function parseFinanceInputWithGemini({ text = '', imageBase64 = '', imageMimeType = 'image/jpeg', packageName = '' } = {}) {
  const cleanText = String(text || '').trim();
  const cleanImg = String(imageBase64 || '').trim();
  if (!cleanText && !cleanImg) {
    return { error: 'Vui lòng dán nội dung tin nhắn hoặc chọn ảnh biên lai.' };
  }

  const client = getFinanceGeminiClient();
  if (client && process.env.NODE_ENV !== 'test') {
    const parts = [];
    if (cleanImg) {
      const commaIdx = cleanImg.indexOf(',');
      const cleanB64 = cleanImg.startsWith('data:') && commaIdx >= 0 ? cleanImg.slice(commaIdx + 1) : cleanImg;
      parts.push({
        inlineData: {
          data: cleanB64.trim(),
          mimeType: imageMimeType === 'image/jpg' ? 'image/jpeg' : imageMimeType || 'image/jpeg'
        }
      });
    }
    const validPlatforms = FINANCE_PLATFORMS.map((p) => p.id).join(', ');
    parts.push({
      text: [
        'Bóc tách chính xác 1 giao dịch tài chính từ nội dung/ảnh hóa đơn sau và trả về JSON duy nhất:',
        `{"amount": number (>0), "type": "expense"|"income", "platform": "${validPlatforms}", "category": "${FINANCE_CATEGORIES.join('|')}", "description": "mô tả ngắn <= 60 ký tự", "transactionTime": "ISO-8601 hoặc null"}`,
        cleanText ? `Văn bản đi kèm: ${cleanText}` : 'Chỉ phân tích từ ảnh hóa đơn / biên lai đính kèm.'
      ].join('\n')
    });

    try {
      const model = String(process.env.GEMINI_MODEL_ID || 'gemini-2.5-flash').trim();
      const res = await Promise.race([
        client.models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
          config: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            ...(model.includes('2.5-flash') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
          }
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini finance OCR timeout')), cleanImg ? 15_000 : 8_000))
      ]);
      const raw = String(res?.text || '').trim();
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
      const amount = Math.round(Number(parsed?.amount || 0));
      if (Number.isFinite(amount) && amount > 0) {
        const validPlat = FINANCE_PLATFORMS.some((p) => p.id === parsed.platform) ? parsed.platform : detectPlatform(cleanText, packageName);
        const type = parsed.type === 'income' ? 'income' : 'expense';
        const category = FINANCE_CATEGORIES.includes(parsed.category) ? parsed.category : detectCategory(cleanText || parsed.description, type);
        const txTime = parsed.transactionTime && !Number.isNaN(Date.parse(parsed.transactionTime))
          ? new Date(parsed.transactionTime).toISOString()
          : new Date().toISOString();
        return {
          parsed: {
            platform: validPlat,
            type,
            amount,
            currency: 'VND',
            category,
            description: String(parsed.description || '').trim().slice(0, 90) || (type === 'income' ? 'Nhận tiền vào' : 'Chi tiêu thanh toán'),
            source: cleanImg ? 'gemini-ocr' : 'gemini-sms',
            rawNotification: cleanText || '[Ảnh biên lai]',
            transactionTime: txTime
          }
        };
      }
    } catch {
      // Fall through to text parser when text is present or return image error below
    }
  }

  if (cleanImg && !cleanText) {
    return {
      error: client
        ? 'Không đọc được số tiền rõ ràng từ ảnh biên lai. Vui lòng chụp rõ hơn hoặc nhập thêm văn bản.'
        : 'Quét ảnh biên lai cần cấu hình GEMINI_API_KEY trên máy chủ.'
    };
  }

  const localParsed = parseBankingNotification(cleanText, packageName);
  if (!localParsed || !localParsed.amount) {
    return { error: 'Không nhận diện được số tiền hợp lệ trong nội dung vừa dán.' };
  }
  return { parsed: localParsed };
}

/**
 * Tổng hợp thống kê tài chính: tổng thu, tổng chi, số dư, phân bổ danh mục & nền tảng
 */
export function calculateFinanceSummary(transactions = [], options = {}) {
  const requestedBudget = Number(options?.weeklyBudgetVnd);
  const effectiveWeeklyBudget =
    Number.isFinite(requestedBudget) && requestedBudget >= 10_000
      ? Math.round(requestedBudget)
      : WEEKLY_BUDGET_VND;
  let totalIncome = 0;
  let totalExpense = 0;
  let weeklyExpense = 0;
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const categoryMap = {};
  const platformMap = {};

  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const txMs = Date.parse(t.transactionTime || t.createdAt || '');
      if (Number.isNaN(txMs) || txMs >= weekAgoMs) {
        weeklyExpense += amt;
      }
      const cat = t.category || 'Khác';
      categoryMap[cat] = (categoryMap[cat] || 0) + amt;
    }

    const plat = t.platform || 'other';
    platformMap[plat] = (platformMap[plat] || 0) + (t.type === 'income' ? amt : -amt);
  }

  const categoryBreakdown = Object.entries(categoryMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  const platformBreakdown = Object.entries(platformMap)
    .map(([platform, netAmount]) => ({
      platform,
      netAmount
    }))
    .sort((a, b) => Math.abs(b.netAmount) - Math.abs(a.netAmount));

  const netBalance = totalIncome - totalExpense;
  return {
    totalIncome,
    totalExpense,
    netSavings: netBalance,
    netBalance,
    weeklyExpense,
    weeklyBudgetVnd: effectiveWeeklyBudget,
    weeklyBudgetPct: effectiveWeeklyBudget > 0 ? Math.round((weeklyExpense / effectiveWeeklyBudget) * 100) : 0,
    count: transactions.length,
    categoryBreakdown,
    platformBreakdown
  };
}
