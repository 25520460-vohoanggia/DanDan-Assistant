import { GoogleGenAI, Type } from '@google/genai';

const POS_ABBR = {
  noun: 'n',
  verb: 'v',
  adjective: 'adj',
  adverb: 'adv',
  preposition: 'prep',
  conjunction: 'conj',
  pronoun: 'pron',
  interjection: 'interj',
  determiner: 'det'
};

let cachedVocabGemini = null;

function getVocabGeminiClient() {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedVocabGemini || cachedVocabGemini.apiKey !== apiKey) {
    cachedVocabGemini = {
      apiKey,
      client: new GoogleGenAI({ apiKey })
    };
  }
  return cachedVocabGemini.client;
}

function toTitleCaseWord(word) {
  const clean = String(word || '').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function levenshtein(a, b) {
  const s = String(a || '').toLowerCase();
  const t = String(b || '').toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  const curr = new Array(t.length + 1);
  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[t.length];
}

function inferTopicFromText(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/\b(money|bank|finance|financial|tax|revenue|profit|budget|invest|currency|loan|payment|audit|invoice|account|deposit|dividend)\b/.test(lower)) {
    return 'Tài chính & Ngân hàng';
  }
  if (/\b(contract|agreement|legal|law|clause|negotiate|dispute|binding|comply|arbitration|settlement|terminate)\b/.test(lower)) {
    return 'Hợp đồng & Đàm phán';
  }
  if (/\b(hire|recruit|employee|staff|candidate|resume|salary|interview|retire|resign|career|hr|training|personnel)\b/.test(lower)) {
    return 'Nhân sự & Tuyển dụng';
  }
  if (/\b(ship|shipment|delivery|deliver|warehouse|inventory|purchase|vendor|supplier|logistics|freight|order|refund|warranty|cargo)\b/.test(lower)) {
    return 'Mua sắm & Vận chuyển';
  }
  if (/\b(office|meeting|schedule|deadline|colleague|project|report|manager|organize|task|work|procedure|equipment)\b/.test(lower)) {
    return 'Văn phòng & Công việc';
  }
  return 'Từ vựng mở rộng';
}

function formatPosList(meanings = []) {
  const parts = [];
  const seen = new Set();
  for (const m of meanings) {
    const raw = String(m?.partOfSpeech || '').trim().toLowerCase();
    const mapped = POS_ABBR[raw] || raw;
    if (mapped && !seen.has(mapped)) {
      seen.add(mapped);
      parts.push(mapped);
    }
  }
  return parts.slice(0, 2).join(', ') || 'n';
}

function extractDictionaryDetails(entry, fallbackWord) {
  if (!entry || typeof entry !== 'object') return null;
  const canonical = toTitleCaseWord(entry.word || fallbackWord);

  let phonetic = String(entry.phonetic || '').trim();
  if (!phonetic && Array.isArray(entry.phonetics)) {
    const withText = entry.phonetics.find((p) => p && typeof p.text === 'string' && p.text.trim());
    if (withText) phonetic = withText.text.trim();
  }

  const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
  const pos = formatPosList(meanings);

  let firstDefinition = '';
  let firstExample = '';
  for (const m of meanings) {
    const defs = Array.isArray(m?.definitions) ? m.definitions : [];
    for (const d of defs) {
      if (!firstDefinition && d?.definition) {
        firstDefinition = String(d.definition).trim();
      }
      if (!firstExample && d?.example) {
        firstExample = String(d.example).trim();
        break;
      }
    }
    if (firstExample) break;
  }

  return {
    word: canonical,
    pos,
    phonetic,
    definition: firstDefinition,
    example: firstExample
  };
}

