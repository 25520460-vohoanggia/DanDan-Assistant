export const VIETNAM_CITIES = [
  { name: 'Ho Chi Minh City', label: 'TP. Hồ Chí Minh', latitude: 10.8231, longitude: 106.6297 },
  { name: 'Hanoi', label: 'Hà Nội', latitude: 21.0285, longitude: 105.8542 },
  { name: 'Da Nang', label: 'Đà Nẵng', latitude: 16.0544, longitude: 108.2022 },
  { name: 'Can Tho', label: 'Cần Thơ', latitude: 10.0452, longitude: 105.7469 },
  { name: 'Hai Phong', label: 'Hải Phòng', latitude: 20.8449, longitude: 106.6881 },
  { name: 'Da Lat', label: 'Đà Lạt', latitude: 11.9404, longitude: 108.4583 },
  { name: 'Nha Trang', label: 'Nha Trang', latitude: 12.2388, longitude: 109.1967 }
];

const WMO_DESCRIPTIONS = {
  0: { text: 'Trời quang đãng', icon: 'sun', outdoorScore: 95 },
  1: { text: 'Ít mây', icon: 'cloud-sun', outdoorScore: 90 },
  2: { text: 'Có mây rải rác', icon: 'cloud-sun', outdoorScore: 82 },
  3: { text: 'Nhiều mây', icon: 'cloud', outdoorScore: 70 },
  45: { text: 'Có sương mù', icon: 'cloud-fog', outdoorScore: 55 },
  48: { text: 'Sương mù dày', icon: 'cloud-fog', outdoorScore: 45 },
  51: { text: 'Mưa phùn nhẹ', icon: 'cloud-drizzle', outdoorScore: 45 },
  53: { text: 'Mưa phùn vừa', icon: 'cloud-drizzle', outdoorScore: 35 },
  55: { text: 'Mưa phùn dày', icon: 'cloud-drizzle', outdoorScore: 30 },
  61: { text: 'Mưa nhỏ', icon: 'cloud-rain', outdoorScore: 35 },
  63: { text: 'Mưa vừa', icon: 'cloud-rain', outdoorScore: 20 },
  65: { text: 'Mưa to', icon: 'cloud-rain', outdoorScore: 10 },
  80: { text: 'Mưa rào nhẹ', icon: 'cloud-rain', outdoorScore: 35 },
  81: { text: 'Mưa rào vừa', icon: 'cloud-rain', outdoorScore: 20 },
  82: { text: 'Mưa rào lớn', icon: 'cloud-lightning', outdoorScore: 5 },
  95: { text: 'Có dông', icon: 'cloud-lightning', outdoorScore: 5 },
  96: { text: 'Dông kèm mưa đá', icon: 'cloud-lightning', outdoorScore: 0 },
  99: { text: 'Dông mạnh', icon: 'cloud-lightning', outdoorScore: 0 }
};

function buildAdvice(tempC, humidity, codeInfo, precipProb) {
  if (codeInfo.outdoorScore <= 35 || precipProb >= 60) {
    return {
      mode: 'indoor',
      headline: 'Nên ưu tiên hoạt động trong nhà',
      detail: 'Khả năng có mưa hoặc thời tiết xấu. Nếu cần ra ngoài hãy mang theo áo mưa/ô và hạn chế đi xe máy đường dài.'
    };
  }
  if (tempC >= 35) {
    return {
      mode: 'caution_heat',
      headline: 'Trời khá nắng nóng, chú ý bù nước',
      detail: 'Hạn chế vận động ngoài trời khung 11h–15h. Ưu tiên làm việc trong phòng mát hoặc di chuyển vào sáng sớm/chiều tối.'
    };
  }
  if (tempC <= 17) {
    return {
      mode: 'cool',
      headline: 'Thời tiết se lạnh, mặc thêm áo ấm',
      detail: 'Phù hợp đi dạo hoặc cà phê nhẹ nhàng, nhớ giữ ấm cổ và mang áo khoác vào buổi tối.'
    };
  }
  return {
    mode: 'outdoor_good',
    headline: 'Thời tiết thuận lợi cho hoạt động ngoài trời',
    detail: `Nhiệt độ ${Math.round(tempC)}°C, độ ẩm ${humidity}% khá dễ chịu. Rất hợp để đi gặp gỡ, tập thể dục hoặc giải quyết việc bên ngoài.`
  };
}

