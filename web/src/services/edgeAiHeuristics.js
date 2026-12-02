const SYNONYM_GROUPS = [
  ['dien', 'tien dien', 'hoa don', 'cty dien luc', 'evn', 'internet', 'cuoc', 'fpt'],
  ['wifi', 'nha tro', 'mat khau', 'phong 302', 'internet', 'router'],
  ['momo', 'vi dien tu', 'chuyen khoan', 'thanh toan', 'vcb', 'mb', 'ngan hang'],
  ['lich', 'hop', 'hen', 'mentor', 'co van', 'phong van', 'thuc tap', 'bao cao'],
  ['chung khoan', 'co phieu', 'vn-index', 'vnindex', 'fpt', 'vcb', 'dau tu', 'tai chinh'],
  ['ai', 'tri tue nhan tao', 'ban dan', 'chip', 'webgpu', 'onnx', 'fintech'],
  ['lua dao', 'phishing', 'gia mao', 'otp', 'sinh trac hoc', 'khoa tai khoan', 'apk']
];

const RISKY_TLDS = ['.xyz', '.top', '.click', '.vip', '.icu', '.cc', '.tk', '.gq', '.ml', '.work', '.cfd'];
const BRAND_HOSTS = [
  { brand: 'MoMo', officialDomains: ['momo.vn'], spoofs: ['momo-', 'm0m0', 'momo24', 'momovip', 'xacthuc-momo'] },
  { brand: 'Vietcombank', officialDomains: ['vietcombank.com.vn'], spoofs: ['vcb-', 'vietcombank-', 'vietc0m', 'vcb247', 'xacthuc'] },
  { brand: 'MB Bank', officialDomains: ['mbbank.com.vn'], spoofs: ['mbbank-', 'mb-xacthuc', 'mb24h'] },
  { brand: 'Techcombank', officialDomains: ['techcombank.com', 'techcombank.com.vn'], spoofs: ['techcombank-', 'tcb-'] },
  { brand: 'VNeID / Dịch vụ công', officialDomains: ['dichvucong.gov.vn', 'vneid.gov.vn'], spoofs: ['vneid', 'dichvucong-', 'congan-'] }
];

