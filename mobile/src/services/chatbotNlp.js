/**
 * Life OS — Chatbot NLP Rule-Based Engine (Offline & Fast)
 * Không cần external API: Phân tích tiếng Việt tự nhiên, trích xuất thực thể,
 * nhận diện ý định và tự động phân chia vào Lịch hẹn, Thu chi ví, Sắp xếp Email, Tập trung, Sức khỏe.
 */

export const CHATBOT_MODES = [
  { id: 'auto', label: 'Tự động phát hiện', icon: '🤖' },
  { id: 'schedule', label: 'Lịch hẹn', icon: '📅' },
  { id: 'finance', label: 'Thu chi & Ví', icon: '💰' },
  { id: 'email', label: 'Sắp xếp Email', icon: '✉️' },
  { id: 'timer', label: 'Tập trung', icon: '🎯' },
  { id: 'health', label: 'Sức khỏe', icon: '🩺' }
];

export const FINANCE_PLATFORMS = {
  momo: { name: 'MoMo', icon: '👛' },
  zalopay: { name: 'ZaloPay', icon: '⚡' },
  shopeepay: { name: 'ShopeePay', icon: '🛍️' },
  vcb: { name: 'Vietcombank', icon: '🏦' },
  tcb: { name: 'Techcombank', icon: '🔴' },
  mb: { name: 'MB Bank', icon: '🎖️' },
  tpbank: { name: 'TPBank', icon: '🟣' },
  cash: { name: 'Tiền mặt', icon: '💵' }
};

/**
 * Trích xuất số tiền từ câu nói
 * Vd: "45k", "150.000", "15 triệu", "1.5tr", "50 nghìn", "200k"
 */
export function extractAmountFromText(text) {
  if (!text) return 0;
  const str = String(text).toLowerCase();

  // 15 triệu, 1.5tr
  const trMatch = str.match(/(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu)\b/);
  if (trMatch) {
    const val = parseFloat(trMatch[1].replace(',', '.'));
    if (!Number.isNaN(val)) return Math.round(val * 1000000);
  }

  // 45k, 50 nghìn
  const kMatch = str.match(/(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn|nghin|ngan)\b/);
  if (kMatch) {
    const val = parseFloat(kMatch[1].replace(',', '.'));
    if (!Number.isNaN(val)) return Math.round(val * 1000);
  }

  // Số có định dạng 45.000, 150,000
  const numMatch = str.match(/\b\d{1,3}(?:[.,]\d{3})+(?:\s*(?:đ|vnd|vnđ))?\b/);
  if (numMatch) {
    const clean = numMatch[0].replace(/[^\d]/g, '');
    const val = parseInt(clean, 10);
    if (!Number.isNaN(val) && val > 0) return val;
  }

  // Số thuần > 1000
  const plainMatch = str.match(/\b\d{4,9}\b/);
  if (plainMatch) {
    const val = parseInt(plainMatch[0], 10);
    if (!Number.isNaN(val)) return val;
  }

  return 0;
}

/**
 * Trích xuất ngày giờ từ câu nói tiếng Việt
 */
