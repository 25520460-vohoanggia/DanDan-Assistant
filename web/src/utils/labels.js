export const WEEKLY_BUDGET_VND = 1_500_000;

export const NOTE_CATEGORY_LABELS = {
  work: 'Công việc',
  deadline: 'Hạn chót',
  personal: 'Cá nhân',
  finance: 'Tài chính',
  meeting: 'Cuộc họp',
  todo: 'Việc cần làm',
  reminder: 'Nhắc việc',
  reference: 'Lưu trữ',
  general: 'Ghi chú'
};

export function getNoteCategoryLabel(category) {
  return NOTE_CATEGORY_LABELS[category] || category || 'Ghi chú';
}

export function cleanDisplayName(rawName) {
  const cleaned = String(rawName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Bạn';
}

export function formatViShortDate(date = new Date()) {
  const formatted = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit'
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatVnd(amount) {
  return `${(Number(amount) || 0).toLocaleString('vi-VN')} ₫`;
}