export const SCAM_ARCHETYPES = [
  {
    id: 'momo_lock_biometric',
    title: 'Giả mạo MoMo dọa khóa ví & cập nhật sinh trắc học',
    category: 'Giả mạo ví điện tử',
    description: 'Tin nhắn đe dọa khóa ví MoMo sau vài giờ và ép bấm link lạ nhập CCCD/OTP.',
    sampleText: 'Ví MoMo bị khóa sau 2 giờ do chưa cập nhật sinh trắc học, truy cập link momo xyz nhập OTP và CCCD ngay',
    advice: 'MoMo chỉ cập nhật sinh trắc học trực tiếp trong ứng dụng MoMo chính thức, không bao giờ gửi link lạ.'
  },
  {
    id: 'bank_biometric_link',
    title: 'Giả mạo ngân hàng yêu cầu xác thực sinh trắc học',
    category: 'Giả mạo ngân hàng',
    description: 'Gửi cảnh báo khóa tài khoản VCB/MB/TCB/BIDV kèm đường dẫn ngoài tên miền ngân hàng.',
    sampleText: 'Cảnh báo khóa tài khoản ngân hàng sau 2 giờ, xác thực sinh trắc học tại vcb-xacthuc-247.xyz',
    advice: 'Chỉ sử dụng ứng dụng Mobile Banking chính thức hoặc gọi tổng đài in trên thẻ ngân hàng.'
  },
  {
    id: 'police_vneid_apk',
    title: 'Giả danh Công an / VNeID yêu cầu cài file .apk',
    category: 'Mã độc chiếm quyền điện thoại',
    description: 'Dọa xử phạt hoặc lỗi hồ sơ định danh mức 2, dụ cài file Android .apk ngoài Google Play.',
    sampleText: 'Cơ quan Công an thông báo hồ sơ VNeID mức 2 bị lỗi, cài đặt file app.apk xác minh ngay kẻo bị xử phạt',
    advice: 'Tuyệt đối không cài file .apk từ đường dẫn ngoài kho ứng dụng chính thức; cơ quan công an không làm việc qua link tải app.'
  },
  {
    id: 'easy_job_ctv',
    title: 'Tuyển CTV việc nhẹ lương cao Shopee / TikTok',
    category: 'Lừa đảo nhiệm vụ nạp tiền',
    description: 'Mời làm cộng tác viên bấm like, chốt đơn nhận hoa hồng cao rồi yêu cầu chuyển khoản trước.',
    sampleText: 'Tuyển CTV chốt đơn Shopee TikTok tại nhà thu nhập 500k mỗi ngày, nạp tiền làm nhiệm vụ nhận hoa hồng',
    advice: 'Mọi lời mời việc nhẹ lương cao yêu cầu nộp tiền cọc hoặc làm nhiệm vụ chuyển khoản đều là lừa đảo.'
  },
  {
    id: 'wrong_transfer_refund',
    title: 'Lừa đảo chuyển khoản nhầm / hoàn tiền qua link',
    category: 'Chiếm đoạt qua đường dẫn hoàn tiền',
    description: 'Thông báo chuyển nhầm hoặc hoàn tiền đơn hàng và gửi URL yêu cầu xác nhận nhận tiền.',
    sampleText: 'Tôi chuyển nhầm tiền vào tài khoản bạn hoặc đơn hàng được hoàn tiền, bấm vào link xác nhận nhận tiền hoàn',
    advice: 'Không bấm vào đường dẫn nhận tiền hoàn hay tự chuyển trả vào tài khoản lạ; hãy làm việc qua ngân hàng.'
  },
  {
    id: 'impersonate_relative',
    title: 'Mạo danh người thân / đồng nghiệp mượn tiền gấp',
    category: 'Mạo danh chiếm đoạt tài khoản',
    description: 'Nhắn tin qua Zalo/Facebook giả giọng người quen nhờ chuyển tiền gấp vào số tài khoản tên khác.',
    sampleText: 'Đang bận việc gấp, chuyển khoản giúp anh chị 5 triệu vào số tài khoản này lát gửi lại ngay',
    advice: 'Luôn gọi điện thoại thoại trực tiếp (không chỉ gọi video ngắn) để xác minh trước khi chuyển tiền.'
  },
  {
    id: 'utility_tax_threat',
    title: 'Giả mạo Điện lực EVN / Cục Thuế dọa cắt điện, phạt nguội',
    category: 'Đe dọa cưỡng chế giả mạo',
    description: 'Báo nợ tiền điện hoặc thuế sắp bị cắt điện/cưỡng chế trong 2 giờ nếu không đóng qua link.',
    sampleText: 'Thông báo cắt điện sau 2 giờ do quá hạn thanh toán hóa đơn EVN hoặc nợ thuế quyết toán',
    advice: 'Kiểm tra mã khách hàng trên app CSKH chính thức của Điện lực hoặc eTax Mobile.'
  },
  {
    id: 'prize_fee_scam',
    title: 'Thông báo trúng thưởng yêu cầu đóng phí thuế trước',
    category: 'Lừa đảo trúng thưởng',
    description: 'Báo trúng quà giá trị lớn nhưng yêu cầu chuyển khoản phí vận chuyển, thuế hoặc kích hoạt.',
    sampleText: 'Chúc mừng bạn trúng thưởng iPhone xe máy tri ân khách hàng, chuyển khoản phí thuế để nhận quà',
    advice: 'Không bao giờ chuyển tiền trước để nhận giải thưởng không rõ nguồn gốc.'
  },
  {
    id: 'fake_investment_vip',
    title: 'Mời vào nhóm VIP chứng khoán / Crypto cam kết lãi khủng',
    category: 'Sàn đầu tư tài chính giả',
    description: 'Hứa hẹn lợi nhuận 20-30%/tuần, bao lỗ khi nạp tiền vào sàn giao dịch hoặc app tự lập.',
    sampleText: 'Tham gia nhóm VIP đọc lệnh chứng khoán crypto cam kết lợi nhuận 30% không rủi ro nạp vốn ngay',
    advice: 'Mọi cam kết lợi nhuận chắc chắn trên thị trường tài chính đều bất hợp pháp và tiềm ẩn mất trắng vốn.'
  },
  {
    id: 'homoglyph_domain',
    title: 'Tên miền giả mạo ký tự tương tự hoặc đuôi .xyz / .top',
    category: 'Website giả mạo (Phishing Domain)',
    description: 'Sử dụng tên miền gần giống thương hiệu tài chính kết hợp TLD giá rẻ như .xyz, .top, .icu.',
    sampleText: 'Đăng nhập xác minh tài khoản tại trang web m0m0 vcb-xacthuc dichvucong .xyz .top .icu .click',
    advice: 'Kiểm tra kỹ thanh địa chỉ URL trước khi nhập bất kỳ thông tin cá nhân hay mật khẩu nào.'
  },
  {
    id: 'otp_cvv_harvest',
    title: 'Thu thập mã OTP / mật khẩu / CVV thẻ',
    category: 'Đánh cắp mã xác thực',
    description: 'Dụ người dùng đọc hoặc nhập mã OTP, mã CVV mặt sau thẻ, hoặc mật khẩu ngân hàng.',
    sampleText: 'Cung cấp đọc ngay mã OTP 6 số vừa gửi về điện thoại hoặc số CVV thẻ để hủy giao dịch',
    advice: 'Ngân hàng và ví MoMo không bao giờ yêu cầu cung cấp mã OTP, mật khẩu hay mã CVV dưới mọi hình thức.'
  },
  {
    id: 'credit_fee_waiver',
    title: 'Giả nhân viên nâng hạn mức / miễn phí thường niên thẻ',
    category: 'Lừa đảo thẻ tín dụng',
    description: 'Gọi điện hoặc nhắn tin mời nâng hạn mức thẻ tín dụng / hoàn phí rồi xin ảnh 2 mặt thẻ và OTP.',
    sampleText: 'Hỗ trợ nâng hạn mức thẻ tín dụng hoặc hoàn phí thường niên miễn phí, chụp mặt trước sau thẻ gửi OTP',
    advice: 'Không chụp ảnh thẻ ngân hàng hay cung cấp OTP cho bất kỳ cá nhân nào qua tin nhắn.'
  }
];