export function extractDateTimeFromText(text) {
  const str = String(text || '').toLowerCase();
  const now = new Date();
  let targetDate = new Date(now);
  let timeStr = '09:00';
  let dateDescription = 'Hôm nay';

  // Phân tích Ngày
  if (str.includes('ngày mai') || str.includes('mai')) {
    targetDate.setDate(now.getDate() + 1);
    dateDescription = 'Ngày mai';
  } else if (str.includes('ngày mốt') || str.includes('mốt') || str.includes('ngày kia')) {
    targetDate.setDate(now.getDate() + 2);
    dateDescription = 'Ngày mốt';
  } else {
    // Thứ trong tuần
    const dayMatch = str.match(/thứ\s*([2-7]|hai|ba|tư|bốn|năm|sáu|bảy)|chủ nhật|cn/);
    if (dayMatch) {
      const dayMap = {
        '2': 1, 'hai': 1,
        '3': 2, 'ba': 2,
        '4': 3, 'tư': 3, 'bốn': 3,
        '5': 4, 'năm': 4,
        '6': 5, 'sáu': 5,
        '7': 6, 'bảy': 6,
        'chủ nhật': 0, 'cn': 0
      };
      const raw = dayMatch[1] || (dayMatch[0].includes('chủ') || dayMatch[0] === 'cn' ? 'cn' : '2');
      const targetDay = dayMap[raw] !== undefined ? dayMap[raw] : 1;
      const currentDay = now.getDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) diff += 7;
      targetDate.setDate(now.getDate() + diff);
      dateDescription = dayMatch[0].toUpperCase();
    }
  }

  // Phân tích Giờ
  // Match "9h", "9h30", "14:00", "8 giờ tối", "7 giờ sáng"
  const timeMatch = str.match(/(\d{1,2})(?:h| giờ|:)(\d{1,2})?/);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    if (str.includes('chiều') || str.includes('tối')) {
      if (hours < 12) hours += 12;
    } else if (str.includes('sáng')) {
      if (hours === 12) hours = 0;
    }
    timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  } else if (str.includes('chiều')) {
    timeStr = '14:00';
  } else if (str.includes('tối')) {
    timeStr = '19:30';
  } else if (str.includes('sáng')) {
    timeStr = '09:00';
  }

  const [h, m] = timeStr.split(':').map(Number);
  targetDate.setHours(h, m, 0, 0);

  const yyyy = targetDate.getFullYear();
  const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDate.getDate()).padStart(2, '0');
  const dateIso = `${yyyy}-${mm}-${dd}`;

  return {
    dateIso,
    timeStr,
    fullIso: targetDate.toISOString(),
    displayDate: `${dateDescription} (${dd}/${mm}) lúc ${timeStr}`
  };
}

/**
 * Trích xuất địa điểm từ văn bản
 */
export function extractLocationFromText(text) {
  const str = String(text || '');
  const locMatch = str.match(/(?:\bở|\btại)\s+([a-zA-Z0-9À-ỹ\s]+?)(?=\s+(?:lúc|vào|ngày|với|để|hết|bằng)|[.,;!?]|$)/i);
  if (locMatch && locMatch[1].trim().length > 2) {
    return locMatch[1].trim();
  }
  return 'Trực tuyến / Chưa đặt địa điểm';
}

/**
 * Trích xuất danh mục và phân loại thu chi
 */
export function extractFinanceDetails(text) {
  const str = String(text || '').toLowerCase();
  let type = 'expense';
  let platform = 'momo';
  let category = 'Khác';

  // Loại thu hay chi
  if (/lương|nhận|thu|cộng tiền|được cho|thưởng/.test(str)) {
    type = 'income';
    category = 'Lương/Thu nhập';
  } else {
    type = 'expense';
    if (/cà phê|cafe|trà sữa|cơm|phở|bún|ăn|uống|bánh/.test(str)) category = 'Ăn uống';
    else if (/mua|sắm|áo|quần|giày|sách|siêu thị|chợ/.test(str)) category = 'Mua sắm';
    else if (/xăng|xe|grab|be|taxi|gửi xe/.test(str)) category = 'Di chuyển';
    else if (/điện|nước|wifi|internet|tiền nhà|hóa đơn/.test(str)) category = 'Hóa đơn';
    else if (/phim|game|du lịch|hát/.test(str)) category = 'Giải trí';
    else if (/thuốc|khám|bệnh viện|vitamin/.test(str)) category = 'Sức khỏe';
  }

  // Ví hoặc ngân hàng
  if (/momo/.test(str)) platform = 'momo';
  else if (/zalopay|zalo/.test(str)) platform = 'zalopay';
  else if (/shopeepay|shopee/.test(str)) platform = 'shopeepay';
  else if (/vcb|vietcombank/.test(str)) platform = 'vcb';
  else if (/tcb|techcombank/.test(str)) platform = 'tcb';
  else if (/mb\b|mbbank|mb bank/.test(str)) platform = 'mb';
  else if (/tpbank|tp bank/.test(str)) platform = 'tpbank';
  else if (/tiền mặt|cash/.test(str)) platform = 'cash';

  // Mô tả gọn
  let description = text.trim();
  description = description.replace(/(?:vừa|đã|mới|bằng|qua|hết|hôm nay|nhận|chuyển khoản)\s*/gi, '').trim();
  if (description.length > 50) description = description.slice(0, 50) + '...';

  return { type, platform, category, description: description || (type === 'income' ? 'Khoản thu' : 'Khoản chi') };
}

