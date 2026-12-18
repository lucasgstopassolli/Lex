export type MusicTheme = 'none' | 'menu' | 'shop' | 'sector' | 'boss';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const MENU_BASS = [38, 34, 31, 33]; // D2, Bb1, G1, A1
const MENU_ARP = [
  [62, 65, 69, 72, 74, 72, 69, 65],
  [58, 62, 65, 69, 72, 69, 65, 62],
  [55, 58, 62, 67, 69, 67, 62, 58],
  [57, 61, 64, 69, 73, 69, 64, 61],
];

const SHOP_BASS = [41, 43, 45, 43]; // F2, G2, A2, G2
const SHOP_LEAD: (number | null)[] = [
  69, null, 72, null, 76, null, 74, 72,
  71, null, 74, null, 79, null, 76, null,
  72, null, 76, null, 81, null, 79, 76,
  74, null, 72, 71, 69, null, null, null,
];

const SECTOR_BASS = [45, 41, 48, 43]; // A2, F2, C3, G2
const SECTOR_ARP = [
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [60, 64, 67, 72],
  [55, 59, 62, 67],
];
const SECTOR_LEAD: (number | null)[] = [
  69, null, null, 72, 76, null, 74, null,
  72, null, 69, null, 65, null, 69, null,
  72, null, null, 76, 79, null, 76, null,
  74, null, 71, null, 67, null, null, null,
];

const BOSS_BASS = [38, 39, 38, 36]; // D2, Eb2, D2, C2 (Phrygian tension)
const BOSS_LEAD: (number | null)[] = [
  62, null, 65, 63, 62, null, 69, null,
  68, 65, 63, 62, 63, null, null, null,
  62, null, 69, 70, 74, null, 70, 69,
  67, 65, 63, 62, 61, null, 64, null,
];

export class OrbitSynth {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private seqTimer = 0;
  private nextNoteTime = 0;
  private step = 0;
  private theme: MusicTheme = 'none';
  private variant = 0;

  public muted = false;
  public musicMuted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtor();
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.setValueAtTime(2100, this.ctx.currentTime);
      this.musicFilter.Q.setValueAtTime(0.8, this.ctx.currentTime);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.setValueAtTime(this.effectiveMusicVolume(), this.ctx.currentTime);

      this.musicFilter.connect(this.musicBus);
      this.musicBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private effectiveMusicVolume(): number {
    return this.muted || this.musicMuted || this.theme === 'none' ? 0.0001 : 0.42;
  }

