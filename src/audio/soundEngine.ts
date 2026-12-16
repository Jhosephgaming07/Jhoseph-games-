import type { SurvivorId } from '../types/game';

interface ThemePattern {
  stepMs: number;
  frenzyStepMs: number;
  leadType: OscillatorType;
  bassType: OscillatorType;
  bass: number[];
  lead: number[];
  arp: number[];
}

// Procedural LMS character themes inspired by Outcome Memories:
// Sonic ("Don't Blink" high-speed rock-synth), Tails ("Friends No More" tense synthwave),
// Knuckles ("Fist of Fire" heavy driving rhythm), Amy (energetic synth-arcade).
const SURVIVOR_THEMES: Record<SurvivorId, ThemePattern> = {
  sonic: {
    stepMs: 140,
    frenzyStepMs: 118,
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    bass: [
      110, 110, 110, 110, 130.81, 130.81, 146.83, 146.83,
      98, 98, 98, 98, 123.47, 123.47, 146.83, 164.81,
    ],
    lead: [
      440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25,
      392, 0, 493.88, 523.25, 587.33, 659.25, 783.99, 659.25,
    ],
    arp: [220, 261.63, 329.63, 440, 196, 246.94, 293.66, 392],
  },
  tails: {
    stepMs: 165,
    frenzyStepMs: 135,
    leadType: 'triangle',
    bassType: 'sawtooth',
    bass: [
      98, 98, 116.54, 116.54, 130.81, 130.81, 116.54, 98,
      87.31, 87.31, 98, 98, 116.54, 116.54, 146.83, 130.81,
    ],
    lead: [
      392, 466.16, 523.25, 0, 587.33, 523.25, 466.16, 392,
      349.23, 392, 466.16, 0, 523.25, 466.16, 392, 349.23,
    ],
    arp: [196, 233.08, 293.66, 392, 174.61, 233.08, 293.66, 349.23],
  },
  knuckles: {
    stepMs: 148,
    frenzyStepMs: 122,
    leadType: 'square',
    bassType: 'sawtooth',
    bass: [
      82.41, 82.41, 0, 82.41, 98, 98, 110, 82.41,
      73.42, 73.42, 0, 73.42, 87.31, 87.31, 98, 110,
    ],
    lead: [
      329.63, 0, 329.63, 392, 440, 0, 392, 329.63,
      293.66, 0, 329.63, 349.23, 392, 440, 493.88, 440,
    ],
    arp: [164.81, 246.94, 329.63, 164.81, 146.83, 220, 293.66, 146.83],
  },
  amy: {
    stepMs: 145,
    frenzyStepMs: 120,
    leadType: 'square',
    bassType: 'triangle',
    bass: [
      130.81, 130.81, 146.83, 146.83, 164.81, 164.81, 196, 164.81,
      110, 110, 123.47, 123.47, 146.83, 146.83, 164.81, 146.83,
    ],
    lead: [
      523.25, 0, 659.25, 587.33, 659.25, 783.99, 659.25, 523.25,
      440, 0, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88,
    ],
    arp: [261.63, 329.63, 392, 523.25, 220, 293.66, 329.63, 440],
  },
  eggman: {
    stepMs: 142,
    frenzyStepMs: 118,
    leadType: 'sawtooth',
    bassType: 'square',
    bass: [
      92.5, 92.5, 110, 92.5, 123.47, 123.47, 138.59, 123.47,
      82.41, 82.41, 98, 82.41, 110, 110, 123.47, 138.59,
    ],
    lead: [
      369.99, 0, 440, 493.88, 554.37, 0, 493.88, 440,
      329.63, 0, 392, 440, 493.88, 554.37, 659.25, 554.37,
    ],
    arp: [185, 220, 277.18, 369.99, 164.81, 220, 246.94, 329.63],
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private frenzyMode = false;
  private currentTheme: SurvivorId = 'sonic';

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + duration
      );
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playDrum(kind: 'kick' | 'snare' | 'hat'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'snare' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind === 'snare' ? 1800 : 6500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kind === 'snare' ? 0.055 : 0.022, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + (kind === 'snare' ? 0.11 : 0.04)
    );
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + (kind === 'snare' ? 0.12 : 0.05));
  }

  public startBgm(isFrenzy = false, theme?: SurvivorId): void {
    if (theme) this.currentTheme = theme;
    this.frenzyMode = isFrenzy;
    if (this.muted) return;
    this.stopBgm();
    this.ensureContext();

    const pat = SURVIVOR_THEMES[this.currentTheme];
    const stepMs = isFrenzy ? pat.frenzyStepMs : pat.stepMs;

    this.bgmInterval = window.setInterval(() => {
      if (this.muted) return;
      const step = this.bgmStep;

      // Driving rock/synth percussion
      if (step % 4 === 0) this.playDrum('kick');
      if (step % 4 === 2) this.playDrum('snare');
      if (this.frenzyMode || step % 2 === 1) this.playDrum('hat');

      // Bassline
      const bassNote = pat.bass[step % pat.bass.length];
      if (bassNote > 0) {
        this.playTone(bassNote, bassNote * 0.99, 0.12, pat.bassType, 0.036);
      }

      // Expressive LMS Lead Melody
      const leadNote = pat.lead[step % pat.lead.length];
      if (leadNote > 0) {
        const boostFreq = this.frenzyMode ? leadNote * 1.0 : leadNote;
        this.playTone(boostFreq, boostFreq, 0.14, pat.leadType, 0.026);
      }

      // Backing arpeggio pulse
      const arpNote = pat.arp[step % pat.arp.length];
      if (arpNote > 0 && (this.frenzyMode || step % 2 === 0)) {
        this.playTone(arpNote, arpNote, 0.08, 'triangle', 0.015);
      }

      this.bgmStep += 1;
    }, stepMs);
  }

  public updateFrenzyBgm(isFrenzy: boolean): void {
    if (this.frenzyMode !== isFrenzy && this.bgmInterval !== null) {
      this.startBgm(isFrenzy, this.currentTheme);
    }
  }

  public stopBgm(): void {
    if (this.bgmInterval !== null) {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }

  public playSpinDash(): void {
    this.playTone(220, 680, 0.22, 'sawtooth', 0.08);
    this.playTone(330, 880, 0.24, 'triangle', 0.06, 0.05);
  }

  public playPeelOut(): void {
    this.playTone(300, 920, 0.28, 'sine', 0.08);
    this.playTone(460, 1180, 0.22, 'triangle', 0.05, 0.06);
  }

  public playShield(): void {
    this.playTone(440, 660, 0.18, 'sine', 0.08);
    this.playTone(660, 880, 0.22, 'triangle', 0.06, 0.07);
  }

  public playParrySuccess(): void {
    this.playTone(523.25, 1046.5, 0.16, 'triangle', 0.11);
    this.playTone(783.99, 1318.5, 0.22, 'sine', 0.09, 0.05);
  }

  public playDodge(): void {
    this.playTone(360, 180, 0.12, 'sine', 0.07);
  }

  public playLaser(): void {
    this.playTone(960, 260, 0.22, 'sawtooth', 0.08);
    this.playTone(1240, 420, 0.18, 'square', 0.04, 0.02);
  }

  public playFlight(): void {
    this.playTone(260, 520, 0.24, 'sine', 0.07);
    this.playTone(390, 620, 0.22, 'triangle', 0.05, 0.06);
  }

  public playHeal(): void {
    this.playTone(523.25, 659.25, 0.14, 'sine', 0.07);
    this.playTone(659.25, 783.99, 0.18, 'sine', 0.07, 0.09);
  }

  public playHeavyPunch(): void {
    this.playTone(190, 65, 0.24, 'sawtooth', 0.11);
    this.playTone(110, 48, 0.26, 'triangle', 0.12, 0.03);
  }

  public playHammer(): void {
    this.playTone(340, 130, 0.18, 'square', 0.07);
    this.playTone(210, 85, 0.2, 'triangle', 0.09, 0.03);
  }

  public playTarot(): void {
    this.playTone(587.33, 880, 0.16, 'sine', 0.07);
    this.playTone(880, 1174.66, 0.2, 'triangle', 0.06, 0.08);
  }

  public playJetpack(): void {
    this.playTone(140, 460, 0.28, 'sawtooth', 0.08);
    this.playTone(210, 620, 0.25, 'triangle', 0.06, 0.04);
  }

  public playTurret(): void {
    this.playTone(740, 320, 0.14, 'square', 0.06);
    this.playTone(520, 220, 0.12, 'sawtooth', 0.05, 0.03);
  }

  public playRingCollect(): void {
    this.playTone(987.77, 1318.51, 0.1, 'sine', 0.07);
    this.playTone(1318.51, 1567.98, 0.14, 'sine', 0.06, 0.06);
  }

  public playSpringBounce(): void {
    this.playTone(240, 740, 0.22, 'triangle', 0.09);
  }

  public playPlayerHit(): void {
    this.playTone(180, 58, 0.26, 'sawtooth', 0.12);
    this.playTone(140, 42, 0.28, 'square', 0.07, 0.04);
  }

  public playExeStun(): void {
    this.playTone(240, 95, 0.22, 'square', 0.09);
    this.playTone(420, 180, 0.2, 'sawtooth', 0.07, 0.04);
  }

  public playExeSlash(): void {
    this.playTone(320, 90, 0.16, 'sawtooth', 0.08);
  }

  public playExeTeleport(): void {
    this.playTone(150, 620, 0.22, 'sawtooth', 0.07);
    this.playTone(90, 44, 0.25, 'triangle', 0.08, 0.08);
  }

  public playEscapeSpawn(): void {
    this.playTone(523.25, 659.25, 0.15, 'triangle', 0.08);
    this.playTone(659.25, 783.99, 0.16, 'triangle', 0.08, 0.12);
    this.playTone(783.99, 1046.5, 0.26, 'sine', 0.09, 0.24);
  }

  public playVictory(): void {
    this.stopBgm();
    this.playTone(523.25, 523.25, 0.14, 'triangle', 0.09);
    this.playTone(659.25, 659.25, 0.14, 'triangle', 0.09, 0.14);
    this.playTone(783.99, 783.99, 0.16, 'triangle', 0.09, 0.28);
    this.playTone(1046.5, 1046.5, 0.42, 'sine', 0.1, 0.44);
  }

  public playDefeat(): void {
    this.stopBgm();
    this.playTone(220, 185, 0.22, 'sawtooth', 0.09);
    this.playTone(185, 146.83, 0.24, 'sawtooth', 0.09, 0.2);
    this.playTone(146.83, 82.41, 0.48, 'sawtooth', 0.11, 0.42);
  }
}

export const soundEngine = new SoundEngine();
