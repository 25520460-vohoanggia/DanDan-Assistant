import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { DEFAULT_FISHING_VOCAB } from '../assets/focus-fishing/fishingVocabDeck';

const STORAGE_PREFIX = 'ff_fishing_vocab_v1';

function getStorageKey(userId) {
  return userId ? `${STORAGE_PREFIX}_${userId}` : STORAGE_PREFIX;
}

export function speakVocabularyWord(word) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !word) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

function loadStoredDeck(storageKey) {
  if (typeof window === 'undefined') return DEFAULT_FISHING_VOCAB;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_FISHING_VOCAB;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_FISHING_VOCAB;
    return parsed
      .filter((item) => item && typeof item.word === 'string' && typeof item.meaning === 'string')
      .map((item, idx) => ({
        id: String(item.id || `vocab_${idx + 1}`),
        topic: String(item.topic || 'Tùy chỉnh').trim() || 'Tùy chỉnh',
        word: item.word.trim(),
        pos: String(item.pos || '').trim(),
        phonetic: String(item.phonetic || '').trim(),
        meaning: item.meaning.trim(),
        example: String(item.example || '').trim(),
        isCustom: Boolean(item.isCustom)
      }));
  } catch {
    return DEFAULT_FISHING_VOCAB;
  }
}

export function useFishingVocab(userId = null) {
  const storageKey = getStorageKey(userId);
  const [vocabList, setVocabList] = useState(() => loadStoredDeck(storageKey));
  const [resolvingWord, setResolvingWord] = useState(false);
  const vocabListRef = useRef(vocabList);

  useEffect(() => {
    vocabListRef.current = vocabList;
  }, [vocabList]);

  useEffect(() => {
    const loaded = loadStoredDeck(storageKey);
    vocabListRef.current = loaded;
    setVocabList(loaded);
  }, [storageKey]);

  const persist = useCallback(
    (nextList) => {
      vocabListRef.current = nextList;
      setVocabList(nextList);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(nextList));
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    [storageKey]
  );

  const addWord = useCallback(
    async ({ word, pos = '', phonetic = '', topic = '', meaning = '', example = '' }) => {
      const cleanWord = String(word || '').trim();
      if (!cleanWord) {
        return { ok: false, error: 'Vui lòng nhập từ vựng tiếng Anh.' };
      }

      setResolvingWord(true);
      try {
        const res = await api.resolveFishingVocab({
          word: cleanWord,
          pos: String(pos || '').trim(),
          phonetic: String(phonetic || '').trim(),
          topic: String(topic || '').trim(),
          meaning: String(meaning || '').trim(),
          example: String(example || '').trim()
        });

        const finalWord = String(res.word || cleanWord).trim();
        const currentList = vocabListRef.current;
        const existing = currentList.find((item) => item.word.toLowerCase() === finalWord.toLowerCase());
        if (existing) {
          const msg = res.wasMisspelled
            ? `${res.notice} Tuy nhiên "${finalWord}" đã có sẵn trong danh sách.`
            : `Từ "${finalWord}" đã có sẵn trong danh sách.`;
          return {
            ok: true,
            duplicate: true,
            entry: existing,
            wasMisspelled: Boolean(res.wasMisspelled),
            notice: msg
          };
        }

        const entry = {
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          topic: String(res.topic || 'Từ vựng mở rộng').trim(),
          word: finalWord,
          pos: String(res.pos || '').trim(),
          phonetic: String(res.phonetic || '').trim(),
          meaning: String(res.meaning || '').trim(),
          example: String(res.example || '').trim(),
          isCustom: true
        };

        persist([entry, ...currentList]);
        return {
          ok: true,
          duplicate: false,
          entry,
          wasMisspelled: Boolean(res.wasMisspelled),
          notice: res.notice || ''
        };
      } catch (err) {
        return {
          ok: false,
          error: err?.message || 'Không thể kiểm tra và bổ sung từ vựng.'
        };
      } finally {
        setResolvingWord(false);
      }
    },
    [persist]
  );

  const removeWord = useCallback(
    (id) => {
      const next = vocabListRef.current.filter((item) => item.id !== id);
      persist(next);
    },
    [persist]
  );

  const resetDefaultDeck = useCallback(() => {
    persist(DEFAULT_FISHING_VOCAB);
  }, [persist]);

  const pickRandomWord = useCallback((excludeId = null) => {
    const list = vocabListRef.current;
    if (list.length === 0) return null;
    if (list.length === 1) return list[0];
    const pool = excludeId ? list.filter((w) => w.id !== excludeId) : list;
    const source = pool.length > 0 ? pool : list;
    const idx = Math.floor(Math.random() * source.length);
    return source[idx];
  }, []);

  return {
    vocabList,
    resolvingWord,
    addWord,
    removeWord,
    resetDefaultDeck,
    pickRandomWord
  };
}