  public syncVolumes(): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(this.effectiveMusicVolume(), now, 0.06);
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.theme !== 'none' && !this.seqTimer) {
      this.startSequencer();
    }
    this.syncVolumes();
  }

  public setMusicTheme(theme: MusicTheme, variant = 0): void {
    const changed = this.theme !== theme || this.variant !== variant;
    this.theme = theme;
    this.variant = variant;
    if (theme === 'none') {
      this.stopSequencer();
      this.syncVolumes();
      return;
    }
    if (changed) {
      this.step = 0;
    }
    this.syncVolumes();
    if (!this.muted && !this.musicMuted) {
      const ctx = this.ensureContext();
      if (ctx && !this.seqTimer) {
        this.startSequencer();
      }
    }
  }

  public setMusicMuted(flag: boolean): void {
    this.musicMuted = flag;
    this.syncVolumes();
    if (!flag && !this.muted && this.theme !== 'none') {
      this.unlock();
    }
  }

  public setMasterMuted(flag: boolean): void {
    this.muted = flag;
    this.syncVolumes();
    if (!flag && !this.musicMuted && this.theme !== 'none') {
      this.unlock();
    }
  }

  private startSequencer(): void {
    if (this.seqTimer || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.seqTimer = window.setInterval(() => this.scheduleMusic(), 80);
  }

  private stopSequencer(): void {
    if (this.seqTimer && typeof window !== 'undefined') {
      window.clearInterval(this.seqTimer);
      this.seqTimer = 0;
    }
  }

  public destroy(): void {
    this.stopSequencer();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.musicBus = null;
      this.musicFilter = null;
    }
  }

  private stepDuration(): number {
    switch (this.theme) {
      case 'menu':
        return 60 / 92 / 4;
      case 'shop':
        return 60 / 100 / 4;
      case 'boss':
        return 60 / 138 / 4;
      case 'sector':
      default:
        return 60 / 118 / 4;
    }
  }

  private scheduleMusic(): void {
    if (this.muted || this.musicMuted || this.theme === 'none') return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.musicFilter) return;

    const now = ctx.currentTime;
    if (this.nextNoteTime < now - 0.1) {
      this.nextNoteTime = now + 0.03;
    }

    const dur = this.stepDuration();
    while (this.nextNoteTime < now + 0.22) {
      this.playMusicStep(this.step, this.nextNoteTime, dur);
      this.nextNoteTime += dur;
      this.step = (this.step + 1) % 64;
    }
  }

  private musicVoice(
    midi: number,
    time: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    detune = 0,
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    if (detune) osc.detune.setValueAtTime(detune, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private musicKick(time: number, vol = 0.14): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  private playMusicStep(step: number, t: number, stepDur: number): void {
    const bar = Math.floor(step / 16) % 4;
    const sub = step % 16;

    if (this.theme === 'menu') {
      const bassNote = MENU_BASS[bar] ?? 38;
      if (sub === 0 || sub === 10) {
        this.musicVoice(bassNote, t, stepDur * 5.5, 'triangle', 0.15);
      }
      if (sub % 2 === 0) {
        const arpRow = MENU_ARP[bar] ?? MENU_ARP[0]!;
        const note = arpRow[(sub / 2) % arpRow.length]!;
        this.musicVoice(note, t, stepDur * 2.2, 'sine', 0.075);
        if (sub === 4 || sub === 12) {
          this.musicVoice(note + 12, t + stepDur * 0.5, stepDur * 2.4, 'triangle', 0.035, 6);
        }
      }
      return;
    }

    if (this.theme === 'shop') {
      const bassNote = SHOP_BASS[bar] ?? 41;
      if (sub === 0 || sub === 6 || sub === 12) {
        this.musicVoice(bassNote + (sub === 6 ? 7 : 0), t, stepDur * 2.6, 'triangle', 0.13);
      }
      if (sub === 0) this.musicKick(t, 0.08);
      const lead = SHOP_LEAD[step % 32];
      if (lead !== null && lead !== undefined) {
        this.musicVoice(lead, t, stepDur * 2.1, 'triangle', 0.07, 4);
      }
      return;
    }

    if (this.theme === 'sector') {
      const shift = [0, 2, -2, 3, 5, 1, -1][this.variant % 7] ?? 0;
      const bassNote = (SECTOR_BASS[bar] ?? 45) + shift;
      if (sub % 2 === 0) {
        const oct = sub % 4 === 2 ? 12 : 0;
        this.musicVoice(bassNote - 12 + oct, t, stepDur * 1.6, 'sawtooth', 0.085);
      }
      if (sub % 4 === 0) this.musicKick(t, 0.11);
      const arp = SECTOR_ARP[bar] ?? SECTOR_ARP[0]!;
      this.musicVoice(arp[sub % 4]! + shift, t, stepDur * 0.95, 'triangle', 0.055);
      if (step >= 32) {
        const lead = SECTOR_LEAD[step % 32];
        if (lead !== null && lead !== undefined) {
          this.musicVoice(lead + shift, t, stepDur * 2.2, 'square', 0.055, 5);
        }
      }
      return;
    }

    if (this.theme === 'boss') {
      const shift = (this.variant % 4) * 2;
      const bassNote = (BOSS_BASS[bar] ?? 38) + shift;
      const oct = sub % 2 === 1 ? 12 : 0;
      this.musicVoice(bassNote + oct, t, stepDur * 0.85, 'sawtooth', 0.095);
      if (sub % 4 === 0 || sub === 14) this.musicKick(t, 0.15);
      const lead = BOSS_LEAD[step % 32];
      if (lead !== null && lead !== undefined) {
        this.musicVoice(lead + shift, t, stepDur * 1.8, 'square', 0.075, -5);
      }
    }
  }

  /* ----------------------------- Efeitos SFX ----------------------------- */

  public laser(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public explosion(size: 'large' | 'medium' | 'small'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = size === 'large' ? 0.34 : size === 'medium' ? 0.22 : 0.14;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(size === 'large' ? 420 : size === 'medium' ? 720 : 1100, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(size === 'large' ? 0.18 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  public thrustTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(75 + Math.random() * 20, now);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public hyperspace(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public shieldHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.16);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public extraLife(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  /** Tom genérico com glissando opcional. */
  public tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.07,
    slideTo?: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  public enemyShot(): void {
    this.tone(320, 0.09, 'square', 0.04, 140);
  }

  public hurt(): void {
    this.tone(180, 0.25, 'sawtooth', 0.12, 50);
    this.explosion('medium');
  }

  public coin(): void {
    this.tone(988, 0.06, 'square', 0.05);
    this.tone(1319, 0.09, 'square', 0.05, undefined, 0.05);
  }

  public corePickup(): void {
    [587.33, 880, 1174.66, 1760].forEach((f, i) =>
      this.tone(f, 0.16, 'triangle', 0.08, undefined, i * 0.06),
    );
  }

  public achievement(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(f, 0.15, 'triangle', 0.08, undefined, i * 0.065),
    );
  }

  public eventAlert(): void {
    this.tone(740, 0.09, 'sine', 0.07);
    this.tone(1110, 0.14, 'sine', 0.07, undefined, 0.11);
  }

  public powerup(): void {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.08, 'triangle', 0.07, undefined, i * 0.05));
  }

  public buy(): void {
    this.tone(660, 0.07, 'square', 0.06);
    this.tone(880, 0.12, 'square', 0.06, undefined, 0.07);
  }

  public deny(): void {
    this.tone(150, 0.18, 'square', 0.07, 90);
  }

  public nova(): void {
    this.tone(90, 0.6, 'sawtooth', 0.14, 520);
    this.explosion('large');
  }

  public bossRoar(): void {
    this.tone(70, 0.9, 'sawtooth', 0.16, 38);
    this.tone(110, 0.9, 'square', 0.07, 50, 0.05);
  }

  public bossDeath(): void {
    for (let i = 0; i < 6; i++) {
      this.tone(200 - i * 20, 0.35, 'sawtooth', 0.1, 40, i * 0.18);
    }
    this.explosion('large');
  }

  public dialogueTick(): void {
    this.tone(620 + Math.random() * 120, 0.025, 'square', 0.02);
  }

  public waveStart(): void {
    this.tone(330, 0.1, 'triangle', 0.06);
    this.tone(495, 0.14, 'triangle', 0.06, undefined, 0.1);
  }
}
