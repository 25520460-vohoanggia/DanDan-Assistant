import AsyncStorage from '@react-native-async-storage/async-storage';

const RAW_WORDS_100 = [
  ['focus', '/ˈfəʊkəs/', 'n/v', 'sự tập trung, tập trung', 'Stay calm and keep your focus on one task.'],
  ['habit', '/ˈhæbɪt/', 'n', 'thói quen', 'Building a small daily habit leads to big results.'],
  ['progress', '/ˈprəʊɡres/', 'n', 'tiến bộ, tiến trình', 'Slow progress is still meaningful progress.'],
  ['achieve', '/əˈtʃiːv/', 'v', 'đạt được, hoàn thành', 'You can achieve clarity by removing distractions.'],
  ['effort', '/ˈefət/', 'n', 'nỗ lực, cố gắng', 'Steady effort beats sudden bursts of luck.'],
  ['patience', '/ˈpeɪʃns/', 'n', 'sự kiên nhẫn', 'Great work requires patience and quiet persistence.'],
  ['schedule', '/ˈʃedjuːl/', 'n/v', 'lịch trình, sắp xếp lịch', 'Check your schedule before accepting new meetings.'],
  ['priority', '/praɪˈɒrəti/', 'n', 'sự ưu tiên', 'Protect time for your highest priority every morning.'],
  ['deadline', '/ˈdedlaɪn/', 'n', 'hạn chót', 'Finish the draft well ahead of the deadline.'],
  ['remind', '/rɪˈmaɪnd/', 'v', 'nhắc nhở', 'Please remind me to review the report at three.'],
  ['calm', '/kɑːm/', 'adj', 'bình tĩnh, êm dịu', 'Take three deep breaths to feel calm again.'],
  ['clarity', '/ˈklærəti/', 'n', 'sự rõ ràng, sáng suốt', 'Writing notes brings instant clarity to complex ideas.'],
  ['energy', '/ˈenədʒi/', 'n', 'năng lượng', 'Save your morning energy for creative work.'],
  ['balance', '/ˈbæləns/', 'n/v', 'sự cân bằng, cân bằng', 'Healthy routines maintain balance between work and rest.'],
  ['growth', '/ɡrəʊθ/', 'n', 'sự phát triển, trưởng thành', 'Continuous reading fuels personal growth.'],
  ['curious', '/ˈkjʊəriəs/', 'adj', 'tò mò, ham học hỏi', 'Stay curious and ask thoughtful questions.'],
  ['discover', '/dɪˈskʌvə/', 'v', 'khám phá, phát hiện', 'Step outside to discover fresh perspectives.'],
  ['improve', '/ɪmˈpruːv/', 'v', 'cải thiện', 'Practice ten minutes daily to improve your speaking.'],
  ['prepare', '/prɪˈpeə/', 'v', 'chuẩn bị', 'Prepare your desk tonight for a smooth morning.'],
  ['complete', '/kəmˈpliːt/', 'v/adj', 'hoàn tất, trọn vẹn', 'Complete one meaningful block before opening email.'],
  ['purpose', '/ˈpɜːpəs/', 'n', 'mục đích, ý nghĩa', 'Begin every study session with a clear purpose.'],
  ['mindset', '/ˈmaɪndset/', 'n', 'tư duy', 'A patient mindset helps you solve harder problems.'],
  ['gather', '/ˈɡæðə/', 'v', 'thu thập, gom lại', 'Worker ants gather seeds for the winter nest.'],
  ['harvest', '/ˈhɑːvɪst/', 'n/v', 'thu hoạch, gặt hái', 'Consistent study brings a rich harvest of skills.'],
  ['steady', '/ˈstedi/', 'adj', 'vững vàng, đều đặn', 'A steady pace finishes the marathon comfortably.'],
  ['tiny', '/ˈtaɪni/', 'adj', 'nhỏ bé, tí hon', 'Even a tiny step forward matters today.'],
  ['grain', '/ɡreɪn/', 'n', 'hạt ngũ cốc, hạt nhỏ', 'Each small grain adds weight to the pantry.'],
  ['sugar', '/ˈʃʊɡə/', 'n', 'đường ngọt', 'Just a pinch of sugar sweetens the warm tea.'],
  ['salt', '/sɔːlt/', 'n', 'muối', 'Sea salt preserves food cleanly for months.'],
  ['shelter', '/ˈʃeltə/', 'n', 'nơi trú ẩn, mái ấm', 'The underground nest offers safe shelter from rain.'],
  ['teamwork', '/ˈtiːmwɜːk/', 'n', 'làm việc nhóm', 'Ant colonies thrive because of selfless teamwork.'],
  ['diligent', '/ˈdɪlɪdʒənt/', 'adj', 'chăm chỉ, siêng năng', 'Diligent preparation prevents last-minute panic.'],
  ['creative', '/kriˈeɪtɪv/', 'adj', 'sáng tạo', 'A rested brain is far more creative.'],
  ['solution', '/səˈluːʃn/', 'n', 'giải pháp', 'Break the bug down until the solution appears.'],
  ['challenge', '/ˈtʃælɪndʒ/', 'n', 'thử thách', 'Every challenge teaches a useful technique.'],
  ['support', '/səˈpɔːt/', 'v/n', 'hỗ trợ, ủng hộ', 'Thank teammates who support your work quietly.'],
  ['connect', '/kəˈnekt/', 'v', 'kết nối', 'New ideas emerge when two fields connect.'],
  ['sincere', '/sɪnˈsɪə/', 'adj', 'chân thành', 'A sincere compliment brightens someone’s whole day.'],
  ['grateful', '/ˈɡreɪtfl/', 'adj', 'biết ơn', 'Pause a moment and notice something to feel grateful for.'],
  ['gentle', '/ˈdʒentl/', 'adj', 'nhẹ nhàng, dịu dàng', 'Be gentle with yourself while learning hard skills.'],
  ['bright', '/braɪt/', 'adj', 'tươi sáng, thông minh', 'Soft morning light makes the room feel bright.'],
  ['refresh', '/rɪˈfreʃ/', 'v', 'làm mới, thư giãn', 'Drink water to refresh your concentration.'],
  ['memory', '/ˈmeməri/', 'n', 'trí nhớ, kỷ niệm', 'Active recall strengthens long-term memory.'],
  ['practice', '/ˈpræktɪs/', 'n/v', 'luyện tập', 'Short daily practice outperforms rare cramming.'],
  ['fluent', '/ˈfluːənt/', 'adj', 'trôi chảy, lưu loát', 'Listening every morning builds fluent intuition.'],
  ['listen', '/ˈlɪsn/', 'v', 'lắng nghe', 'Listen carefully before jumping to conclusions.'],
  ['express', '/ɪkˈspres/', 'v', 'diễn đạt, bày tỏ', 'Simple sentences express complex truths clearly.'],
  ['message', '/ˈmesɪdʒ/', 'n', 'thông điệp, tin nhắn', 'Keep every message short and respectful.'],
  ['reply', '/rɪˈplaɪ/', 'v/n', 'trả lời, phản hồi', 'Reply promptly once you verify the facts.'],
  ['confirm', '/kənˈfɜːm/', 'v', 'xác nhận', 'Confirm the meeting time so nobody waits.'],
  ['organize', '/ˈɔːɡənaɪz/', 'v', 'sắp xếp, tổ chức', 'Organize files by project instead of date alone.'],
  ['detail', '/ˈdiːteɪl/', 'n', 'chi tiết', 'Small details turn good design into craft.'],
  ['structure', '/ˈstrʌktʃə/', 'n', 'cấu trúc', 'Clear visual structure reduces reading effort.'],
  ['simple', '/ˈsɪmpl/', 'adj', 'đơn giản', 'Simple interfaces welcome people immediately.'],
  ['modern', '/ˈmɒdn/', 'adj', 'hiện đại', 'Modern tools should feel light and effortless.'],
  ['custom', '/ˈkʌstəm/', 'adj', 'tùy chỉnh riêng', 'Pick a custom color that matches your mood.'],
  ['weather', '/ˈweðə/', 'n', 'thời tiết', 'Check the weather forecast before leaving home.'],
  ['breeze', '/briːz/', 'n', 'làn gió nhẹ', 'An evening breeze cools the crowded street.'],
  ['sunshine', '/ˈsʌnʃaɪn/', 'n', 'ánh nắng', 'Ten minutes of sunshine lifts afternoon mood.'],
  ['cloud', '/klaʊd/', 'n', 'đám mây, điện toán đám mây', 'Sync notes to the cloud whenever Wi-Fi returns.'],
  ['offline', '/ˌɒfˈlaɪn/', 'adj/adv', 'ngoại tuyến, không cần mạng', 'This deck stays available offline inside your phone.'],
  ['battery', '/ˈbætəri/', 'n', 'pin thiết bị', 'Turning the screen off saves precious battery life.'],
  ['glance', '/ɡlɑːns/', 'n/v', 'liếc nhìn nhanh', 'Learn one useful word in a single glance.'],
  ['moment', '/ˈməʊmənt/', 'n', 'khoảnh khắc', 'Enjoy this quiet moment away from feeds.'],
  ['future', '/ˈfjuːtʃə/', 'n', 'tương lai', 'Today’s choices quietly shape next year’s future.'],
  ['wisdom', '/ˈwɪzdəm/', 'n', 'sự thông thái, kinh nghiệm', 'Wisdom grows from reflecting on honest mistakes.'],
  ['courage', '/ˈkʌrɪdʒ/', 'n', 'lòng dũng cảm', 'Starting a hard project takes quiet courage.'],
  ['trust', '/trʌst/', 'v/n', 'tin tưởng, niềm tin', 'Reliability earns lasting trust from teammates.'],
  ['honest', '/ˈɒnɪst/', 'adj', 'trung thực, ngay thẳng', 'Give honest estimates instead of wishful guesses.'],
  ['insight', '/ˈɪnsaɪt/', 'n', 'góc nhìn sâu sắc', 'One sharp insight saves hours of trial.'],
  ['method', '/ˈmeθəd/', 'n', 'phương pháp', 'Follow a proven method before inventing shortcuts.'],
  ['measure', '/ˈmeʒə/', 'v/n', 'đo lường, thước đo', 'Measure what matters instead of vanity numbers.'],
  ['explore', '/ɪkˈsplɔː/', 'v', 'khám phá, tìm hiểu', 'Explore two options before picking the first idea.'],
  ['create', '/kriˈeɪt/', 'v', 'tạo ra, sáng tạo', 'Create something small and real every week.'],
  ['design', '/dɪˈzaɪn/', 'n/v', 'thiết kế', 'Good design feels invisible until it delights you.'],
  ['craft', '/krɑːft/', 'n', 'tay nghề tinh xảo', 'Polish every edge as a sign of craft.'],
  ['motion', '/ˈməʊʃn/', 'n', 'chuyển động', 'Subtle motion guides the eye naturally.'],
  ['sparkle', '/ˈspɑːkl/', 'v/n', 'lấp lánh, tỏa sáng', 'Clean typography gives any screen subtle sparkle.'],
  ['meadow', '/ˈmedəʊ/', 'n', 'đồng cỏ', 'Soft green grass covers the sunny meadow.'],
  ['burrow', '/ˈbʌrəʊ/', 'n/v', 'hang nhỏ, đào hang', 'The ant slips smoothly into its cozy burrow.'],
  ['journey', '/ˈdʒɜːni/', 'n', 'hành trình', 'Enjoy every step of your learning journey.'],
  ['arrive', '/əˈraɪv/', 'v', 'đến nơi', 'Arrive five minutes early so you never rush.'],
  ['reward', '/rɪˈwɔːd/', 'n/v', 'phần thưởng, đền đáp', 'Deep focus brings its own peaceful reward.'],
  ['inspire', '/ɪnˈspaɪə/', 'v', 'truyền cảm hứng', 'Kind mentors inspire lasting confidence.'],
  ['reflect', '/rɪˈflekt/', 'v', 'suy ngẫm, phản chiếu', 'Reflect each evening on one thing done well.'],
  ['adapt', '/əˈdæpt/', 'v', 'thích nghi', 'Adapt your plan calmly when surprises happen.'],
  ['decide', '/dɪˈsaɪd/', 'v', 'quyết định', 'Decide quickly on small reversible choices.'],
  ['manage', '/ˈmænɪdʒ/', 'v', 'quản lý, xoay xở', 'Manage attention first, and time follows.'],
  ['record', '/rɪˈkɔːd/', 'v', 'ghi lại, lưu trữ', 'Record helpful phrases whenever you read articles.'],
  ['search', '/sɜːtʃ/', 'v/n', 'tìm kiếm', 'Search your local vocabulary deck in milliseconds.'],
  ['replace', '/rɪˈpleɪs/', 'v', 'thay thế', 'Replace mastered cards with fresh advanced words.'],
  ['extend', '/ɪkˈstend/', 'v', 'mở rộng, bổ sung', 'Extend this list with words from your textbook.'],
  ['protect', '/prəˈtekt/', 'v', 'bảo vệ', 'Protect uninterrupted blocks on your calendar.'],
  ['peaceful', '/ˈpiːsfl/', 'adj', 'yên bình', 'A tidy screen creates a peaceful workspace.'],
  ['wonder', '/ˈwʌndə/', 'n/v', 'điều kỳ diệu, tự hỏi', 'Keep a sense of wonder in ordinary routines.'],
  ['blossom', '/ˈblɒsəm/', 'v/n', 'nở hoa, khởi sắc', 'Small ideas blossom when given daily care.'],
  ['spark', '/spɑːk/', 'n/v', 'tia lửa, khơi gợi', 'One sentence can spark an entire essay.'],
  ['anchor', '/ˈæŋkə/', 'n/v', 'mỏ neo, điểm tựa', 'Morning rituals act as an anchor all day.'],
  ['vivid', '/ˈvɪvɪd/', 'adj', 'sống động', 'Vivid examples make new words unforgettable.'],
  ['thrive', '/θraɪv/', 'v', 'phát triển mạnh mẽ', 'Curiosity helps learners thrive anywhere.']
];

