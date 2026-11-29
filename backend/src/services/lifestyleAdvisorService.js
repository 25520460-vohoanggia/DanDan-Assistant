/**
 * Lifestyle Advisor Service — Thuật toán AI phân tích kết hợp
 * Giấc ngủ + Thời tiết thực tế + Lịch trình bận rộn để đưa ra
 * gợi ý sinh hoạt, đi chơi hay nghỉ ngơi phục hồi (Stage 3).
 */

export function generateLifestyleAdvice({
  sleepHours = 7.0,
  sleepQuality = 'good',
  steps = 0,
  weather = null,
  schedulesToday = []
} = {}) {
  const tempC = weather?.current?.tempC ?? 30;
  const weatherDesc = String(weather?.current?.description || 'Nắng nhẹ').toLowerCase();
  const isRaining = weatherDesc.includes('mưa') || weatherDesc.includes('dông') || weatherDesc.includes('rain');
  const isTooHot = tempC >= 34;
  const isPleasant = tempC >= 22 && tempC <= 31 && !isRaining;
  const isSleepDeprived = sleepHours < 6.0 || sleepQuality === 'poor';
  const isWellRested = sleepHours >= 7.0 && (sleepQuality === 'good' || sleepQuality === 'excellent');
  const busyCount = schedulesToday.filter((s) => !s.isCompleted).length;

  let adviceType = 'balanced';
  let headline = '';
  let detail = '';
  let outdoorRecommendation = false;
  const suggestions = [];
  const cautions = [];

  // 1. Trường hợp thiếu ngủ
  if (isSleepDeprived) {
    adviceType = 'rest_needed';
    headline = 'Cơ thể cần phục hồi: Nên ưu tiên nghỉ ngơi và giảm tải';
    detail = `Đêm qua bạn chỉ ngủ khoảng ${sleepHours} giờ (${sleepQuality === 'poor' ? 'chất lượng chưa sâu' : 'thấp hơn mức tiêu chuẩn 7-8h'}). Trong điều kiện thời tiết ${Math.round(tempC)}°C, cơ thể dễ mệt mỏi và giảm khả năng tập trung nếu vận động cường độ cao.`;
    outdoorRecommendation = false;
    suggestions.push('Chợp mắt trưa ngắn từ 15 - 25 phút để tái tạo năng lượng.');
    suggestions.push('Bổ sung thêm 500ml nước ấm hoặc trà thảo mộc nhẹ.');
    suggestions.push('Hoàn thành các công việc quan trọng vào buổi sáng, tránh thức khuya sau 22:30.');

    if (isTooHot) {
      cautions.push('Nhiệt độ ngoài trời khá oi bức. Hạn chế ra đường vào khung giờ 11:00 - 15:00.');
    }
    if (busyCount >= 4) {
      cautions.push(`Lịch trình hôm nay khá dày (${busyCount} lịch hẹn). Hãy xen kẽ 5 phút hít thở sâu giữa các phiên làm việc.`);
    }
  }
  // 2. Trường hợp ngủ đủ giấc & thời tiết đẹp, mát mẻ
  else if (isWellRested && isPleasant) {
    adviceType = 'outdoor_recommended';
    headline = 'Thời tiết tuyệt vời & Tràn đầy năng lượng: Thích hợp đi dạo, thể thao hoặc gặp gỡ';
    detail = `Bạn đã có giấc ngủ chất lượng (${sleepHours} giờ). Thời tiết hiện tại khoảng ${Math.round(tempC)}°C rất dễ chịu và không có mưa dông. Đây là ngày lý tưởng để ra ngoài hít thở không khí, chạy bộ hoặc sắp xếp cuộc hẹn cà phê cùng bạn bè.`;
    outdoorRecommendation = true;
    suggestions.push('Dành 30 - 45 phút chạy bộ hoặc đi dạo công viên vào buổi chiều mát (17h - 18h).');
    suggestions.push('Tận dụng trạng thái tỉnh táo cao để giải quyết các dự án cần tư duy sáng tạo.');
    suggestions.push('Mục tiêu vận động hôm nay: đạt mốc 8.000 bước chân.');

    if (steps > 0) {
      suggestions.push(`Hiện tại bạn đã đi được ${steps.toLocaleString('vi-VN')} bước chân.`);
    }
  }
  // 3. Trường hợp thời tiết xấu (mưa to / dông gió)
  else if (isRaining) {
    adviceType = 'indoor_focus';
    headline = 'Thời tiết có mưa: Ngày hoàn hảo để tập trung trong nhà & chăm sóc bản thân';
    detail = `Dự báo thời tiết có mưa (${weatherDesc}) với nền nhiệt ${Math.round(tempC)}°C. Nên ưu tiên làm việc tại không gian kín, thưởng thức âm nhạc nhẹ và đọc sách.`;
    outdoorRecommendation = false;
    suggestions.push('Bật chế độ Tập trung (Pomodoro Xây tổ kiến) để xử lý các tài liệu tồn đọng.');
    suggestions.push('Pha một tách trà ấm và giữ ấm cổ chân khi ngồi phòng máy lạnh.');

    cautions.push('Nếu bắt buộc phải ra ngoài, hãy chuẩn bị sẵn áo mưa và cẩn trọng đường trơn trượt.');
  }
  // 4. Trường hợp cân bằng bình thường
  else {
    adviceType = 'balanced';
    headline = 'Nhịp sinh hoạt cân bằng: Giữ vững năng lượng và hoàn thành mục tiêu';
    detail = `Chỉ số giấc ngủ (${sleepHours}h) và thời tiết ${Math.round(tempC)}°C duy trì ở mức ổn định. Bạn có ${busyCount} lịch hẹn cần giải quyết. Phân bổ thời gian hợp lý giữa công việc và giải lao ngắn để duy trì phong độ.`;
    outdoorRecommendation = !isTooHot && !isRaining;
    suggestions.push('Uống đủ 2 lít nước rải đều trong cả ngày.');
    suggestions.push('Sau mỗi 60 phút làm việc, đứng dậy vận động nhẹ 2 phút.');
    if (outdoorRecommendation) {
      suggestions.push('Có thể đi dạo nhẹ nhàng vào buổi tối sau bữa ăn.');
    }
  }

  // Tính điểm chỉ số sinh hoạt Lifestyle Index (1-100)
  let score = 70;
  if (isWellRested) score += 15;
  if (isSleepDeprived) score -= 20;
  if (isPleasant) score += 10;
  if (isTooHot || isRaining) score -= 10;
  if (steps >= 6000) score += 5;
  score = Math.max(20, Math.min(98, score));

  return {
    lifestyleScore: score,
    adviceType,
    headline,
    detail,
    outdoorRecommendation,
    suggestions,
    cautions,
    metricsSummary: {
      sleepHours,
      sleepQuality,
      steps,
      temperatureC: tempC,
      weatherCondition: weatherDesc,
      pendingSchedulesCount: busyCount
    },
    generatedAt: new Date().toISOString()
  };
}