/**
 * Fetches live weather from Open-Meteo (no API key required).
 * Falls back gracefully when offline so Stage 1 stays testable without internet.
 */
export async function getWeatherForLocation({ city, latitude, longitude }) {
  const lat = Number(latitude) || 10.8231;
  const lon = Number(longitude) || 106.6297;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m');
  url.searchParams.set('hourly', 'temperature_2m,precipitation_probability,weather_code');
  url.searchParams.set('forecast_days', '1');
  url.searchParams.set('timezone', 'auto');

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = await res.json();
    const current = data.current || {};
    const code = Number(current.weather_code ?? 1);
    const codeInfo = WMO_DESCRIPTIONS[code] || { text: 'Thời tiết ổn định', icon: 'cloud-sun', outdoorScore: 75 };
    const hourlyTimes = data.hourly?.time || [];
    const hourlyTemp = data.hourly?.temperature_2m || [];
    const hourlyRain = data.hourly?.precipitation_probability || [];
    const hourlyCodes = data.hourly?.weather_code || [];

    const nowHourIdx = Math.max(0, Math.min(hourlyTimes.length - 1, new Date().getHours()));
    const upcomingHours = [];
    for (let i = nowHourIdx; i < Math.min(hourlyTimes.length, nowHourIdx + 24); i += 1) {
      const hCode = Number(hourlyCodes[i] ?? code);
      upcomingHours.push({
        time: hourlyTimes[i],
        tempC: hourlyTemp[i],
        rainProb: hourlyRain[i] ?? 0,
        icon: (WMO_DESCRIPTIONS[hCode] || codeInfo).icon
      });
    }

    const maxRainProb = upcomingHours.reduce((max, item) => Math.max(max, item.rainProb || 0), 0);
    const advice = buildAdvice(
      current.temperature_2m ?? 28,
      current.relative_humidity_2m ?? 70,
      codeInfo,
      maxRainProb
    );

    return {
      source: 'open-meteo',
      live: true,
      city: city || 'Ho Chi Minh City',
      latitude: lat,
      longitude: lon,
      current: {
        tempC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windKmh: current.wind_speed_10m,
        weatherCode: code,
        description: codeInfo.text,
        icon: codeInfo.icon
      },
      upcomingHours,
      advice,
      updatedAt: new Date().toISOString()
    };
  } catch (err) {
    const fallbackCode = WMO_DESCRIPTIONS[2];
    const now = new Date();
    const fallbackHours = [];
    for (let i = 0; i < 24; i += 1) {
      const hDate = new Date(now.getTime() + i * 3600000);
      const hourNum = hDate.getHours();
      // Realistic diurnal temperature variation
      const tempVariation = Math.sin((hourNum - 8) * (Math.PI / 12)) * 3;
      const hTemp = Math.round((28.5 + tempVariation) * 10) / 10;
      const hRain = (hourNum >= 14 && hourNum <= 17) ? 45 : 10;
      fallbackHours.push({
        time: hDate.toISOString(),
        tempC: hTemp,
        rainProb: hRain,
        icon: hRain > 40 ? 'cloud-rain' : (hourNum >= 6 && hourNum <= 18 ? 'sun' : 'moon')
      });
    }
    return {
      source: 'offline-fallback',
      live: false,
      warning: `Không kết nối được Open-Meteo (${err.message}). Đang dùng dữ liệu mẫu.`,
      city: city || 'Ho Chi Minh City',
      latitude: lat,
      longitude: lon,
      current: {
        tempC: 29.5,
        feelsLikeC: 32.0,
        humidity: 72,
        windKmh: 11.2,
        weatherCode: 2,
        description: fallbackCode.text,
        icon: fallbackCode.icon
      },
      upcomingHours: fallbackHours,
      advice: buildAdvice(29.5, 72, fallbackCode, 20),
      updatedAt: new Date().toISOString()
    };
  }
}
