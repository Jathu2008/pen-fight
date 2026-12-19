import { cosmeticRandom } from './render/scene.js';

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.8;
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx || this.failed) return;
      try {
        this.ctx = new AudioCtx();
        this.output = this.ctx.createGain();
        this.output.gain.value = this.volume;
        this.output.connect(this.ctx.destination);
      } catch {
        this.failed = true;
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        this.failed = true;
      });
    }
  }
  playFlick(powerRatio) {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + powerRatio * 180, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    gain.gain.setValueAtTime(0.22 * (0.4 + 0.6 * powerRatio), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(t);
    osc.stop(t + 0.1);
  }
  playClack(intensity, timbre = 'plastic') {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const vol = Math.min(0.45, Math.max(0.05, intensity * 0.035));
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const [hz, decay, wave] = {
      metal: [2040, 0.165, 'sine'],
      rubber: [335, 0.043, 'sine'],
      wood: [610, 0.087, 'triangle'],
      plastic: [1090, 0.061, 'triangle'],
    }[timbre];
    osc.type = wave;
    osc.frequency.setValueAtTime(hz * (0.9 + 0.15 * cosmeticRandom() + 0.13 * vol), t);
    osc.frequency.exponentialRampToValueAtTime(hz * (timbre === 'metal' ? 0.83 : 0.4), t + decay);
    gain.gain.setValueAtTime(vol * 0.65, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(t);
    osc.stop(t + decay);
  }
  playFall() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.35);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(t);
    osc.stop(t + 0.36);
  }
  playPower(hz = 440) {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    [hz, hz * 1.25].forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }
  playThunder() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.28);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(t);
    osc.stop(t + 0.31);
  }
  playRegen() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }
  playWin() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || this.ctx.state !== 'running') return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }
}

const sfx = new SoundFX();

export { sfx };
