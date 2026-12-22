const BGM_MUTE_STORAGE_KEY = 'hulahoop_rps_bgm_muted_v1';

type SafariAudioState = AudioContextState | 'interrupted';

function readStoredBgmMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(BGM_MUTE_STORAGE_KEY);
    if (raw === '1') return true;
    if (raw === '0' || raw === null) return false;
    // Sanitize unexpected/corrupted values back to safe default
    window.localStorage.removeItem(BGM_MUTE_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmMuted = false;
  private bgmDucked = false;
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmRunning = false;
  private suspendedByVisibility = false;
  private hasEverUnlocked = false;
  private lifecycleBound = false;

  constructor() {
    this.bgmMuted = readStoredBgmMuted();
    this.bindLifecycleHandlers();
  }

  private isNeedsResume(ctx: AudioContext): boolean {
    const state = ctx.state as SafariAudioState;
    return state === 'suspended' || state === 'interrupted';
  }

  /**
   * Automatically pauses/suspends BGM & Web Audio when tab is hidden or pagehide fires,
   * resumes cleanly when visible again, and recovers iOS Safari 'interrupted'/'suspended'
   * states on the next user pointer/touch gesture.
   */
  private bindLifecycleHandlers(): void {
    if (this.lifecycleBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.lifecycleBound = true;

    const handleBackground = () => {
      this.suspendForBackground();
    };

    const handleForeground = () => {
      if (!document.hidden) {
        this.resumeFromForeground();
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        handleBackground();
      } else {
        handleForeground();
      }
    };

    const handleUserGestureRecovery = () => {
      if (document.hidden) return;
      if (!this.ctx) {
        this.unlock();
        return;
      }
      if (this.isNeedsResume(this.ctx)) {
        this.ctx
          .resume()
          .then(() => {
            this.suspendedByVisibility = false;
            this.syncBgmGain();
            if (!this.bgmMuted && !this.muted) {
              this.startBgmLoop();
            }
          })
          .catch(() => undefined);
      } else if (this.ctx.state === 'running' && !this.bgmRunning && !this.bgmMuted && !this.muted) {
        this.startBgmLoop();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleBackground);
    window.addEventListener('pageshow', handleForeground);
    window.addEventListener('pointerdown', handleUserGestureRecovery, { passive: true, capture: true });
    window.addEventListener('touchstart', handleUserGestureRecovery, { passive: true, capture: true });
    window.addEventListener('keydown', handleUserGestureRecovery, { passive: true, capture: true });
  }

  public suspendForBackground(): void {
    this.stopBgmLoop();
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      this.suspendedByVisibility = true;
      this.ctx.suspend().catch(() => undefined);
    }
  }

  public resumeFromForeground(): void {
    if (!this.ctx) return;
    if (!this.suspendedByVisibility && !this.hasEverUnlocked) return;
    if (this.isNeedsResume(this.ctx)) {
      this.ctx
        .resume()
        .then(() => {
          this.suspendedByVisibility = false;
          this.syncBgmGain();
          if (!this.bgmMuted && !this.muted) {
            this.startBgmLoop();
          }
        })
        .catch(() => {
          // On strict iOS Safari, audio will resume automatically on the very next pointer/touch gesture
        });
    } else if (this.ctx.state === 'running') {
      this.suspendedByVisibility = false;
      this.syncBgmGain();
      if (!this.bgmMuted && !this.muted) {
        this.startBgmLoop();
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx && !this.bgmBus) {
      this.bgmBus = this.ctx.createGain();
      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 1850;
      this.bgmBus.gain.value = this.bgmMuted || this.muted ? 0.0001 : 0.2;
      this.bgmBus.connect(this.bgmFilter);
      this.bgmFilter.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public unlock(): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.hasEverUnlocked = true;

    if (this.isNeedsResume(ctx)) {
      ctx
        .resume()
        .then(() => {
          this.suspendedByVisibility = false;
          this.syncBgmGain();
          if (!this.bgmMuted && !this.muted) {
            this.startBgmLoop();
          }
        })
        .catch(() => undefined);
    } else if (ctx.state === 'running' && !this.bgmMuted && !this.muted) {
      this.startBgmLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncBgmGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  public setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
    this.syncBgmGain();
  }

  public setBgmMuted(bgmMuted: boolean): void {
    this.bgmMuted = bgmMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(BGM_MUTE_STORAGE_KEY, bgmMuted ? '1' : '0');
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }
    this.syncBgmGain();
    if (!bgmMuted && !this.muted) {
      this.unlock();
      this.startBgmLoop();
    }
  }

  private syncBgmGain(): void {
    if (!this.ctx || !this.bgmBus) return;
    const target = this.muted || this.bgmMuted ? 0.0001 : this.bgmDucked ? 0.025 : 0.2;
    this.bgmBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  public stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmRunning = false;
  }

  /**
   * Warm, cheerful, bouncy classroom game-show background loop (C major / G / Am / F)
   * using soft low-passed marimba-like triangle voices and gentle bass so it stays fun,
   * energizing, and never fatiguing for teachers or students.
   */
  public startBgmLoop(): void {
    if (typeof window === 'undefined' || this.bgmRunning) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.bgmRunning = true;

    // 32-step upbeat marimba/glockenspiel melody (C5-G5 range, bouncy syncopated rhythm)
    const melody: (number | null)[] = [
      523.25, null, 659.25, 783.99, 659.25, null, 587.33, 523.25,
      587.33, null, 783.99, 880.0, 783.99, null, 659.25, null,
      698.46, null, 880.0, 783.99, 659.25, null, 523.25, 587.33,
      659.25, 587.33, 523.25, null, 392.0, null, 523.25, null,
    ];
    // Warm bouncy bass root every 2 steps (C3 -> G2 -> F2 -> G2)
    const bass: (number | null)[] = [
      130.81, null, 196.0, null, 130.81, null, 196.0, null,
      196.0, null, 146.83, null, 196.0, null, 146.83, null,
      174.61, null, 130.81, null, 220.0, null, 164.81, null,
      146.83, null, 196.0, null, 130.81, null, 196.0, null,
    ];
    // Soft off-beat chord pulse
    const chords: Record<number, number[]> = {
      0: [261.63, 329.63, 392.0],
      4: [261.63, 329.63, 392.0],
      8: [246.94, 293.66, 392.0],
      12: [246.94, 293.66, 392.0],
      16: [261.63, 349.23, 440.0],
      20: [220.0, 261.63, 329.63],
      24: [293.66, 349.23, 440.0],
      28: [246.94, 293.66, 392.0],
    };

    const stepMs = 215; // ~139 BPM lively game-show bounce

    const scheduleStep = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.ctx || !this.bgmBus || this.ctx.state !== 'running') return;
      if (this.muted || this.bgmMuted) return;

      const idx = this.bgmStep % melody.length;
      this.bgmStep += 1;
      const now = this.ctx.currentTime + 0.02;

      const melFreq = melody[idx];
      if (melFreq) {
        this.playBgmVoice(melFreq, 0.19, 'triangle', 0.22, now);
        // Gentle bell harmonic shimmer
        this.playBgmVoice(melFreq * 2, 0.1, 'sine', 0.045, now);
      }

      const bassFreq = bass[idx];
      if (bassFreq) {
        this.playBgmVoice(bassFreq, 0.24, 'sine', 0.28, now);
      }

      const chordNotes = chords[idx];
      if (chordNotes) {
        for (const cf of chordNotes) {
          this.playBgmVoice(cf, 0.36, 'sine', 0.065, now);
        }
      }
    };

    this.bgmTimer = window.setInterval(scheduleStep, stepMs);
  }

  private playBgmVoice(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(this.bgmBus);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    if (this.muted) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Recover suspended/interrupted iOS Safari contexts cleanly without autoplay warnings
    if (ctx.state !== 'running') {
      if (this.isNeedsResume(ctx)) {
        ctx.resume().catch(() => undefined);
      }
      return;
    }

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Crisp wooden pop when tapping word tiles or UI buttons */
  public playTap(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(540 * jitter, 680 * jitter, 0.065, 'triangle', 0.14);
  }

  /** Bright ascending triad chime on correct answer */
  public playCorrect(): void {
    this.playTone(523.25, 523.25, 0.16, 'triangle', 0.16, 0);
    this.playTone(659.25, 659.25, 0.18, 'triangle', 0.16, 0.09);
    this.playTone(783.99, 783.99, 0.22, 'triangle', 0.17, 0.18);
    this.playTone(1046.5, 1046.5, 0.32, 'sine', 0.15, 0.27);
  }

  /** Playful boing pitch sweep when athlete hops into next hoop */
  public playJump(): void {
    this.playTone(230, 560, 0.24, 'sine', 0.16, 0);
    this.playTone(345, 740, 0.18, 'triangle', 0.08, 0.04);
  }

  /** Gentle descending warning bonk on wrong answer */
  public playWrong(): void {
    this.playTone(270, 210, 0.16, 'sawtooth', 0.1, 0);
    this.playTone(205, 145, 0.24, 'sawtooth', 0.1, 0.14);
  }

  /** Dramatic resonant face-off gong when RPS modal opens */
  public playRpsGong(): void {
    this.playTone(220, 216, 0.75, 'sine', 0.2, 0);
    this.playTone(330, 326, 0.65, 'triangle', 0.12, 0.02);
    this.playTone(660, 650, 0.45, 'sine', 0.08, 0.04);
    this.playTone(440, 880, 0.18, 'triangle', 0.12, 0.18);
  }

  /** Slide-whistle exit + fresh spawn pop on RPS team reset */
  public playEliminate(): void {
    this.playTone(620, 220, 0.28, 'sine', 0.14, 0);
    this.playTone(360, 540, 0.14, 'triangle', 0.14, 0.26);
  }

  /**
   * Joyful full Victory Celebration Music (~4.8s) timed with the 3D trophy lift celebration.
   * Smoothly ducks BGM while playing brassy-warm fanfare melody, harmony & sparkling finale!
   */
  public playVictory(): void {
    if (this.muted) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    // Smoothly duck background music during the celebration fanfare
    if (this.bgmBus && !this.bgmMuted) {
      const now = ctx.currentTime;
      this.bgmBus.gain.setTargetAtTime(0.03, now, 0.06);
      this.bgmBus.gain.setTargetAtTime(0.2, now + 4.9, 0.35);
    }

    const melody: { f: number; t: number; d: number; harm?: number }[] = [
      // Opening trumpet-like celebration fanfare
      { f: 523.25, t: 0.0, d: 0.16, harm: 329.63 },
      { f: 659.25, t: 0.15, d: 0.16, harm: 392.0 },
      { f: 783.99, t: 0.3, d: 0.16, harm: 523.25 },
      { f: 1046.5, t: 0.48, d: 0.46, harm: 659.25 },
      // Cheerful rhythmic bounce phrase
      { f: 783.99, t: 1.0, d: 0.16, harm: 523.25 },
      { f: 880.0, t: 1.18, d: 0.16, harm: 587.33 },
      { f: 987.77, t: 1.36, d: 0.18, harm: 659.25 },
      { f: 1046.5, t: 1.56, d: 0.42, harm: 659.25 },
      // Trophy lift soaring climax
      { f: 880.0, t: 2.08, d: 0.18, harm: 523.25 },
      { f: 987.77, t: 2.28, d: 0.18, harm: 587.33 },
      { f: 1046.5, t: 2.48, d: 0.24, harm: 659.25 },
      { f: 1174.66, t: 2.74, d: 0.24, harm: 783.99 },
      { f: 1318.51, t: 3.0, d: 0.52, harm: 783.99 },
      // Sparkling triumphant final cadence
      { f: 1046.5, t: 3.6, d: 0.18, harm: 659.25 },
      { f: 1174.66, t: 3.8, d: 0.18, harm: 783.99 },
      { f: 1567.98, t: 4.0, d: 0.72, harm: 1046.5 },
    ];

    for (const n of melody) {
      this.playTone(n.f, n.f, n.d, 'triangle', 0.17, n.t);
      if (n.harm) {
        this.playTone(n.harm, n.harm, n.d, 'sine', 0.11, n.t);
      }
      this.playTone(n.f * 0.5, n.f * 0.5, n.d, 'sine', 0.08, n.t);
    }

    // Celebratory high sparkle arpeggio on the trophy lift peak
    const sparkles = [1046.5, 1318.51, 1567.98, 2093.0];
    sparkles.forEach((sf, i) => {
      this.playTone(sf, sf, 0.24, 'sine', 0.08, 3.0 + i * 0.07);
    });
  }
}

export const soundEngine = new SoundEngine();
