import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../lib/soundEngine';

const SoundContext = createContext({
  enabled: true,
  supported: false,
  toggleSound: () => false,
  setEnabled: () => false,
  play: () => false
});

export function SoundProvider({ children }) {
  const [enabled, setEnabledState] = useState(() => soundEngine.getEnabled());
  const supported = soundEngine.isSupported();

  const play = useCallback((name) => soundEngine.play(name), []);

  const setEnabled = useCallback((next) => {
    soundEngine.unlock();
    const updated = soundEngine.setEnabled(next);
    setEnabledState(updated);
    return updated;
  }, []);

  const toggleSound = useCallback(() => {
    soundEngine.unlock();
    const next = !soundEngine.getEnabled();
    soundEngine.setEnabled(next);
    setEnabledState(next);
    if (next) {
      soundEngine.play('toggleOn');
    }
    return next;
  }, []);

  useEffect(() => {
    function handleGestureUnlock() {
      soundEngine.unlock();
    }

    function handleGlobalKeyDown(e) {
      soundEngine.unlock();
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
        soundEngine.play('tap');
      }
    }

    function handleGlobalPointerDown(e) {
      if (e.button === 2) return;
      soundEngine.unlock();
      if (!soundEngine.getEnabled()) return;

      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      const interactiveEl = target.closest(
        '[data-sound], button, [role="button"], [role="tab"], a[href], input[type="checkbox"]'
      );
      if (!interactiveEl) return;
      if (interactiveEl.disabled || interactiveEl.getAttribute('aria-disabled') === 'true') return;

      const soundTag =
        interactiveEl.getAttribute('data-sound') ||
        interactiveEl.closest('[data-sound]')?.getAttribute('data-sound');
      if (soundTag === 'none') return;

      soundEngine.play(soundTag || 'tap');
    }

    window.addEventListener('pointerdown', handleGestureUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', handleGlobalKeyDown, { capture: true, passive: true });
    document.addEventListener('pointerdown', handleGlobalPointerDown, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleGestureUnlock, { capture: true });
      window.removeEventListener('keydown', handleGlobalKeyDown, { capture: true });
      document.removeEventListener('pointerdown', handleGlobalPointerDown);
    };
  }, []);

  const value = useMemo(
    () => ({
      enabled,
      supported,
      toggleSound,
      setEnabled,
      play
    }),
    [enabled, supported, toggleSound, setEnabled, play]
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  return useContext(SoundContext);
}