async function fetchJsonWithTimeout(fetchImpl, url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function lookupDictionaryEntry(fetchImpl, word) {
  const clean = String(word || '').trim().toLowerCase();
  if (!clean) return null;
  const res = await fetchJsonWithTimeout(
    fetchImpl,
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
    return null;
  }
  return extractDictionaryDetails(res.data[0], clean);
}

async function suggestEnglishSpelling(fetchImpl, rawWord) {
  const clean = String(rawWord || '').trim().toLowerCase();
  if (!clean) return null;

  const res = await fetchJsonWithTimeout(
    fetchImpl,
    `https://api.datamuse.com/words?sp=${encodeURIComponent(clean)}&max=6`
  );
  if (!res.ok || !Array.isArray(res.data)) return null;

  const maxAllowedDistance = Math.max(2, Math.floor(clean.length / 2));
  const candidates = res.data
    .map((item) => String(item?.word || '').trim())
    .filter((w) => w && /^[a-zA-Z][a-zA-Z -]*$/.test(w))
    .map((w) => ({ word: w, dist: levenshtein(clean, w) }))
    .filter((c) => c.dist <= maxAllowedDistance)
    .sort((a, b) => a.dist - b.dist);

  for (const candidate of candidates.slice(0, 3)) {
    const entry = await lookupDictionaryEntry(fetchImpl, candidate.word);
    if (entry) {
      return entry;
    }
  }
  return null;
}

async function translateToVietnamese(fetchImpl, text) {
  const clean = String(text || '').trim();
  if (!clean) return '';

  const gtx = await fetchJsonWithTimeout(
    fetchImpl,
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(clean)}`
  );
  if (gtx.ok && Array.isArray(gtx.data) && Array.isArray(gtx.data[0])) {
    const joined = gtx.data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('').trim();
    if (joined) {
      return joined.charAt(0).toUpperCase() + joined.slice(1);
    }
  }

  const mm = await fetchJsonWithTimeout(
    fetchImpl,
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|vi`
  );
  const mmText = String(mm.data?.responseData?.translatedText || '').trim();
  if (mmText && mmText.toLowerCase() !== clean.toLowerCase()) {
    return mmText.charAt(0).toUpperCase() + mmText.slice(1);
  }
  return '';
}