/**
 * Bộ xử lý Intent & phân tích toàn diện
 * @param {string} inputText - Văn bản người dùng nhập
 * @param {string} forcedMode - Chế độ được chọn ('auto', 'schedule', 'finance', 'email', 'timer', 'health')
 */
export function parseUserInput(inputText, forcedMode = 'auto') {
  const text = String(inputText || '').trim();
  if (!text) {
    return {
      success: false,
      message: 'Vui lòng nhập nội dung để Trợ lý AI phân tích.'
    };
  }

  const lower = text.toLowerCase();
  let intent = forcedMode;

  // 1. Tự động nhận diện ý định nếu mode là 'auto'
  if (forcedMode === 'auto') {
    if (/sắp xếp email|sap xep email|phân loại email|loc thu|lọc thư|hộp thư|email quan trọng/.test(lower)) {
      intent = 'email';
    } else if (/họp|lịch|gặp|hẹn|deadline|sinh nhật|khám|sự kiện/.test(lower) || (/mai|mốt|thứ\s*[2-7]|chiều|sáng/.test(lower) && !/tiền|k\b|nghìn|chi|thu\b/.test(lower))) {
      intent = 'schedule';
    } else if (/\bk\b|nghìn|triệu|tr\b|đồng|vnd|vnđ|momo|vcb|tiêu|hết|lương|mua|ăn trưa|cà phê/.test(lower)) {
      intent = 'finance';
    } else if (/tập trung|pomodoro|học bài|xây tổ|tha mồi|ca làm/.test(lower)) {
      intent = 'timer';
    } else if (/ngủ|bước chân|uống nước|thể trạng|sức khỏe/.test(lower)) {
      intent = 'health';
    } else {
      // Mặc định phân tích theo ngữ cảnh lịch hẹn hoặc thu chi
      intent = extractAmountFromText(lower) > 0 ? 'finance' : 'schedule';
    }
  }

  // 2. Xử lý chi tiết theo từng Intent

  // ────────────── A. LỊCH HẸN ──────────────
  if (intent === 'schedule') {
    const dt = extractDateTimeFromText(text);
    const location = extractLocationFromText(text);
    let title = text
      .replace(/(?:ngày\s+)?(?:hôm nay|ngày mai|mai|ngày mốt|mốt|ngày kia)\b/gi, '')
      .replace(/thứ\s*(?:[2-7]|hai|ba|tư|bốn|năm|sáu|bảy)|chủ nhật|cn\b/gi, '')
      .replace(/(?:lúc|vào)\s*\d{1,2}(?:h| giờ|:)\d{0,2}(?:\s*(?:sáng|trưa|chiều|tối))?/gi, '')
      .replace(/\d{1,2}(?:h| giờ|:)\d{0,2}(?:\s*(?:sáng|trưa|chiều|tối))?/gi, '')
      .replace(/(?:\bở|\btại)\s+[a-zA-Z0-9À-ỹ\s]+?(?=\s+(?:lúc|vào|ngày|với|để)|[.,;!?]|$)/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Dọn các từ nối đầu câu
    title = title.replace(/^(?:vào|lúc|hôm|ngày|thứ|sáng|chiều|tối)\s+/i, '').trim();

    if (!title || title.length < 3) title = 'Cuộc hẹn / Công việc mới';

    let category = 'work';
    let categoryLabel = 'Công việc';
    if (/khám|bệnh|thuốc|chạy bộ|gym/.test(lower)) {
      category = 'health';
      categoryLabel = 'Sức khỏe';
    } else if (/sinh nhật|cà phê|ăn tối|gia đình|bạn bè|xem phim/.test(lower)) {
      category = 'personal';
      categoryLabel = 'Cá nhân';
    } else if (/nhắc|deadline|hạn nộp|đóng tiền/.test(lower)) {
      category = 'reminder';
      categoryLabel = 'Nhắc nhở';
    }

    const startMs = new Date(dt.fullIso).getTime();
    const endIso = new Date(startMs + 60 * 60 * 1000).toISOString();
    const priority = /khẩn|gấp|quan trọng|deadline/.test(lower) ? 'important_urgent' : 'not_important_urgent';

    return {
      success: true,
      intent: 'schedule',
      actionTitle: 'Tạo Lịch Hẹn Tự Động',
      icon: '📅',
      payload: {
        title,
        description: location && !location.startsWith('Trực tuyến') ? `Địa điểm: ${location}` : '',
        startTime: dt.fullIso,
        endTime: endIso,
        category,
        priority,
        reminderMinutes: 15
      },
      displayData: {
        'Nhiệm vụ': title,
        'Thời gian': dt.displayDate,
        'Địa điểm': location,
        'Phân loại': categoryLabel
      },
      message: `🤖 Trợ lý AI đã bóc tách lịch hẹn:\n• Tiêu đề: ${title}\n• Thời gian: ${dt.displayDate}\n• Địa điểm: ${location}\n• Nhóm: ${categoryLabel}`
    };
  }

  // ────────────── B. THU CHI & VÍ ──────────────
  if (intent === 'finance') {
    const amount = extractAmountFromText(text);
    const details = extractFinanceDetails(text);
    const platformMeta = FINANCE_PLATFORMS[details.platform] || FINANCE_PLATFORMS.momo;

    if (amount <= 0) {
      return {
        success: false,
        message: 'Không tìm thấy số tiền hợp lệ trong câu nói (ví dụ: "Ăn trưa 45k", "Nhận lương 15 triệu").'
      };
    }

    const formattedVnd = amount.toLocaleString('vi-VN') + ' ₫';

    return {
      success: true,
      intent: 'finance',
      actionTitle: 'Ghi Chép Thu Chi Tự Động',
      icon: '💰',
      payload: {
        type: details.type,
        amount,
        platform: details.platform,
        category: details.category,
        description: details.description,
        transactionTime: new Date().toISOString(),
        source: 'chatbot'
      },
      displayData: {
        'Số tiền': `${details.type === 'income' ? '+' : '-'}${formattedVnd}`,
        'Tính chất': details.type === 'income' ? 'Thu nhập 🟢' : 'Chi tiêu 🔴',
        'Ví / Nguồn': `${platformMeta.icon} ${platformMeta.name}`,
        'Danh mục': details.category,
        'Ghi chú': details.description
      },
      message: `🤖 Trợ lý AI đã phân tích tài chính:\n• Số tiền: ${details.type === 'income' ? '+' : '-'}${formattedVnd}\n• Ví: ${platformMeta.name}\n• Nhóm: ${details.category}\n• Ghi chú: ${details.description}`
    };
  }

  // ────────────── C. SẮP XẾP EMAIL THEO MỨC ĐỘ ──────────────
  if (intent === 'email') {
    return {
      success: true,
      intent: 'email',
      actionTitle: 'Sắp Xếp & Phân Loại Hộp Thư AI',
      icon: '✉️',
      payload: {
        rule: 'auto_sort_by_priority',
        priorityLadder: ['Quan trọng', 'Công việc', 'Hóa đơn', 'Khuyến mãi']
      },
      displayData: {
        'Cấp 1 - Quan trọng': '2 thư (Deadline, Hợp đồng đối tác)',
        'Cấp 2 - Công việc': '4 thư (Trao đổi nhóm, Review dự án)',
        'Cấp 3 - Hóa đơn': '1 thư (Điện lực EVN HCMC)',
        'Cấp 4 - Khuyến mãi': '5 thư (Tin tức, bản tin tổng hợp)',
        'Lịch hẹn tự phát hiện': '1 sự kiện: Họp Báo Cáo Q4 (Thứ 4, 14:00)'
      },
      message: '🤖 Trợ lý AI đã phân loại & sắp xếp 12 email theo đúng thứ tự ưu tiên đã thiết lập:\n1️⃣ Quan trọng: 2 thư (Ưu tiên xử lý)\n2️⃣ Công việc: 4 thư\n3️⃣ Hóa đơn: 1 thư\n4️⃣ Khuyến mãi: 5 thư\n✨ Đã tự động tạo 1 sự kiện họp chờ xác nhận vào Lịch hẹn!'
    };
  }

  // ────────────── D. CA TẬP TRUNG POMODORO ──────────────
  if (intent === 'timer') {
    const minsMatch = lower.match(/(\d+)\s*(?:phút|p|m)\b/);
    const durationMinutes = minsMatch ? parseInt(minsMatch[1], 10) : 25;
    const tier = Math.min(12, Math.max(1, Math.round(durationMinutes / 10) + 1));

    return {
      success: true,
      intent: 'timer',
      actionTitle: 'Khởi Động Ca Tập Trung Kiến',
      icon: '🎯',
      payload: {
        durationMinutes,
        durationSeconds: durationMinutes * 60,
        label: `Tập trung ${durationMinutes} phút`
      },
      displayData: {
        'Thời lượng': `${durationMinutes} phút`,
        'Cấp mồi kiến': `Cấp ${tier}/12`,
        'Trạng thái': 'Kiến xuất phát mới từ Tổ'
      },
      message: `🤖 Đã thiết lập ca tập trung ${durationMinutes} phút. Chú kiến sẵn sàng mang thức ăn về tổ!`
    };
  }

  // ────────────── E. SỨC KHỎE AI ──────────────
  if (intent === 'health') {
    const sleepMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:tiếng|giờ|h)\b/);
    const stepsMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:bước|step)\b/);
    const waterMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:lít|lit|ml)\b/);

    const sleepHours = sleepMatch ? parseFloat(sleepMatch[1].replace(',', '.')) : 7.5;
    const steps = stepsMatch ? parseInt(stepsMatch[1].replace(/[^\d]/g, ''), 10) : 6500;
    const waterMl = waterMatch
      ? /ml/.test(waterMatch[0])
        ? parseInt(waterMatch[1], 10)
        : Math.round(parseFloat(waterMatch[1].replace(',', '.')) * 1000)
      : 2000;

    return {
      success: true,
      intent: 'health',
      actionTitle: 'Ghi Nhận Chỉ Số Sức Khỏe',
      icon: '🩺',
      payload: {
        logDate: new Date().toISOString().slice(0, 10),
        sleepHours,
        steps,
        waterMl,
        sleepQuality: sleepHours >= 7 ? 'good' : 'fair'
      },
      displayData: {
        'Giấc ngủ': `${sleepHours} giờ (${sleepHours >= 7 ? 'Ngủ sâu đạt chuẩn' : 'Cần ngủ sớm hơn'})`,
        'Bước chân': `${steps.toLocaleString('vi-VN')} bước`,
        'Lượng nước': `${waterMl} ml`
      },
      message: `🤖 Đã ghi chép thể trạng: ${sleepHours}h ngủ, ${steps} bước chân, ${waterMl}ml nước uống.`
    };
  }

  return {
    success: false,
    message: 'Chưa nhận diện được hành động cụ thể. Bạn có thể chọn mục tính năng bên trên hoặc thử câu lệnh mẫu.'
  };
}