export const DEFAULT_ENGLISH_WORDS = RAW_WORDS_100.map(
  ([word, ipa, pos, meaning, example], index) => ({
    id: `default-${index + 1}`,
    word,
    ipa,
    pos,
    meaning,
    example
  })
);

const WORDS_STORAGE_KEY = 'life_os_english_words_v1';

export async function loadEnglishWords() {
  try {
    const raw = await AsyncStorage.getItem(WORDS_STORAGE_KEY);
    if (!raw) return DEFAULT_ENGLISH_WORDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback
  }
  return DEFAULT_ENGLISH_WORDS;
}

export async function saveEnglishWords(words) {
  const safe = Array.isArray(words) && words.length > 0 ? words : DEFAULT_ENGLISH_WORDS;
  await AsyncStorage.setItem(WORDS_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}

export async function resetEnglishWords() {
  await AsyncStorage.removeItem(WORDS_STORAGE_KEY);
  return DEFAULT_ENGLISH_WORDS;
}

export function parseBulkVocabulary(rawText) {
  return String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const parts = line.includes('|')
        ? line.split('|').map((s) => s.trim())
        : line.split(/\s+[-–:]\s+/).map((s) => s.trim());
      const word = parts[0] || '';
      const meaning = parts[1] || 'Từ tùy chỉnh';
      const ipa = parts[2] || '';
      const example = parts[3] || '';
      return {
        id: `custom-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        word,
        meaning,
        ipa,
        pos: '',
        example
      };
    })
    .filter((entry) => entry.word.length > 0);
}
