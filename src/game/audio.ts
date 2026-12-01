import { WeaponId, WeatherType } from './types';

export type MusicMood = 'title' | 'exploration' | 'riding' | 'town' | 'combat' | 'heist' | 'emotional';

export class WesternAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private weatherGain: GainNode | null = null;
  private weatherFilter: BiquadFilterNode | null = null;

  private masterVolume = 0.8;
  private musicVolume = 0.65;
  private sfxVolume = 0.85;
  private muted = false;

  private mood: MusicMood = 'title';
  private stepIndex = 0;
  private nextNoteTime = 0;
  private initialized = false;

  // D minor / Western Dorian progression (frequencies in Hz)
  private readonly chords: Record<string, number[]> = {
    Dm: [146.83, 174.61, 220.0, 293.66, 349.23],
    F: [174.61, 220.0, 261.63, 349.23, 440.0],
    C: [130.81, 164.81, 196.0, 261.63, 329.63],
    Gm: [196.0, 233.08, 293.66, 392.0, 466.16],
    A7: [110.0, 164.81, 220.0, 277.18, 329.63],
    Bb: [116.54, 174.61, 233.08, 293.66, 349.23]
  };

  private readonly progressionMap: Record<MusicMood, string[]> = {
    title: ['Dm', 'Bb', 'Gm', 'A7'],
    exploration: ['Dm', 'C', 'Gm', 'Dm'],
    riding: ['Dm', 'F', 'C', 'A7'],
    town: ['C', 'F', 'C', 'Gm'],
    combat: ['Dm', 'Bb', 'A7', 'Dm'],
    heist: ['Dm', 'Gm', 'Bb', 'A7'],
    emotional: ['Dm', 'F', 'Bb', 'A7']
  };

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();

    this.masterGain.connect(this.ctx.destination);
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);

    this.reverbNode = this.createSpringReverb(1.8);
    if (this.reverbNode) {
      const revReturn = this.ctx.createGain();
      revReturn.gain.value = 0.28;
      this.reverbNode.connect(revReturn);
      revReturn.connect(this.masterGain);
    }

    this.noiseBuffer = this.createNoiseBuffer(2.0);
    this.setupWeatherAmbience();
    this.applyVolumes();
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.initialized = true;
  }

  private createNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createSpringReverb(seconds: number): ConvolverNode | null {
    if (!this.ctx) return null;
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private setupWeatherAmbience(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.weatherFilter = this.ctx.createBiquadFilter();
    this.weatherFilter.type = 'bandpass';
    this.weatherFilter.frequency.value = 420;
    this.weatherFilter.Q.value = 0.7;

    this.weatherGain = this.ctx.createGain();
    this.weatherGain.gain.value = 0.05;

    src.connect(this.weatherFilter);
    this.weatherFilter.connect(this.weatherGain);
    this.weatherGain.connect(this.ambientGain);
    src.start();
  }

  public setVolumes(master: number, music: number, sfx: number, muted: boolean): void {
    this.masterVolume = master;
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const m = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(m, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.55, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.85, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.sfxVolume * 0.5, now, 0.1);
  }

  public setMood(mood: MusicMood): void {
    this.mood = mood;
  }

  public update(weather: WeatherType, windStrength: number, deadEyeActive: boolean): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    // Update weather wind/rain bed
    if (this.weatherGain && this.weatherFilter) {
      const now = this.ctx.currentTime;
      let targetGain = 0.03 + windStrength * 0.04;
      let targetFreq = 360 + windStrength * 260;
      if (weather === 'rain' || weather === 'thunderstorm') {
        targetGain = weather === 'thunderstorm' ? 0.18 : 0.12;
        targetFreq = 1150;
      } else if (weather === 'dust') {
        targetGain = 0.14;
        targetFreq = 520;
      } else if (weather === 'snow') {
        targetGain = 0.07;
        targetFreq = 310;
      }
      if (deadEyeActive) {
        targetFreq *= 0.45;
      }
      this.weatherGain.gain.setTargetAtTime(targetGain, now, 0.35);
      this.weatherFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
    }

    // Dynamic music sequencer
    const tempoBpm =
      this.mood === 'combat' || this.mood === 'heist'
        ? 122
        : this.mood === 'riding'
          ? 104
          : this.mood === 'town'
            ? 88
            : 72;
    const eighthSec = 60 / tempoBpm / 2;

    while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
      this.scheduleMusicStep(this.nextNoteTime, this.stepIndex, deadEyeActive);
      this.nextNoteTime += eighthSec;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  private scheduleMusicStep(time: number, step: number, deadEyeActive: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const prog = this.progressionMap[this.mood];
    const chordName = prog[Math.floor(step / 8) % prog.length];
    const chord = this.chords[chordName];
    const sub = step % 8;

    const pitchScale = deadEyeActive ? 0.85 : 1.0;

    // 1. Double Bass / Cello root on beat 0 and 4
    if (sub === 0 || (this.mood !== 'exploration' && sub === 4)) {
      this.playBassNote(chord[0] * 0.5 * pitchScale, time, 0.85, this.mood === 'combat' ? 0.34 : 0.22);
    }

    // 2. Acoustic Western Guitar Fingerpicking (sparse during exploration so silence breathes)
    const sparseRest = this.mood === 'exploration' && step >= 24;
    if (!sparseRest) {
      const pattern = [0, 2, 3, 1, 4, 2, 3, 1];
      const noteIdx = pattern[sub];
      if (noteIdx < chord.length && (this.mood !== 'exploration' || sub % 2 === 0)) {
        this.playPluckedGuitar(chord[noteIdx] * pitchScale, time, 0.55, 0.16);
      }
    }

    // 3. Western Baritone Twang / Harmonica motif on key beats
    if ((this.mood === 'title' || this.mood === 'riding' || this.mood === 'emotional') && (step === 2 || step === 14 || step === 22)) {
      const leadFreq = chord[Math.min(4, (step % 3) + 2)] * pitchScale;
      this.playWesternTwang(leadFreq, time, 1.35, 0.14);
    }

    // 4. Harmonica / Strings Pad on measure starts
    if (sub === 0 && (step === 0 || step === 16)) {
      this.playHarmonicaPad(chord[2] * pitchScale, time, 2.2, this.mood === 'emotional' ? 0.14 : 0.08);
    }

    // 5. Percussion (trail kick & brush snare) in combat / heist / riding
    if (this.mood === 'combat' || this.mood === 'heist') {
      if (sub === 0 || sub === 3 || sub === 6) {
        this.playDrumHit(time, 62, 0.26);
      }
      if (sub === 2 || sub === 6) {
        this.playBrushSnare(time, 0.11);
      }
    } else if (this.mood === 'riding' && (sub === 0 || sub === 3 || sub === 4)) {
      this.playDrumHit(time, 58, 0.13);
    }
  }

  private playPluckedGuitar(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.002, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  private playWesternTwang(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.96, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.14);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, time);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private playHarmonicaPad(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.value = 900;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private playBassNote(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playDrumHit(time: number, baseFreq: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.8, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, time + 0.14);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playBrushSnare(time: number, vol: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.musicGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.1);
  }

  // --- Gameplay SFX ---

  public playGunshot(weapon: WeaponId, distance = 0, enclosed = false): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.08, 1 / (1 + distance * 0.025));

    if (weapon === 'bow') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      gain.gain.setValueAtTime(0.32 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    if (weapon === 'knife') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(700, now + 0.12);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.15);
      return;
    }

    // Firearm crack + low punch
    const dur = weapon === 'shotgun' ? 0.55 : weapon === 'rifle' ? 0.42 : 0.34;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(weapon === 'shotgun' ? 2800 : 4200, now);
    filter.frequency.exponentialRampToValueAtTime(enclosed ? 520 : 280, now + dur);

    const gain = this.ctx.createGain();
    const vol = (weapon === 'shotgun' ? 0.72 : weapon === 'rifle' ? 0.62 : 0.52) * atten;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    src.start(now);
    src.stop(now + dur + 0.02);

    // Body thump
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(weapon === 'shotgun' ? 115 : 155, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.12);
    thumpGain.gain.setValueAtTime(0.55 * atten, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thump.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.16);
  }

  public playExplosion(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 1.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    if (this.reverbNode) gain.connect(this.reverbNode);
    src.start(now);
    src.stop(now + 1.45);
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900 + i * 260, now + i * 0.16);
      gain.gain.setValueAtTime(0.11, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.045);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.05);
    }
  }

  public playHoofbeat(galloping: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = galloping ? 340 : 260;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(galloping ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.08);
  }

  public playHorseWhinny(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(740, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.65);

    lfo.frequency.value = 16;
    lfoGain.gain.value = 28;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 980;
    filter.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.72);
    lfo.stop(now + 0.72);
  }

  public playDeadEyeCue(entering: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 280 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 75 : 260, now + 0.35);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playTrainWhistle(distance = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.06, 1 / (1 + distance * 0.015));
    const freqs = [311.13, 392.0, 466.16];
    freqs.forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.97, now + 1.1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11 * atten, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + 1.8);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.95);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}