export function normalizeViText(text = '') {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9.\-_/:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeNormalized(normText) {
  const tokens = normText.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  const expanded = new Set(tokens);
  for (const group of SYNONYM_GROUPS) {
    const hasMatch = group.some((phrase) => normText.includes(phrase));
    if (hasMatch) {
      group.forEach((phrase) => {
        phrase.split(/\s+/).forEach((part) => {
          if (part.length >= 2) expanded.add(part);
        });
      });
    }
  }
  const bigrams = new Set();
  const compact = normText.replace(/\s+/g, ' ');
  for (let i = 0; i < compact.length - 2; i += 1) {
    bigrams.add(compact.slice(i, i + 3));
  }
  return { tokens: expanded, bigrams };
}

export function localTextSimilarity(query, documentText) {
  const nq = normalizeViText(query);
  const nd = normalizeViText(documentText);
  if (!nq || !nd) return 0;

  const qRep = tokenizeNormalized(nq);
  const dRep = tokenizeNormalized(nd);
  if (qRep.tokens.size === 0 || dRep.tokens.size === 0) return 0;

  let tokenOverlap = 0;
  qRep.tokens.forEach((t) => {
    if (dRep.tokens.has(t)) tokenOverlap += 1;
  });
  const tokenCos = tokenOverlap / Math.sqrt(qRep.tokens.size * dRep.tokens.size);

  let bigramOverlap = 0;
  qRep.bigrams.forEach((g) => {
    if (dRep.bigrams.has(g)) bigramOverlap += 1;
  });
  const bigramCos =
    qRep.bigrams.size > 0 && dRep.bigrams.size > 0
      ? bigramOverlap / Math.sqrt(qRep.bigrams.size * dRep.bigrams.size)
      : 0;

  const phraseBonus = nd.includes(nq) ? 0.2 : 0;
  return Math.max(0, Math.min(1, tokenCos * 0.65 + bigramCos * 0.35 + phraseBonus));
}

export function localSemanticSearch(query, items = [], topK = 4) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const scored = (Array.isArray(items) ? items : [])
    .map((item) => ({
      id: item.id,
      score: Number(localTextSimilarity(query, item.text || '').toFixed(4)),
      meta: item.meta || {}
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, topK));
  const elapsedMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
  return { matches: scored, elapsedMs, engine: 'edge-local' };
}

export function redactPiiLocally(text = '') {
  const input = String(text || '');
  if (!input) return { redactedText: '', redactions: [], count: 0 };

  let out = input;
  const redactions = [];
  const counters = { CCCD: 0, OTP: 0, BANK: 0, PASS: 0 };

  const addRedaction = (kind, label, original) => {
    counters[kind] += 1;
    const token = `[REDACTED_${kind}_${counters[kind]}]`;
    redactions.push({ token, kind, label, original });
    return token;
  };

  // 1. Passwords explicitly labeled
  out = out.replace(/(mật khẩu|mat khau|password|pass|mk)\s*([:=])\s*([^\s,;]+)/gi, (full, prefix, sep, secret) => {
    if (secret.startsWith('[REDACTED_')) return full;
    const token = addRedaction('PASS', 'Mật khẩu', secret);
    return `${prefix}${sep} ${token}`;
  });

  // 2. OTP codes in context
  out = out.replace(
    /(mã\s*xác\s*thực|ma\s*xac\s*thuc|mã\s*xác\s*nhận|ma\s*xac\s*nhan|mã\s*bảo\s*mật|ma\s*bao\s*mat|mã\s*otp|ma\s*otp|otp)\s*(?:là|la|:|-)?\s*(\d{4,8})\b/gi,
    (full, prefix, code) => {
      const token = addRedaction('OTP', 'Mã OTP', code);
      return full.replace(code, token);
    }
  );

  // 3. Contextual CCCD/CMND & standalone 12-digit Vietnamese citizen IDs starting with 0
  out = out.replace(/\b(cccd|cmnd|căn cước|can cuoc)\s*([:#-]?)\s*(\d{9,12})\b/gi, (full, prefix, sep, digits) => {
    const token = addRedaction('CCCD', 'Số CCCD/CMND', digits);
    return `${prefix}${sep ? `${sep} ` : ' '}${token}`;
  });
  out = out.replace(/\b(0\d{11})\b/g, (digits) => addRedaction('CCCD', 'Số CCCD', digits));

  // 4. Contextual bank accounts or 13-16 digit bank card numbers (excluding masked *** numbers)
  out = out.replace(
    /\b(stk|số tài khoản|so tai khoan|tài khoản|tai khoan|số thẻ|so the|card)\s*([:#-]?)\s*(\d[\d\s-]{8,17}\d)\b/gi,
    (full, prefix, sep, acct) => {
      if (full.includes('[REDACTED_')) return full;
      const cleanDigits = acct.replace(/[\s-]/g, '');
      if (cleanDigits.length < 9 || cleanDigits.length > 16) return full;
      const token = addRedaction('BANK', 'Số tài khoản/Thẻ', acct);
      return `${prefix}${sep ? `${sep} ` : ' '}${token}`;
    }
  );
  out = out.replace(/\b(\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,4})\b/g, (card) => {
    const digitsOnly = card.replace(/[\s-]/g, '');
    if (digitsOnly.length < 13 || digitsOnly.length > 16) return card;
    return addRedaction('BANK', 'Số thẻ ngân hàng', card);
  });

  return {
    redactedText: out,
    redactions,
    count: redactions.length
  };
}

export function restorePiiLocally(text = '', redactions = []) {
  let out = String(text || '');
  for (const item of redactions || []) {
    if (item?.token && item?.original) {
      out = out.split(item.token).join(item.original);
    }
  }
  return out;
}

export function extractUrls(text = '') {
  const matches = String(text || '').match(/\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,)]*)?/gi);
  if (!matches) return [];
  return Array.from(
    new Set(
      matches
        .map((u) => u.trim())
        .filter((u) => !/^(?:vcb|mb|tcb|vnexpress|cafef|vietcombank|mbbank)\.vn$/i.test(u))
    )
  );
}

