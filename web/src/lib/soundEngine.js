/**
 * DanDan Apple-Inspired Procedural Tactile Sound Engine (Web Audio API)
 * Zero external audio assets — pure physical modeling & filtered harmonic synthesis.
 */

const STORAGE_KEY = 'dandan_sound_enabled';

const MICRO_CHANNELS = new Set(['tap', 'nav', 'toggleOn', 'toggleOff', 'orbRipple']);
const COOLDOWN_MS = {
  micro: 45,
  chime: 120
};

function readInitialEnabled() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved !== 'false';
  } catch {
    return true;
  }
}

function writeEnabledPreference(value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, value ? 'true' : 'false');
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function jitterRatio(range = 0.015) {
  return 1 + (Math.random() * 2 - 1) * range;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.masterFilter = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.enabled = readInitialEnabled();
    this.unlocked = false;
    this.lastPlayed = new Map();
  }

  isSupported() {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.AudioContext || window.webkitAudioContext)
    );
  }

  getEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    writeEnabledPreference(this.enabled);
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.36 : 0.0001, now, 0.015);
    }
    return this.enabled;
  }

  ensureGraph() {
    if (!this.isSupported()) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.36 : 0.0001;

      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 6500;
      this.masterFilter.Q.value = 0.7;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      this.masterGain.connect(this.masterFilter);
      this.masterFilter.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 0.14);
    }
    return this.ctx;
  }

  createNoiseBuffer(ctx, durationSec) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  unlock() {
    if (!this.isSupported()) return false;
    this.unlocked = true;
    try {
      const ctx = this.ensureGraph();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  canTrigger(name) {
    if (!this.enabled || !this.unlocked || !this.isSupported()) return false;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = MICRO_CHANNELS.has(name) ? COOLDOWN_MS.micro : COOLDOWN_MS.chime;
    const prev = this.lastPlayed.get(name) || 0;
    return nowMs - prev >= minGap;
  }

  markTriggered(name) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.lastPlayed.set(name, nowMs);
  }

  scheduleTone({
    type = 'sine',
    freqStart,
    freqEnd = freqStart,
    startTime,
    duration,
    gainPeak,
    attack = 0.003,
    lowpassHz = null
  }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let lowpassFilter = null;

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (lowpassHz) {
      lowpassFilter = ctx.createBiquadFilter();
      lowpassFilter.type = 'lowpass';
      lowpassFilter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(lowpassFilter);
      lowpassFilter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
    osc.onended = () => {
      try {
        osc.disconnect();
        if (lowpassFilter) lowpassFilter.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };
  }

  scheduleFilteredNoise({ startTime, duration, freqStart, freqEnd = freqStart, q = 2.4, gainPeak = 0.06 }) {
    if (!this.noiseBuffer || !this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.0025, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(startTime);
    src.stop(startTime + Math.min(duration + 0.015, this.noiseBuffer.duration));
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };
  }

  play(name) {
    if (!this.canTrigger(name)) return false;
    try {
      const ctx = this.ensureGraph();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => this.dispatchVoice(name)).catch(() => {});
        return true;
      }
      return this.dispatchVoice(name);
    } catch {
      return false;
    }
  }

  dispatchVoice(name) {
    if (!this.canTrigger(name) || !this.ctx || this.ctx.state !== 'running') return false;
    this.markTriggered(name);
    const ctx = this.ctx;
    try {
      const now = ctx.currentTime + 0.004;
      switch (name) {
        case 'tap': {
          const j = jitterRatio(0.015);
          this.scheduleFilteredNoise({
            startTime: now,
            duration: 0.014,
            freqStart: 2400 * j,
            q: 2.8,
            gainPeak: 0.055
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 260 * j,
            freqEnd: 140 * j,
            startTime: now,
            duration: 0.02,
            gainPeak: 0.14,
            attack: 0.0015
          });
          break;
        }

        case 'nav': {
          const j = jitterRatio(0.012);
          this.scheduleTone({
            type: 'sine',
            freqStart: 420 * j,
            freqEnd: 540 * j,
            startTime: now,
            duration: 0.046,
            gainPeak: 0.13,
            attack: 0.003
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 840 * j,
            freqEnd: 1080 * j,
            startTime: now,
            duration: 0.036,
            gainPeak: 0.035,
            attack: 0.002
          });
          break;
        }

        case 'toggleOn': {
          const j = jitterRatio(0.014);
          this.scheduleTone({
            type: 'sine',
            freqStart: 520 * j,
            freqEnd: 580 * j,
            startTime: now,
            duration: 0.024,
            gainPeak: 0.11,
            attack: 0.002
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 780 * j,
            freqEnd: 820 * j,
            startTime: now + 0.026,
            duration: 0.032,
            gainPeak: 0.12,
            attack: 0.002
          });
          break;
        }

        case 'toggleOff': {
          const j = jitterRatio(0.014);
          this.scheduleTone({
            type: 'sine',
            freqStart: 620 * j,
            freqEnd: 520 * j,
            startTime: now,
            duration: 0.024,
            gainPeak: 0.095,
            attack: 0.002
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 410 * j,
            freqEnd: 360 * j,
            startTime: now + 0.026,
            duration: 0.032,
            gainPeak: 0.09,
            attack: 0.002
          });
          break;
        }

        case 'orbOpen': {
          const triad = [587.33, 880.0, 1318.51]; // D5, A5, E6
          const sweepFilter = ctx.createBiquadFilter();
          sweepFilter.type = 'lowpass';
          sweepFilter.Q.value = 0.85;
          sweepFilter.frequency.setValueAtTime(950, now);
          sweepFilter.frequency.exponentialRampToValueAtTime(5200, now + 0.24);
          sweepFilter.connect(this.masterGain);

          triad.forEach((freq, idx) => {
            const onset = now + idx * 0.025;
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const g = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(freq, onset);
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(freq, onset);

            const peak = idx === 2 ? 0.085 : 0.12;
            const triGain = ctx.createGain();
            triGain.gain.value = 0.14;

            g.gain.setValueAtTime(0.0001, onset);
            g.gain.linearRampToValueAtTime(peak, onset + 0.038);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

            osc1.connect(g);
            osc2.connect(triGain);
            triGain.connect(g);
            g.connect(sweepFilter);

            osc1.start(onset);
            osc2.start(onset);
            osc1.stop(now + 0.38);
            osc2.stop(now + 0.38);
            osc1.onended = () => {
              try {
                osc1.disconnect();
                osc2.disconnect();
                triGain.disconnect();
                g.disconnect();
                if (idx === triad.length - 1) sweepFilter.disconnect();
              } catch {}
            };
          });
          break;
        }

        case 'orbClose': {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(3200, now);
          filter.frequency.exponentialRampToValueAtTime(520, now + 0.165);
          filter.connect(this.masterGain);

          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.16);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

          osc.connect(gain);
          gain.connect(filter);
          osc.start(now);
          osc.stop(now + 0.19);
          osc.onended = () => {
            try {
              osc.disconnect();
              gain.disconnect();
              filter.disconnect();
            } catch {}
          };
          break;
        }

        case 'orbRipple': {
          const j = jitterRatio(0.015);
          this.scheduleTone({
            type: 'sine',
            freqStart: 680 * j,
            freqEnd: 920 * j,
            startTime: now,
            duration: 0.16,
            gainPeak: 0.13,
            attack: 0.004
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 1360 * j,
            freqEnd: 1840 * j,
            startTime: now + 0.012,
            duration: 0.175,
            gainPeak: 0.048,
            attack: 0.006
          });
          break;
        }

        case 'send': {
          this.scheduleFilteredNoise({
            startTime: now,
            duration: 0.052,
            freqStart: 1700,
            freqEnd: 3400,
            q: 2.0,
            gainPeak: 0.042
          });
          this.scheduleTone({
            type: 'sine',
            freqStart: 440,
            freqEnd: 660,
            startTime: now + 0.006,
            duration: 0.078,
            gainPeak: 0.13,
            attack: 0.004
          });
          break;
        }

        case 'success': {
          // Apple Pay-inspired crystalline E5 -> B5 bell chime
          const notes = [
            { freq: 659.25, onset: 0, dur: 0.21, peak: 0.14 },
            { freq: 987.77, onset: 0.078, dur: 0.26, peak: 0.15 }
          ];
          notes.forEach((n) => {
            this.scheduleTone({
              type: 'sine',
              freqStart: n.freq,
              startTime: now + n.onset,
              duration: n.dur,
              gainPeak: n.peak,
              attack: 0.005
            });
            this.scheduleTone({
              type: 'sine',
              freqStart: n.freq * 3,
              startTime: now + n.onset,
              duration: n.dur * 0.6,
              gainPeak: n.peak * 0.12,
              attack: 0.003,
              lowpassHz: 4800
            });
          });
          break;
        }

        case 'warning': {
          // Calm dignified marimba double-note F4 -> D4
          const notes = [
            { freq: 349.23, onset: 0, dur: 0.11 },
            { freq: 293.66, onset: 0.095, dur: 0.145 }
          ];
          notes.forEach((n) => {
            this.scheduleTone({
              type: 'sine',
              freqStart: n.freq,
              startTime: now + n.onset,
              duration: n.dur,
              gainPeak: 0.15,
              attack: 0.008,
              lowpassHz: 2200
            });
            this.scheduleTone({
              type: 'triangle',
              freqStart: n.freq * 2,
              startTime: now + n.onset,
              duration: n.dur * 0.55,
              gainPeak: 0.03,
              attack: 0.006,
              lowpassHz: 2000
            });
          });
          break;
        }

        case 'delete': {
          this.scheduleTone({
            type: 'sine',
            freqStart: 240,
            freqEnd: 130,
            startTime: now,
            duration: 0.11,
            gainPeak: 0.16,
            attack: 0.003,
            lowpassHz: 1400
          });
          break;
        }

        case 'focusComplete': {
          // Serene Tibetan glass singing-bowl chord: C5 + G5 + D6
          const bowlNotes = [
            { freq: 523.25, onset: 0, peak: 0.11 },
            { freq: 783.99, onset: 0.04, peak: 0.09 },
            { freq: 1174.66, onset: 0.08, peak: 0.065 }
          ];
          bowlNotes.forEach((n) => {
            this.scheduleTone({
              type: 'sine',
              freqStart: n.freq,
              startTime: now + n.onset,
              duration: 0.88 - n.onset,
              gainPeak: n.peak,
              attack: 0.035,
              lowpassHz: 4600
            });
          });
          break;
        }

        default:
          return false;
      }

      return true;
    } catch {
      return false;
    }
  }
}

export const soundEngine = new SoundEngine();

export const SOUND_NAMES = [
  'tap',
  'nav',
  'toggleOn',
  'toggleOff',
  'orbOpen',
  'orbClose',
  'orbRipple',
  'send',
  'success',
  'warning',
  'delete',
  'focusComplete'
];
