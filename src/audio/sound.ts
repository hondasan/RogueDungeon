import type { SfxEvent } from '../game/types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public play(type: SfxEvent['type']): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    switch (type) {
      case 'slash':
        this.tone(480, 180, 0.09, 'triangle', 0.11, now);
        break;
      case 'axe':
        this.tone(240, 85, 0.15, 'sawtooth', 0.13, now);
        break;
      case 'claw':
        this.tone(720, 340, 0.06, 'triangle', 0.1, now);
        break;
      case 'thunder':
        this.tone(980, 220, 0.14, 'sawtooth', 0.1, now);
        break;
      case 'bomb':
        this.tone(160, 48, 0.22, 'sawtooth', 0.15, now);
        break;
      case 'coin':
        this.tone(987, 1318, 0.09, 'sine', 0.1, now);
        break;
      case 'magic':
        this.tone(520, 880, 0.14, 'sine', 0.11, now);
        break;
      case 'holy':
        this.tone(660, 990, 0.18, 'sine', 0.1, now);
        this.tone(880, 1320, 0.2, 'sine', 0.08, now + 0.06);
        break;
      case 'bow':
        this.tone(620, 260, 0.08, 'sine', 0.09, now);
        break;
      case 'hit':
        this.tone(190, 95, 0.06, 'square', 0.07, now);
        break;
      case 'crit':
        this.tone(520, 1040, 0.11, 'square', 0.12, now);
        this.tone(1040, 1380, 0.12, 'triangle', 0.11, now + 0.06);
        break;
      case 'hurt':
        this.tone(180, 75, 0.16, 'sawtooth', 0.14, now);
        break;
      case 'chest':
        this.tone(523, 523, 0.08, 'triangle', 0.12, now);
        this.tone(659, 659, 0.08, 'triangle', 0.12, now + 0.07);
        this.tone(784, 784, 0.14, 'triangle', 0.13, now + 0.14);
        break;
      case 'potion':
        this.tone(440, 660, 0.12, 'sine', 0.12, now);
        this.tone(660, 880, 0.14, 'sine', 0.12, now + 0.08);
        break;
      case 'levelup':
        [523, 659, 784, 1046].forEach((freq, idx) => {
          this.tone(freq, freq, 0.13, 'triangle', 0.14, now + idx * 0.08);
        });
        break;
      case 'stairs':
        [440, 392, 330].forEach((freq, idx) => {
          this.tone(freq, freq * 0.9, 0.12, 'sine', 0.12, now + idx * 0.09);
        });
        break;
      case 'revive':
        [523, 659, 784, 988, 1046].forEach((freq, idx) => {
          this.tone(freq, freq, 0.1, 'sine', 0.12, now + idx * 0.06);
        });
        break;
      case 'gameover':
        [392, 349, 311, 261].forEach((freq, idx) => {
          this.tone(freq, freq * 0.96, 0.24, 'sawtooth', 0.11, now + idx * 0.18);
        });
        break;
    }
  }

  public playGachaFanfare(rarity: 'wood' | 'silver' | 'gold'): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      rarity === 'gold'
        ? [523, 659, 784, 1046, 1318]
        : rarity === 'silver'
          ? [440, 554, 659, 880]
          : [392, 493, 587];
    notes.forEach((f, i) => {
      this.tone(f, f, 0.16, 'triangle', 0.14, now + i * 0.09);
    });
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const sound = new SoundEngine();
