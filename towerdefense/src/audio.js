// SwishFish Maze Wars — Zero-Dependency Web Audio API Procedural Sound Engine
// Guaranteed zero missing MP3 errors; unlocks smoothly on first mobile tap.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastFireTime = 0;
    this.lastKillTime = 0;
    this.killStreak = 0;
  }

  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Audio unavailable in headless environment
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.unlock();
    return this.muted;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.12, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, gainPeak = 0.08, filterFreq = 1200, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playPlace() {
    // Tactile stone/wood thock + crisp arcade snap!
    this._tone(135, 58, 0.085, 'triangle', 0.16, 0);
    this._noise(0.045, 0.055, 780, 0);
    this._tone(240, 460, 0.085, 'triangle', 0.13, 0.015);
    this._tone(520, 740, 0.08, 'sine', 0.095, 0.045);
  }

  playUpgrade() {
    this._tone(440, 554, 0.09, 'triangle', 0.12, 0.0);
    this._tone(554, 659, 0.09, 'triangle', 0.12, 0.06);
    this._tone(659, 880, 0.16, 'sine', 0.14, 0.12);
    this._tone(1108.73, 1318.5, 0.12, 'sine', 0.08, 0.16);
  }

  playSell() {
    this._tone(780, 1040, 0.07, 'sine', 0.1, 0);
    this._tone(1040, 1320, 0.12, 'sine', 0.11, 0.06);
  }

  playInvalid() {
    this._tone(175, 115, 0.12, 'sawtooth', 0.09, 0);
    this._tone(135, 95, 0.12, 'sawtooth', 0.08, 0.08);
  }

  playSend() {
    this._tone(320, 560, 0.08, 'sine', 0.08);
    this._noise(0.07, 0.05, 1800);
  }

  playFire(towerType) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFireTime < 0.045) return; // rate-limit sound spam during big battles
    this.lastFireTime = now;

    if (towerType === 'coral') {
      this._tone(720, 460, 0.045, 'sine', 0.036);
    } else if (towerType === 'storm') {
      this._tone(340, 165, 0.095, 'triangle', 0.052);
      this._noise(0.09, 0.05, 1100);
    } else if (towerType === 'rex') {
      this._tone(195, 62, 0.15, 'sawtooth', 0.068);
      this._tone(115, 48, 0.16, 'triangle', 0.06, 0.01);
      this._noise(0.12, 0.058, 520);
    } else if (towerType === 'prism') {
      this._tone(1020, 1580, 0.075, 'triangle', 0.055);
      this._tone(1380, 720, 0.075, 'sine', 0.042, 0.025);
    }
  }

  playKill() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastKillTime < 0.78) {
      this.killStreak = Math.min(6, this.killStreak + 1);
    } else {
      this.killStreak = 0;
    }
    this.lastKillTime = now;
    // Satisfying pentatonic pitch climb on rapid multi-kills!
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = pentatonic[this.killStreak] || 523.25;
    this._tone(base, base * 1.45, 0.075, 'sine', 0.058);
    if (this.killStreak >= 3) {
      this._tone(base * 1.5, base * 2.0, 0.07, 'triangle', 0.038, 0.03);
    }
  }

  playIncome() {
    this._tone(523.25, 523.25, 0.09, 'sine', 0.08, 0);
    this._tone(659.25, 659.25, 0.09, 'sine', 0.08, 0.06);
    this._tone(783.99, 1046.5, 0.16, 'triangle', 0.09, 0.12);
  }

  playLifeLost(isHuman) {
    if (isHuman) {
      this._tone(220, 110, 0.24, 'sawtooth', 0.14, 0);
      this._tone(165, 82, 0.28, 'sawtooth', 0.12, 0.1);
    } else {
      // Positive hit chime when opponent loses a life!
      this._tone(520, 780, 0.11, 'triangle', 0.09, 0);
    }
  }

  playLevelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._tone(n, n, 0.18, 'triangle', 0.12, i * 0.09));
  }

  playLootClaim() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, i) => this._tone(n, n * 1.01, 0.19, 'sine', 0.13, i * 0.065));
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this._tone(n, n * 1.01, 0.24, 'triangle', 0.13, i * 0.1));
  }

  playDefeat() {
    const notes = [330, 293.66, 261.63, 196];
    notes.forEach((n, i) => this._tone(n, n * 0.96, 0.24, 'sawtooth', 0.09, i * 0.13));
  }

  playToggleView() {
    this._tone(420, 620, 0.06, 'sine', 0.07);
  }

  playTechUpgrade() {
    this._tone(392, 523.25, 0.1, 'triangle', 0.13, 0);
    this._tone(523.25, 659.25, 0.1, 'triangle', 0.13, 0.07);
    this._tone(659.25, 987.77, 0.2, 'sine', 0.15, 0.14);
  }

  playBossSpawn() {
    // Deep resonant brass war-horn swell for King Wishe!
    this._tone(110, 82, 0.34, 'sawtooth', 0.14, 0);
    this._tone(165, 123, 0.38, 'triangle', 0.14, 0.08);
    this._tone(220, 165, 0.42, 'sawtooth', 0.09, 0.14);
    this._noise(0.20, 0.075, 420, 0.04);
  }

  playFreeze() {
    // Sparkling crystalline frost chime
    this._tone(1320, 1760, 0.14, 'sine', 0.11, 0);
    this._tone(987, 1480, 0.18, 'triangle', 0.1, 0.06);
    this._tone(1975, 2349, 0.22, 'sine', 0.09, 0.12);
    this._noise(0.22, 0.06, 3200, 0.02);
  }

  playNuke() {
    // Deep dramatic shockwave boom + bright blast tail
    this._tone(180, 42, 0.48, 'sawtooth', 0.16, 0);
    this._tone(110, 36, 0.55, 'triangle', 0.15, 0.04);
    this._noise(0.45, 0.12, 650, 0);
    this._noise(0.32, 0.08, 1600, 0.08);
  }

  playOverclock() {
    // Ascending electric power-up arpeggio
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => this._tone(n, n * 1.06, 0.13, 'triangle', 0.11, i * 0.05));
    this._noise(0.14, 0.05, 2400, 0.08);
  }

  playPowerUp() {
    // Bright energetic chime for Turbo Clock & Double Spawn
    this._tone(523.25, 659.25, 0.1, 'triangle', 0.11, 0);
    this._tone(659.25, 1046.5, 0.18, 'sine', 0.12, 0.07);
    this._tone(1046.5, 1318.5, 0.16, 'sine', 0.1, 0.14);
  }
}
