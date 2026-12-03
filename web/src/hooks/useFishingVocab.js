import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_FISHING_VOCAB } from '../assets/focus-fishing/fishingVocabDeck';

const STORAGE_PREFIX = 'ff_fishing_vocab_v1';

function getStorageKey(userId) {
  return userId ? `${STORAGE_PREFIX}_${userId}` : STORAGE_PREFIX;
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

  useEffect(() => {
    setVocabList(loadStoredDeck(storageKey));
  }, [storageKey]);

  const persist = useCallback(
    (nextList) => {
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
    ({ word, pos = '', phonetic = '', topic = '', meaning, example = '' }) => {
      const cleanWord = String(word || '').trim();
      const cleanMeaning = String(meaning || '').trim();
      if (!cleanWord || !cleanMeaning) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ từ vựng và nghĩa tiếng Việt.' };
      }
      const entry = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        topic: String(topic || '').trim() || 'Tùy chỉnh',
        word: cleanWord,
        pos: String(pos || '').trim(),
        phonetic: String(phonetic || '').trim(),
        meaning: cleanMeaning,
        example: String(example || '').trim(),
        isCustom: true
      };
      persist([entry, ...vocabList]);
      return { ok: true, entry };
    },
    [persist, vocabList]
  );

  const removeWord = useCallback(
    (id) => {
      const next = vocabList.filter((item) => item.id !== id);
      persist(next);
    },
    [persist, vocabList]
  );

  const resetDefaultDeck = useCallback(() => {
    persist(DEFAULT_FISHING_VOCAB);
  }, [persist]);

  const pickRandomWord = useCallback(
    (excludeId = null) => {
      if (vocabList.length === 0) return null;
      if (vocabList.length === 1) return vocabList[0];
      const pool = excludeId ? vocabList.filter((w) => w.id !== excludeId) : vocabList;
      const source = pool.length > 0 ? pool : vocabList;
      const idx = Math.floor(Math.random() * source.length);
      return source[idx];
    },
    [vocabList]
  );

  return {
    vocabList,
    addWord,
    removeWord,
    resetDefaultDeck,
    pickRandomWord
  };
}