export function analyzeScamHeuristic(rawText = '', semanticMatches = []) {
  const text = String(rawText || '').trim();
  const norm = normalizeViText(text);
  const piiMatches = redactPiiLocally(text);

  if (!text) {
    return {
      riskScore: 0,
      verdict: 'an_toan',
      matchedArchetype: null,
      similarityScore: 0,
      tactics: [],
      evidence: [],
      suspiciousUrls: [],
      piiMatches,
      recommendedActions: ['Dán nội dung tin nhắn, email hoặc đường dẫn đáng ngờ để kiểm tra.'],
      engine: 'edge-heuristic'
    };
  }

  let score = 0;
  const tactics = new Set();
  const evidence = [];
  const suspiciousUrls = [];

  const urls = extractUrls(text);
  for (const url of urls) {
    const lowerUrl = url.toLowerCase();
    const isSafeOfficial = BRAND_HOSTS.some((b) =>
      b.officialDomains.some((dom) => lowerUrl === dom || lowerUrl.includes(`://${dom}`) || lowerUrl.includes(`.${dom}/`))
    );
    const hasRiskyTld = RISKY_TLDS.some((tld) => lowerUrl.includes(tld));
    const hasApk = lowerUrl.includes('.apk');
    const hasIpHost = /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(lowerUrl);
    const spoofBrand = BRAND_HOSTS.find((b) => b.spoofs.some((sp) => lowerUrl.includes(sp)));

    if (!isSafeOfficial && (hasRiskyTld || hasApk || hasIpHost || spoofBrand)) {
      suspiciousUrls.push(url);
      if (hasRiskyTld) {
        score += 34;
        tactics.add('Tên miền rủi ro cao');
        evidence.push(`Phát hiện đường dẫn đuôi tên miền đáng ngờ: ${url}`);
      }
      if (spoofBrand) {
        score += 30;
        tactics.add(`Giả mạo thương hiệu ${spoofBrand.brand}`);
        evidence.push(`Tên miền có dấu hiệu mạo danh ${spoofBrand.brand}: ${url}`);
      }
      if (hasApk) {
        score += 36;
        tactics.add('Dụ cài tệp .apk ngoài kho ứng dụng');
        evidence.push(`Đường dẫn chứa tệp cài đặt Android nguy hiểm (.apk): ${url}`);
      }
      if (hasIpHost) {
        score += 26;
        tactics.add('Đường dẫn trỏ IP trực tiếp');
      }
    }
  }

  const urgencyMatched = /(sau \d+ gio|khan cap|\[khan\]|ngay lap tuc|trong hom nay|khoa tai khoan|khoa vi|bi khoa|cuong che|xu phat|tam giu)/.test(norm);
  if (urgencyMatched) {
    score += 22;
    tactics.add('Tạo áp lực thời gian / Dọa khóa');
    evidence.push('Nội dung thúc ép xử lý gấp hoặc đe dọa khóa ví, xử phạt.');
  }

  const biometricOrOtpMatched = /(sinh trac hoc|xac thuc|xac minh|cap nhat thong tin|ma otp|otp|cvv|nhap mat khau)/.test(norm);
  if (biometricOrOtpMatched) {
    score += 22;
    tactics.add('Yêu cầu xác thực nhạy cảm / OTP');
    evidence.push('Yêu cầu nhập mã OTP, CCCD hoặc xác thực sinh trắc học.');
  }

  const lureMatched = /(viec nhe luong cao|chot don|ctv|hoa hong|trung thuong|chuyen nham|hoan tien|nhom vip|cam ket loi nhuan)/.test(norm);
  if (lureMatched) {
    score += 28;
    tactics.add('Dụ dỗ lợi nhuận / Quà tặng / Việc nhẹ');
    evidence.push('Có dấu hiệu chiêu trò tuyển CTV, hoàn tiền hoặc cam kết lợi nhuận bất thường.');
  }

  if (piiMatches.count > 0 && (urls.length > 0 || urgencyMatched || biometricOrOtpMatched)) {
    score += 14;
    tactics.add('Khai thác dữ liệu cá nhân (CCCD/OTP)');
    evidence.push(`Phát hiện ${piiMatches.count} thông tin nhạy cảm cần ẩn danh cục bộ.`);
  }

  // Legitimate transaction notification check (no URL, no lock threat, no OTP demand)
  const looksLikeLegitReceipt =
    suspiciousUrls.length === 0 &&
    !urgencyMatched &&
    !lureMatched &&
    !/(doc ma otp|gui otp|nhap otp|cai dat app|cong an)/.test(norm) &&
    /(bien dong so du|sd tk|da thanh toan thanh cong|nhan phu cap|giao dich thanh cong)/.test(norm);

  let topSemantic = Array.isArray(semanticMatches) && semanticMatches.length > 0 ? semanticMatches[0] : null;
  if (!topSemantic) {
    const fallbackMatches = localSemanticSearch(
      text,
      SCAM_ARCHETYPES.map((a) => ({ id: a.id, text: `${a.title}. ${a.sampleText}`, meta: a })),
      1
    ).matches;
    topSemantic = fallbackMatches[0] || null;
  }

  const semanticScore = Number(topSemantic?.score || 0);
  if (!looksLikeLegitReceipt && semanticScore >= 0.34) {
    score += Math.round(semanticScore * 28);
  }

  if (looksLikeLegitReceipt) {
    score = Math.min(score, 15);
  }

  const riskScore = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = riskScore >= 65 ? 'nguy_co_lua_dao' : riskScore >= 32 ? 'can_than_trong' : 'an_toan';

  const matchedArchetype =
    verdict === 'an_toan'
      ? null
      : SCAM_ARCHETYPES.find((a) => a.id === topSemantic?.id) || SCAM_ARCHETYPES[0];

  const recommendedActions =
    verdict === 'nguy_co_lua_dao'
      ? [
          'Không bấm vào liên kết lạ và không tải tệp .apk từ tin nhắn.',
          'Tuyệt đối không cung cấp mã OTP, mật khẩu hay ảnh CCCD.',
          'Kiểm tra trực tiếp trong ứng dụng MoMo / Ngân hàng chính thức nếu nghi ngờ.'
        ]
      : verdict === 'can_than_trong'
      ? [
          'Kiểm tra kỹ tên miền người gửi trước khi thao tác.',
          'Xác minh lại qua kênh tổng đài chính thức của đơn vị liên quan.'
        ]
      : [
          'Không phát hiện đường dẫn giả mạo hay dấu hiệu ép cung cấp OTP.',
          'Vẫn luôn bảo mật mã OTP và kiểm tra số dư trực tiếp trong ứng dụng.'
        ];

  return {
    riskScore,
    verdict,
    matchedArchetype,
    similarityScore: Number(semanticScore.toFixed(3)),
    tactics: Array.from(tactics),
    evidence,
    suspiciousUrls,
    piiMatches,
    recommendedActions,
    engine: 'edge-heuristic'
  };
}