async function resolveWithGemini(rawWord, overrides = {}) {
  const client = getVocabGeminiClient();
  if (!client) return null;

  const model = String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
  const prompt = [
    'You are an English-Vietnamese vocabulary assistant.',
    `User entered English input: "${rawWord}".`,
    '1. Check if it is a valid English word or phrase (or a recognizable typo/misspelling of a real English word).',
    '2. If it is gibberish/unrecognizable (not a real English word and no obvious typo), set isValid=false.',
    '3. If it has a spelling mistake, set isValid=true, wasMisspelled=true, and put the corrected English word in correctedWord (Title Case).',
    '4. If it is spelled correctly, set isValid=true, wasMisspelled=false, and put the properly capitalized English word in correctedWord.',
    '5. Fill in: pos (abbreviated like n, v, adj, adv, v, n), phonetic (IPA like /ˈkɒliːɡ/), topic (concise Vietnamese topic), meaning (clear concise Vietnamese meaning), example (1 natural English example sentence using correctedWord).',
    overrides.meaning ? `User provided meaning hint: "${overrides.meaning}".` : ''
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await Promise.race([
      client.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.15,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isValid: { type: Type.BOOLEAN },
              wasMisspelled: { type: Type.BOOLEAN },
              correctedWord: { type: Type.STRING },
              pos: { type: Type.STRING },
              phonetic: { type: Type.STRING },
              topic: { type: Type.STRING },
              meaning: { type: Type.STRING },
              example: { type: Type.STRING }
            },
            required: ['isValid', 'wasMisspelled', 'correctedWord', 'pos', 'phonetic', 'topic', 'meaning', 'example']
          }
        }
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timeout')), 7000))
    ]);

    const parsed = JSON.parse(response.text || '{}');
    if (typeof parsed.isValid !== 'boolean') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveVocabularyWord(input = {}, { fetchImpl = globalThis.fetch } = {}) {
  const rawWord = String(input.word || '').trim();
  if (!rawWord) {
    const err = new Error('Vui lòng nhập từ vựng tiếng Anh.');
    err.status = 400;
    throw err;
  }

  if (rawWord.length > 60 || !/^[a-zA-Z][a-zA-Z\s'-]*$/.test(rawWord)) {
    const err = new Error(`Từ "${rawWord}" không hợp lệ. Vui lòng chỉ nhập từ tiếng Anh (chữ cái A-Z).`);
    err.status = 400;
    throw err;
  }

  const overrides = {
    pos: String(input.pos || '').trim(),
    phonetic: String(input.phonetic || '').trim(),
    topic: String(input.topic || '').trim(),
    meaning: String(input.meaning || '').trim(),
    example: String(input.example || '').trim()
  };

  // 1. Try Gemini AI if configured
  const geminiResult = await resolveWithGemini(rawWord, overrides);
  if (geminiResult) {
    if (!geminiResult.isValid || !geminiResult.correctedWord) {
      const err = new Error(`Từ "${rawWord}" không phải từ tiếng Anh hợp lệ hoặc không thể nhận diện.`);
      err.status = 400;
      throw err;
    }
    const finalWord = toTitleCaseWord(geminiResult.correctedWord);
    const wasMisspelled =
      Boolean(geminiResult.wasMisspelled) && finalWord.toLowerCase() !== rawWord.toLowerCase();
    return {
      word: finalWord,
      originalWord: rawWord,
      wasMisspelled,
      notice: wasMisspelled
        ? `Từ "${rawWord}" sai chính tả — API đã tự động sửa thành "${finalWord}".`
        : '',
      pos: overrides.pos || String(geminiResult.pos || 'n').trim(),
      phonetic: overrides.phonetic || String(geminiResult.phonetic || '').trim(),
      topic:
        overrides.topic && overrides.topic !== 'Tùy chỉnh'
          ? overrides.topic
          : String(geminiResult.topic || 'Từ vựng mở rộng').trim(),
      meaning: overrides.meaning || String(geminiResult.meaning || '').trim(),
      example: overrides.example || String(geminiResult.example || '').trim(),
      source: 'gemini'
    };
  }

  // 2. Public English dictionary + spellcheck + translation pipeline (no API key needed)
  let wasMisspelled = false;
  let dictEntry = await lookupDictionaryEntry(fetchImpl, rawWord);

  if (!dictEntry) {
    const suggested = await suggestEnglishSpelling(fetchImpl, rawWord);
    if (!suggested) {
      const err = new Error(
        `Từ "${rawWord}" sai chính tả hoặc không có trong từ điển tiếng Anh. Vui lòng kiểm tra lại.`
      );
      err.status = 400;
      throw err;
    }
    dictEntry = suggested;
    wasMisspelled = dictEntry.word.toLowerCase() !== rawWord.toLowerCase();
  }

  const finalWord = dictEntry.word;
  const meaning = overrides.meaning || (await translateToVietnamese(fetchImpl, finalWord)) || dictEntry.definition;

  if (!meaning) {
    const err = new Error(`Không thể bổ sung nghĩa cho từ "${finalWord}". Vui lòng thử lại.`);
    err.status = 502;
    throw err;
  }

  const example =
    overrides.example ||
    dictEntry.example ||
    (dictEntry.definition
      ? `${finalWord}: ${dictEntry.definition.charAt(0).toLowerCase()}${dictEntry.definition.slice(1)}`
      : `We learned how to use "${finalWord}" in a sentence.`);

  const topic =
    overrides.topic && overrides.topic !== 'Tùy chỉnh'
      ? overrides.topic
      : inferTopicFromText(`${finalWord} ${dictEntry.definition}`);

  return {
    word: finalWord,
    originalWord: rawWord,
    wasMisspelled,
    notice: wasMisspelled
      ? `Từ "${rawWord}" sai chính tả — API đã tự động sửa thành "${finalWord}".`
      : '',
    pos: overrides.pos || dictEntry.pos || 'n',
    phonetic: overrides.phonetic || dictEntry.phonetic || '',
    topic,
    meaning,
    example,
    source: 'dictionary_api'
  };
}
