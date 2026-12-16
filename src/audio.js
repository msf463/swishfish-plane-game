// SwishFish: The Plane Game — Dual-Mode Audio Engine
// Supports Modern Procedural Web Audio Synth (100% self-contained) AND Classic 2011 Audio Files

const CLASSIC_SFX = {
  stamp: 'assets/audio/adventuresStampPreload.wav',
  click: 'assets/audio/SoundFX-ButtonPress.wav',
  jump: 'assets/audio/SoundFX-Jump.wav',
  token: 'assets/audio/shinyDingToken.mp3',
  bigToken: 'assets/audio/shinyDingToken.mp3',
  reserve: 'assets/audio/reserveTokenPowerUp.mp3',
  shield: 'assets/audio/shieldPowerUp.mp3',
  shrink: 'assets/audio/shrinkingPowerUp.mp3',
  grow: 'assets/audio/growingup.mp3',
  windPickup: 'assets/audio/SoundFX-PowerUp.wav',
  windGust: 'assets/audio/useOfWindGust.mp3',
  thunder: 'assets/audio/SoundFX-Thunder.wav',
  lowFuel: 'assets/audio/halfTokenFuelRemaining.mp3',
  outOfFuel: 'assets/audio/outOfFuelFalling.m4a',
  crash: 'assets/audio/SoundFX-Crash.wav',
  buy: 'assets/audio/storeBuy.mp3',
  trophy: 'assets/audio/SoundFX-Jump.wav',
};

const CLASSIC_BGM = {
  menu: 'assets/audio/Menu.mp3',
  gameplay: 'assets/audio/Gameplay.mp3',
  store: 'assets/audio/StoreMusic.mp3',
  jet: 'assets/audio/jetJumpPowerup.wav',
  powerpack: 'assets/audio/StoreMusic.mp3',
};

// Cheerful upbeat tropical sky-arcade chord/melody loops for Synth BGM
const SYNTH_TRACKS = {
  menu: {
    tempo: 132,
    notes: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46, 523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33],
    bass: [130.81, 196.0, 146.83, 220.0, 130.81, 196.0, 196.0, 146.83],
  },
  gameplay: {
    tempo: 152,
    notes: [659.25, 783.99, 880.0, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33],
    bass: [130.81, 130.81, 174.61, 174.61, 196.0, 196.0, 130.81, 196.0],
  },
  store: {
    tempo: 118,
    notes: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 523.25],
    bass: [130.81, 164.81, 174.61, 196.0, 146.83, 196.0, 130.81, 196.0],
  },
  jet: {
    tempo: 210,
    notes: [783.99, 987.77, 1174.66, 1318.51, 1174.66, 987.77, 880.0, 1046.5],
    bass: [196.0, 246.94, 293.66, 261.63],
  },
  powerpack: {
    tempo: 176,
    notes: [587.33, 739.99, 880.0, 1174.66, 1108.73, 880.0, 739.99, 880.0],
    bass: [146.83, 220.0, 196.0, 220.0],
  },
};

// Full 32-bar Uptempo "Jingle Bells" arrangement in C Major (8 eighth-note steps per bar)
const N = {
  G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5,
};

const XMAS_CHORDS = {
  C: { bass1: N.C3, bass2: N.G2, notes: [N.E4, N.G4, N.C5] },
  F: { bass1: N.F3, bass2: N.C3, notes: [N.F4, N.A4, N.C5] },
  G7: { bass1: N.G2, bass2: N.D3, notes: [N.F4, N.G4, N.B4] },
  D7: { bass1: N.D3, bass2: N.A2, notes: [N.Fs4, N.A4, N.C5] },
  Dm: { bass1: N.D3, bass2: N.A2, notes: [N.F4, N.A4, N.D5] },
};

// Expand compact [freq, durationInEighthSteps] bar list into flat per-step array
function buildXmasSequence(bars) {
  const steps = [];
  for (const bar of bars) {
    let offset = 0;
    for (const [freq, dur] of bar.m) {
      for (let i = 0; i < dur; i++) {
        steps.push({
          freq: i === 0 ? freq : 0,
          dur: i === 0 ? dur : 0,
          chord: bar.c,
          stepInBar: offset,
          hey: Boolean(bar.hey && offset === 4),
          fill: Boolean(bar.fill),
        });
        offset++;
      }
    }
  }
  return steps;
}

const JINGLE_CHORUS_BARS = [
  // "Jingle bells, jingle bells, jingle all the way!"
  { c: 'C', m: [[N.E5, 2], [N.E5, 2], [N.E5, 4]] },
  { c: 'C', m: [[N.E5, 2], [N.E5, 2], [N.E5, 4]] },
  { c: 'C', m: [[N.E5, 2], [N.G5, 2], [N.C5, 3], [N.D5, 1]] },
  { c: 'C', m: [[N.E5, 6], [0, 2]] },
  // "Oh what fun it is to ride in a one-horse open sleigh, HEY!"
  { c: 'F', m: [[N.F5, 2], [N.F5, 2], [N.F5, 3], [N.F5, 1]] },
  { c: 'C', m: [[N.F5, 2], [N.E5, 2], [N.E5, 2], [N.E5, 1], [N.E5, 1]] },
  { c: 'D7', m: [[N.E5, 2], [N.D5, 2], [N.D5, 2], [N.E5, 2]] },
  { c: 'G7', m: [[N.D5, 4], [N.G5, 4]], hey: true },
  // "Jingle bells, jingle bells, jingle all the way!"
  { c: 'C', m: [[N.E5, 2], [N.E5, 2], [N.E5, 4]] },
  { c: 'C', m: [[N.E5, 2], [N.E5, 2], [N.E5, 4]] },
  { c: 'C', m: [[N.E5, 2], [N.G5, 2], [N.C5, 3], [N.D5, 1]] },
  { c: 'C', m: [[N.E5, 6], [0, 2]] },
  // "Oh what fun it is to ride in a one-horse open sleigh!"
  { c: 'F', m: [[N.F5, 2], [N.F5, 2], [N.F5, 3], [N.F5, 1]] },
  { c: 'C', m: [[N.F5, 2], [N.E5, 2], [N.E5, 2], [N.E5, 1], [N.E5, 1]] },
  { c: 'G7', m: [[N.G5, 2], [N.G5, 2], [N.F5, 2], [N.D5, 2]] },
  { c: 'C', m: [[N.C5, 6], [0, 2]], fill: true },
];

const JINGLE_VERSE_BARS = [
  // "Dashing through the snow, in a one-horse open sleigh"
  { c: 'C', m: [[N.G4, 2], [N.E5, 2], [N.D5, 2], [N.C5, 2]] },
  { c: 'C', m: [[N.G4, 6], [N.G4, 1], [N.G4, 1]] },
  { c: 'C', m: [[N.G4, 2], [N.E5, 2], [N.D5, 2], [N.C5, 2]] },
  { c: 'F', m: [[N.A4, 6], [0, 2]] },
  // "O'er the fields we go, laughing all the way!"
  { c: 'Dm', m: [[N.A4, 2], [N.F5, 2], [N.E5, 2], [N.D5, 2]] },
  { c: 'G7', m: [[N.B4, 6], [0, 2]] },
  { c: 'G7', m: [[N.G5, 2], [N.G5, 2], [N.F5, 2], [N.D5, 2]] },
  { c: 'C', m: [[N.E5, 6], [0, 2]] },
  // "Bells on bob-tail ring, making spirits bright"
  { c: 'C', m: [[N.G4, 2], [N.E5, 2], [N.D5, 2], [N.C5, 2]] },
  { c: 'C', m: [[N.G4, 6], [0, 2]] },
  { c: 'C', m: [[N.G4, 2], [N.E5, 2], [N.D5, 2], [N.C5, 2]] },
  { c: 'F', m: [[N.A4, 6], [0, 2]] },
  // "What fun it is to ride and sing a sleighing song tonight!"
  { c: 'F', m: [[N.A4, 2], [N.F5, 2], [N.E5, 2], [N.D5, 2]] },
  { c: 'C', m: [[N.G5, 2], [N.G5, 2], [N.G5, 2], [N.G5, 1], [N.G5, 1]] },
  { c: 'G7', m: [[N.A5, 2], [N.G5, 2], [N.F5, 2], [N.D5, 2]] },
  { c: 'C', m: [[N.C5, 4], [0, 4]], fill: true },
];

const XMAS_SEQ_FULL = buildXmasSequence([...JINGLE_CHORUS_BARS, ...JINGLE_VERSE_BARS]);
const XMAS_SEQ_CHORUS = buildXmasSequence(JINGLE_CHORUS_BARS);

const XMAS_TRACKS = {
  gameplay: { tempo: 166, seq: XMAS_SEQ_FULL, drums: true, energy: 1.0, leadWave: 'triangle', sparkle: 0.34 },
  menu: { tempo: 146, seq: XMAS_SEQ_FULL, drums: true, energy: 0.78, leadWave: 'triangle', sparkle: 0.42 },
  store: { tempo: 134, seq: XMAS_SEQ_CHORUS, drums: false, energy: 0.72, leadWave: 'sine', sparkle: 0.48 },
  bonus: { tempo: 184, seq: XMAS_SEQ_CHORUS, drums: true, energy: 1.08, leadWave: 'triangle', sparkle: 0.56 },
  powerpack: { tempo: 186, seq: XMAS_SEQ_CHORUS, drums: true, energy: 1.12, leadWave: 'sawtooth', sparkle: 0.3 },
  jet: { tempo: 204, seq: XMAS_SEQ_CHORUS, drums: true, energy: 1.18, leadWave: 'sawtooth', sparkle: 0.32 },
};

// Authentic 8-Bit NES 2A03 Chiptune Score (Heroic Sky Arcade Anthem!)
const RETRO_CHORDS = {
  C: [N.C4, N.E4, N.G4],
  G: [N.G3, N.B3, N.D4],
  Am: [N.A3, N.C4, N.E4],
  F: [N.F3, N.A3, N.C4],
  Dm: [N.D4, N.F4, N.A4],
  Em: [N.E4, N.G4, N.B4],
};
const RETRO_GAME_BARS = [
  { chord: 'C',  bass: [N.C3, N.G2], lead: [N.E5, 0, N.G5, N.C6, N.B5, N.G5, N.E5, 0] },
  { chord: 'G',  bass: [N.G2, N.D3], lead: [N.D5, 0, N.G5, N.B5, N.A5, N.G5, N.D5, 0] },
  { chord: 'Am', bass: [N.A2, N.E3], lead: [N.C5, 0, N.E5, N.A5, N.G5, N.E5, N.C5, N.D5] },
  { chord: 'F',  bass: [N.F2, N.C3], lead: [N.E5, N.F5, N.A5, N.G5, N.F5, N.E5, N.D5, N.C5], fill: true },
  { chord: 'C',  bass: [N.C3, N.G2], lead: [N.G5, 0, N.E5, N.C5, N.D5, N.E5, N.G5, 0] },
  { chord: 'Dm', bass: [N.D3, N.A2], lead: [N.F5, 0, N.A5, N.G5, N.F5, N.E5, N.D5, 0] },
  { chord: 'G',  bass: [N.G2, N.D3], lead: [N.G5, N.A5, N.B5, N.C6, N.B5, N.A5, N.G5, N.F5] },
  { chord: 'C',  bass: [N.C3, N.G2], lead: [N.E5, N.G5, N.C6, 0, N.C6, 0, 0, 0], fill: true },
];
const RETRO_MENU_BARS = [
  { chord: 'C',  bass: [N.C3, N.G2], lead: [N.C5, N.E5, N.G5, 0, N.E5, N.G5, N.C6, 0] },
  { chord: 'F',  bass: [N.F2, N.C3], lead: [N.A5, 0, N.G5, N.F5, N.E5, 0, N.C5, 0] },
  { chord: 'Dm', bass: [N.D3, N.A2], lead: [N.D5, N.F5, N.A5, 0, N.G5, N.F5, N.E5, N.D5] },
  { chord: 'G',  bass: [N.G2, N.D3], lead: [N.G5, 0, N.B5, 0, N.G5, N.D5, N.G5, 0], fill: true },
];
const buildRetroSeq = (bars) => {
  const out = [];
  bars.forEach((b) => {
    for (let i = 0; i < 8; i++) {
      out.push({
        chord: b.chord,
        bass: i < 4 ? b.bass[0] : b.bass[1],
        lead: b.lead[i] || 0,
        sib: i,
        fill: !!b.fill,
      });
    }
  });
  return out;
};
const RETRO_SEQ_GAME = buildRetroSeq(RETRO_GAME_BARS);
const RETRO_SEQ_MENU = buildRetroSeq(RETRO_MENU_BARS);

const RETRO_TRACKS = {
  gameplay: { tempo: 158, seq: RETRO_SEQ_GAME, drums: true, energy: 1.0 },
  menu: { tempo: 138, seq: RETRO_SEQ_MENU, drums: true, energy: 0.82 },
  store: { tempo: 128, seq: RETRO_SEQ_MENU, drums: false, energy: 0.72 },
  bonus: { tempo: 178, seq: RETRO_SEQ_GAME, drums: true, energy: 1.12 },
  powerpack: { tempo: 184, seq: RETRO_SEQ_GAME, drums: true, energy: 1.15 },
  jet: { tempo: 198, seq: RETRO_SEQ_GAME, drums: true, energy: 1.2 },
};

// Sparkling Mario-Kart-inspired Rainbow Road arcade bonus loop (16th/8th starry major-9th chords!)
const RAINBOW_BONUS_NOTES = [
  N.C5, N.E5, N.G5, N.B5, N.C6, N.B5, N.G5, N.E5,
  N.D5, N.F5, N.A5, N.C6, N.A5, N.F5, N.D5, N.F5,
  N.E5, N.G5, N.B5, N.C6, N.B5, N.G5, N.E5, N.G5,
  N.G5, N.A5, N.B5, N.C6, N.B5, N.A5, N.G5, N.D5,
];
const RAINBOW_BONUS_BASS = [N.C3, N.G2, N.F3, N.C3, N.E3, N.B2, N.G2, N.D3];
const BONUS_COIN_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export class AudioManager {
  constructor(storage, { allowClassic = true } = {}) {
    this.storage = storage;
    this.allowClassic = allowClassic;
    this.ctx = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.currentTrack = null;
    this.playingTheme = 'classic';
    this.synthTimer = null;
    this.synthStep = 0;
    this.nextNoteTime = 0;
    this.classicBgmEl = null;
    this.activeSfxEls = new Set();
    this.classicCache = new Map();
    this.sfxBuffers = new Map();
    this.sfxLoading = new Set();
    this.unlocked = false;
    this.isSuspended = false;
  }

  getMusicTheme() {
    if (this.storage.isRetroActive?.()) return 'retro';
    if (this.storage.isChristmasActive?.()) return 'christmas';
    return 'classic';
  }

  isChristmasMusic() {
    return this.getMusicTheme() === 'christmas';
  }

  isRetroMusic() {
    return this.getMusicTheme() === 'retro';
  }

  _ensureMusicBus() {
    if (!this.ctx) return null;
    if (!this.musicGain) {
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.musicGain.connect(this.ctx.destination);
    }
    return this.musicGain;
  }

  _ensureNoiseBuffer() {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    this.noiseBuffer = buf;
    return buf;
  }

  _preloadClassicSfx(url) {
    if (!url || !this.ctx || this.sfxBuffers.has(url) || this.sfxLoading.has(url)) return;
    this.sfxLoading.add(url);
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded) this.sfxBuffers.set(url, decoded);
      })
      .catch(() => {})
      .finally(() => {
        this.sfxLoading.delete(url);
      });
  }

  unlock() {
    if (document.hidden) return;
    this.isSuspended = false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    // Warm up the hottest gameplay SFX into Web Audio buffers so coin/jump sounds never spawn HTMLAudioElement decoders
    if (this.useClassic() && this.ctx) {
      this._preloadClassicSfx(CLASSIC_SFX.token);
      this._preloadClassicSfx(CLASSIC_SFX.jump);
      this._preloadClassicSfx(CLASSIC_SFX.click);
      this._preloadClassicSfx(CLASSIC_SFX.crash);
    }
    if (this.classicBgmEl) this.classicBgmEl.muted = false;
    if (this.currentTrack && this.storage.data.musicEnabled) {
      const classicPlaying = this.classicBgmEl && !this.classicBgmEl.paused;
      if (!classicPlaying && !this.synthTimer) {
        this.playMusic(this.currentTrack, true);
      }
    }
  }

  suspendForBackground() {
    this.isSuspended = true;
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.musicGain && this.ctx) {
      try {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
    if (this.classicBgmEl) {
      try {
        this.classicBgmEl.muted = true;
        this.classicBgmEl.pause();
      } catch {
        // ignore
      }
    }
    for (const el of this.activeSfxEls) {
      try {
        el.muted = true;
        el.pause();
      } catch {
        // ignore
      }
    }
    this.activeSfxEls.clear();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromBackground() {
    if (document.hidden) return;
    if (!this.isSuspended) return;
    this.isSuspended = false;

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicGain && this.ctx) {
      try {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }

    if (this.classicBgmEl) this.classicBgmEl.muted = false;
    if (!this.storage.data.musicEnabled || !this.unlocked || !this.currentTrack) return;

    if (this.getMusicTheme() === 'classic' && this.useClassic() && CLASSIC_BGM[this.currentTrack] && this.classicBgmEl) {
      this.classicBgmEl.play().catch(() => {
        // iOS may require next touch via unlock() to resume HTMLAudio
      });
      return;
    }

    this.playMusic(this.currentTrack, true);
  }

  useClassic() {
    return this.allowClassic && this.storage.data.audioMode === 'classic';
  }

  syncMusicState() {
    if (!this.storage.data.musicEnabled || this.isSuspended || document.hidden) {
      this.stopMusic(false);
    } else if (this.currentTrack) {
      this.playMusic(this.currentTrack, true);
    }
  }

  syncThemeMusic() {
    const wantTheme = this.getMusicTheme();
    if (this.currentTrack && this.playingTheme !== wantTheme) {
      this.playMusic(this.currentTrack, true);
    }
  }

  stopMusic(clearTrack = true) {
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.musicGain && this.ctx) {
      try {
        const t = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(t);
        this.musicGain.gain.setTargetAtTime(0.0001, t, 0.015);
      } catch {
        // ignore
      }
    }
    if (this.classicBgmEl) {
      try {
        this.classicBgmEl.pause();
        this.classicBgmEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (clearTrack) this.currentTrack = null;
  }

  playMusic(trackName, forceRestart = false) {
    const theme = this.getMusicTheme();
    if (
      !forceRestart &&
      this.currentTrack === trackName &&
      this.playingTheme === theme &&
      (this.synthTimer || (this.classicBgmEl && !this.classicBgmEl.paused))
    ) {
      return;
    }
    this.stopMusic(false);
    this.currentTrack = trackName;
    this.playingTheme = theme;
    if (!this.storage.data.musicEnabled || !this.unlocked || this.isSuspended || document.hidden) return;

    // 8-Bit NES Chiptune Arcade Soundtrack whenever 8-Bit Retro Theme is active!
    if (theme === 'retro') {
      this.startRetroLoop(trackName);
      return;
    }

    // Festive Uptempo Jingle Bells Band whenever Christmas Theme is active!
    if (theme === 'christmas') {
      this.startChristmasLoop(trackName);
      return;
    }

    // Sparkling Mario-Kart-inspired Rainbow Road Bonus World soundtrack!
    if (trackName === 'bonus') {
      this.startRainbowBonusLoop();
      return;
    }

    if (this.useClassic() && CLASSIC_BGM[trackName]) {
      const src = CLASSIC_BGM[trackName];
      if (!this.classicBgmEl || !this.classicBgmEl.src.endsWith(src)) {
        this.classicBgmEl = new Audio(src);
        this.classicBgmEl.loop = true;
        this.classicBgmEl.volume = 0.35;
      }
      this.classicBgmEl.play().catch(() => {
        if (!this.isSuspended && !document.hidden) {
          this.startSynthLoop(trackName);
        }
      });
      return;
    }

    this.startSynthLoop(trackName);
  }

  startRetroLoop(trackName) {
    if (!this.ctx || this.isSuspended || document.hidden) return;
    const cfg = RETRO_TRACKS[trackName] || RETRO_TRACKS.gameplay;
    const bus = this._ensureMusicBus();
    const t0 = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t0);
    bus.gain.setValueAtTime(1.0, t0);

    const stepSec = 60 / cfg.tempo / 2; // crisp 8th-note steps
    this.synthStep = 0;
    this.nextNoteTime = t0 + 0.03;

    const scheduleStep = (step, t) => {
      const e = cfg.energy;
      const sib = step.sib;
      const chord = RETRO_CHORDS[step.chord] || RETRO_CHORDS.C;

      // 1. Classic NES Square-Wave Pulse Lead Melody
      if (step.lead > 0) {
        this._musicTone(step.lead, 'square', 0.046 * e, stepSec * 0.88, t, null, bus);
      }

      // 2. Authentic 16th-Note 8-Bit Chord Arpeggio Pulse Channel
      const arpNote1 = chord[sib % 3];
      const arpNote2 = chord[(sib + 1) % 3];
      this._musicTone(arpNote1, 'square', 0.022 * e, stepSec * 0.44, t, null, bus);
      this._musicTone(arpNote2, 'square', 0.018 * e, stepSec * 0.44, t + stepSec * 0.5, null, bus);

      // 3. Punchy NES Triangle Wave Bassline (octave bounce on 8th notes)
      if (sib % 2 === 0) {
        this._musicTone(step.bass, 'triangle', 0.11 * e, stepSec * 0.92, t, null, bus);
      } else {
        this._musicTone(step.bass * 2, 'triangle', 0.075 * e, stepSec * 0.65, t, null, bus);
      }

      // 4. Crisp 8-Bit Noise Percussion (Kick / Snare / Hi-Hat)
      if (cfg.drums) {
        if (sib === 0 || sib === 4) {
          this._musicTone(148, 'triangle', 0.12 * e, 0.075, t, 42, bus);
        }
        if (sib === 2 || sib === 6 || (step.fill && sib >= 5)) {
          this._musicSnare(t, (step.fill && sib >= 5 ? 0.052 : 0.04) * e, bus);
        } else {
          this._musicSnare(t, 0.014 * e, bus);
        }
      }
    };

    const tick = () => {
      if (this.isSuspended || document.hidden || !this.storage.data.musicEnabled || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.15) this.nextNoteTime = now + 0.02;
      while (this.nextNoteTime < now + 0.12) {
        const step = cfg.seq[this.synthStep % cfg.seq.length];
        scheduleStep(step, this.nextNoteTime);
        this.synthStep++;
        this.nextNoteTime += stepSec;
      }
    };

    tick();
    this.synthTimer = setInterval(tick, 25);
  }

  startRainbowBonusLoop() {
    if (!this.ctx || this.isSuspended || document.hidden) return;
    const bus = this._ensureMusicBus();
    const t0 = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t0);
    bus.gain.setValueAtTime(1.0, t0);

    this.synthStep = 0;
    const stepSec = 60 / 176 / 2; // 176 BPM sparkling 8th-note grid
    this.nextNoteTime = t0 + 0.04;

    const scheduleStep = (idx, t) => {
      const note = RAINBOW_BONUS_NOTES[idx % RAINBOW_BONUS_NOTES.length];
      const bass = RAINBOW_BONUS_BASS[Math.floor(idx / 4) % RAINBOW_BONUS_BASS.length];
      const sib = idx % 8;

      // Sparkling Rainbow synth arpeggio + octave star chime
      this._musicTone(note, 'triangle', 0.068, stepSec * 1.15, t, null, bus);
      this._musicTone(note * 2, 'sine', 0.022, stepSec * 0.72, t, null, bus);

      // Driving bouncing octave synth bass
      if (sib % 2 === 0) {
        const bf = sib % 4 === 0 ? bass : bass * 2;
        this._musicTone(bf, 'triangle', 0.075, stepSec * 1.1, t, null, bus);
      }

      // Crisp arcade dance kick & shimmer hi-hat
      if (sib === 0 || sib === 4) {
        this._musicTone(145, 'sine', 0.1, 0.09, t, 50, bus);
      }
      if (sib === 2 || sib === 6) {
        this._musicSnare(t, 0.036, bus);
      }
      this._musicSleighShake(t, sib % 2 === 1 ? 0.032 : 0.018, 0.045, bus);
    };

    const tick = () => {
      if (this.isSuspended || document.hidden || !this.storage.data.musicEnabled || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.15) this.nextNoteTime = now + 0.02;
      while (this.nextNoteTime < now + 0.12) {
        scheduleStep(this.synthStep, this.nextNoteTime);
        this.synthStep++;
        this.nextNoteTime += stepSec;
      }
    };

    tick();
    this.synthTimer = setInterval(tick, 25);
  }

  playBonusCoin(streak = 0) {
    if (!this.storage.data.sfxEnabled || this.isSuspended || document.hidden) return;
    if (!this.unlocked) this.unlock();
    if (!this.ctx) {
      this.playSfx('token');
      return;
    }
    const now = this.ctx.currentTime;
    const idx = Math.min(BONUS_COIN_SCALE.length - 1, Math.max(0, streak % BONUS_COIN_SCALE.length));
    const freq = BONUS_COIN_SCALE[idx];
    this._tone(freq, 'triangle', 0.11, 0.11, now);
    this._tone(freq * 1.5, 'sine', 0.065, 0.14, now + 0.035);
  }

  startChristmasLoop(trackName) {
    const cfg = XMAS_TRACKS[trackName] || XMAS_TRACKS.gameplay;
    if (!this.ctx || this.isSuspended || document.hidden) return;
    const bus = this._ensureMusicBus();
    const t0 = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t0);
    bus.gain.setValueAtTime(1.0, t0);

    this.synthStep = 0;
    const stepSec = 60 / cfg.tempo / 2; // 8th-note grid
    this.nextNoteTime = t0 + 0.04;

    const scheduleStep = (step, t) => {
      const chord = XMAS_CHORDS[step.chord] || XMAS_CHORDS.C;
      const e = cfg.energy;
      const sib = step.stepInBar;

      // 1. Sparkling Glockenspiel / Festive Lead Melody
      if (step.freq > 0) {
        const noteDur = Math.max(stepSec * 0.82, step.dur * stepSec * 0.9);
        const leadVol = (cfg.leadWave === 'sawtooth' ? 0.045 : 0.078) * e;
        // Main melodic voice
        this._musicTone(step.freq, cfg.leadWave, leadVol, noteDur, t, null, bus);
        // Bright shimmering bell overtone (1 octave higher with crisp chime decay!)
        this._musicTone(step.freq * 2, 'sine', 0.048 * cfg.sparkle * e, Math.min(0.22, noteDur * 0.65), t, null, bus);
      }

      // 2. Bouncy Oom-Pah Holiday Bass (root on beat 1, fifth on beat 3!)
      if (sib === 0 || sib === 4) {
        const bassFreq = sib === 0 ? chord.bass1 : chord.bass2;
        this._musicTone(bassFreq, 'triangle', 0.088 * e, stepSec * 1.45, t, null, bus);
        this._musicTone(bassFreq * 2, 'sine', 0.026 * e, stepSec * 0.9, t, null, bus);
      }

      // 3. Upbeat Festive Chord Chops ("Pah!" on beats 2 & 4)
      if (sib === 2 || sib === 6) {
        const chopDur = stepSec * 0.72;
        for (const nf of chord.notes) {
          this._musicTone(nf, 'triangle', 0.024 * e, chopDur, t, null, bus);
        }
      }

      // 4. Rhythmic Crisp Sleigh Bells ("JING-a-JING-a-JING-a-JING-a!")
      const isQuarter = sib % 2 === 0;
      const sleighVol = (isQuarter ? 0.055 : 0.024) * e;
      this._musicSleighShake(t, sleighVol, isQuarter ? 0.085 : 0.045, bus);
      if (step.hey) {
        // Extra celebratory sleigh-bell shimmer on "HEY!"
        this._musicSleighShake(t + 0.02, 0.085 * e, 0.13, bus);
        this._musicTone(2093, 'sine', 0.036 * e, 0.16, t, null, bus);
        this._musicTone(3136, 'sine', 0.028 * e, 0.18, t + 0.03, null, bus);
      }

      // 5. Bouncy Arcade Drums (kick on 1 & 3, crisp snare pop on 2 & 4 + bar-end turnaround fill)
      if (cfg.drums) {
        if (sib === 0 || sib === 4) {
          this._musicTone(135, 'sine', 0.11 * e, 0.095, t, 48, bus);
        }
        if (sib === 2 || sib === 6 || (step.fill && sib >= 5)) {
          this._musicSnare(t, (step.fill && sib >= 5 ? 0.05 : 0.038) * e, bus);
        }
      }
    };

    const tick = () => {
      if (this.isSuspended || document.hidden || !this.storage.data.musicEnabled || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      // Recover cleanly if tab paused briefly
      if (this.nextNoteTime < now - 0.15) {
        this.nextNoteTime = now + 0.02;
      }
      while (this.nextNoteTime < now + 0.12) {
        const step = cfg.seq[this.synthStep % cfg.seq.length];
        scheduleStep(step, this.nextNoteTime);
        this.synthStep++;
        this.nextNoteTime += stepSec;
      }
    };

    tick();
    this.synthTimer = setInterval(tick, 25);
  }

  _musicTone(freq, type, vol, dur, startTime, endFreq = null, dest = null) {
    if (!this.ctx) return;
    const t = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(dest || this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _musicSleighShake(startTime, vol, dur, dest) {
    const buf = this._ensureNoiseBuffer();
    if (!this.ctx || !buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6400, startTime);
    filter.Q.setValueAtTime(2.6, startTime);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest || this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + dur + 0.01);
  }

  _musicSnare(startTime, vol, dest) {
    const buf = this._ensureNoiseBuffer();
    if (!this.ctx || !buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1650, startTime);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.075);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest || this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.085);
  }

  startSynthLoop(trackName) {
    const track = SYNTH_TRACKS[trackName] || SYNTH_TRACKS.gameplay;
    if (!this.ctx || this.isSuspended || document.hidden) return;
    const bus = this._ensureMusicBus();
    bus.gain.cancelScheduledValues(this.ctx.currentTime);
    bus.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.synthStep = 0;
    const stepMs = (60 / track.tempo / 2) * 1000;
    this.synthTimer = setInterval(() => {
      if (this.isSuspended || document.hidden || !this.storage.data.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = track.notes[this.synthStep % track.notes.length];
      const bass = track.bass[Math.floor(this.synthStep / 2) % track.bass.length];

      // Warm marimba-like lead
      this._musicTone(note, 'triangle', 0.055, 0.14, now, null, bus);
      // Soft sub-bass on even beats
      if (this.synthStep % 2 === 0) {
        this._musicTone(bass, 'sine', 0.06, 0.22, now, null, bus);
      }
      this.synthStep++;
    }, stepMs);
  }

  playSfx(name) {
    if (!this.storage.data.sfxEnabled || this.isSuspended || document.hidden) return;
    if (!this.unlocked) this.unlock();

    // Pure 8-Bit NES Chiptune Arcade SFX whenever 8-Bit Retro Theme is active!
    if (this.isRetroMusic() && this.ctx) {
      if (this._playRetroSfx(name)) return;
    }

    if (this.useClassic() && CLASSIC_SFX[name]) {
      const url = CLASSIC_SFX[name];
      const vol = name === 'crash' || name === 'thunder' ? 0.5 : 0.4;

      // Fast path: zero-allocation Web Audio AudioBuffer playback (prevents Android MediaPlayer stutters!)
      if (this.ctx) {
        const decoded = this.sfxBuffers.get(url);
        if (decoded) {
          try {
            const src = this.ctx.createBufferSource();
            src.buffer = decoded;
            const gain = this.ctx.createGain();
            gain.gain.value = vol;
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(0);
            return;
          } catch {
            // fall through
          }
        } else {
          this._preloadClassicSfx(url);
        }
      }

      // Pooled fallback for first play before buffer finishes decoding (reuses 1 Audio element per SFX URL)
      try {
        let audio = this.classicCache.get(url);
        if (!audio) {
          audio = new Audio(url);
          audio.preload = 'auto';
          this.classicCache.set(url, audio);
        }
        audio.muted = false;
        audio.volume = vol;
        audio.currentTime = 0;
        this.activeSfxEls.add(audio);
        audio.play().catch(() => {
          this.activeSfxEls.delete(audio);
          if (!this.isSuspended && !document.hidden) this._playSynthSfx(name);
        });
        return;
      } catch {
        // fall through to synth
      }
    }
    this._playSynthSfx(name);
  }

  _tone(freq, type, vol, dur, startTime = null, endFreq = null) {
    if (!this.ctx) return;
    const t = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(vol, dur, filterFreq = 800, filterType = 'bandpass') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  _playSynthSfx(name) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    switch (name) {
      case 'click':
        this._tone(580, 'triangle', 0.12, 0.06, now, 740);
        break;
      case 'stamp':
        this._tone(160, 'sawtooth', 0.16, 0.16, now, 65);
        this._noise(0.14, 0.12, 420, 'lowpass');
        break;
      case 'jump':
        this._tone(260, 'sine', 0.16, 0.24, now, 680);
        this._tone(390, 'triangle', 0.09, 0.22, now + 0.03, 920);
        break;
      case 'token':
        this._tone(987.77, 'sine', 0.14, 0.08, now);
        this._tone(1318.51, 'sine', 0.14, 0.16, now + 0.06);
        break;
      case 'bigToken':
        this._tone(880, 'sine', 0.14, 0.07, now);
        this._tone(1174.66, 'sine', 0.14, 0.08, now + 0.05);
        this._tone(1567.98, 'triangle', 0.16, 0.2, now + 0.1);
        break;
      case 'reserve':
        this._tone(523.25, 'triangle', 0.16, 0.09, now);
        this._tone(659.25, 'triangle', 0.16, 0.09, now + 0.07);
        this._tone(1046.5, 'sine', 0.18, 0.24, now + 0.14);
        break;
      case 'shield':
        this._tone(440, 'sine', 0.15, 0.28, now, 880);
        this._tone(660, 'triangle', 0.12, 0.26, now + 0.05, 1320);
        break;
      case 'shieldBreak':
        this._noise(0.18, 0.18, 1600, 'highpass');
        this._tone(520, 'sawtooth', 0.14, 0.22, now, 140);
        break;
      case 'shrink':
        this._tone(880, 'sine', 0.14, 0.28, now, 280);
        break;
      case 'grow':
        this._tone(280, 'sine', 0.14, 0.28, now, 780);
        break;
      case 'windPickup':
        this._tone(420, 'triangle', 0.12, 0.1, now, 640);
        this._tone(640, 'sine', 0.12, 0.14, now + 0.08, 960);
        break;
      case 'windGust':
        this._noise(0.26, 0.55, 650, 'bandpass');
        this._tone(360, 'sine', 0.12, 0.45, now, 120);
        break;
      case 'jetStart':
        this._noise(0.22, 0.42, 1200, 'bandpass');
        this._tone(220, 'sawtooth', 0.12, 0.35, now, 880);
        break;
      case 'powerPack':
        this._tone(523.25, 'sawtooth', 0.1, 0.12, now);
        this._tone(659.25, 'sawtooth', 0.1, 0.12, now + 0.06);
        this._tone(783.99, 'triangle', 0.14, 0.14, now + 0.12);
        this._tone(1046.5, 'sine', 0.16, 0.25, now + 0.18);
        break;
      case 'magnet':
        this._tone(659.25, 'sine', 0.14, 0.1, now);
        this._tone(987.77, 'sine', 0.14, 0.1, now + 0.06);
        this._tone(1318.51, 'triangle', 0.16, 0.22, now + 0.12);
        this._tone(1567.98, 'sine', 0.14, 0.28, now + 0.18);
        break;
      case 'smash':
        this._noise(0.16, 0.14, 900, 'lowpass');
        this._tone(320, 'triangle', 0.14, 0.12, now, 520);
        break;
      case 'thunder':
        this._noise(0.32, 0.5, 320, 'lowpass');
        this._tone(140, 'sawtooth', 0.18, 0.32, now, 42);
        break;
      case 'lowFuel':
        this._tone(740, 'square', 0.08, 0.1, now);
        this._tone(587, 'square', 0.08, 0.12, now + 0.14);
        break;
      case 'outOfFuel':
        this._tone(520, 'sawtooth', 0.14, 0.85, now, 95);
        break;
      case 'crash':
        this._noise(0.35, 0.45, 280, 'lowpass');
        this._tone(180, 'sawtooth', 0.22, 0.38, now, 40);
        break;
      case 'buy':
        this._tone(659.25, 'triangle', 0.14, 0.08, now);
        this._tone(880, 'triangle', 0.14, 0.09, now + 0.07);
        this._tone(1318.51, 'sine', 0.16, 0.22, now + 0.14);
        break;
      case 'trophy':
        this._tone(587.33, 'triangle', 0.14, 0.09, now);
        this._tone(783.99, 'triangle', 0.14, 0.09, now + 0.08);
        this._tone(987.77, 'triangle', 0.14, 0.09, now + 0.16);
        this._tone(1174.66, 'sine', 0.18, 0.28, now + 0.24);
        break;
      case 'spaceWarp':
        this._noise(0.18, 0.75, 1600, 'bandpass');
        this._tone(240, 'sine', 0.14, 0.55, now, 980);
        this._tone(523.25, 'triangle', 0.12, 0.18, now + 0.18, 1046.5);
        this._tone(783.99, 'sine', 0.13, 0.34, now + 0.32, 1567.98);
        break;
      case 'laser':
        this._tone(1280, 'sawtooth', 0.08, 0.16, now, 260);
        this._tone(920, 'square', 0.05, 0.12, now + 0.02, 220);
        break;
      case 'laserHit':
        this._noise(0.22, 0.24, 1200, 'bandpass');
        this._tone(420, 'sawtooth', 0.16, 0.22, now, 95);
        break;
      case 'sleighBell':
        // Bright shimmering comic sleigh bells!
        this._tone(2093, 'sine', 0.08, 0.14, now);
        this._tone(2637, 'triangle', 0.06, 0.16, now + 0.03);
        this._tone(3136, 'sine', 0.06, 0.18, now + 0.06);
        this._noise(0.055, 0.14, 5200, 'highpass');
        break;
      case 'blizzard':
        // Icy swirling winter gale + crystalline frost chime
        this._noise(0.28, 0.52, 1450, 'bandpass');
        this._tone(1760, 'sine', 0.09, 0.18, now, 880);
        this._tone(1318.5, 'triangle', 0.09, 0.26, now + 0.07, 523.25);
        break;
      case 'portalSpawn':
        // Bright shimmering golden chime alerting the player a Cloud Bonus Portal dropped!
        this._tone(880, 'sine', 0.11, 0.12, now);
        this._tone(1174.66, 'triangle', 0.11, 0.14, now + 0.06);
        this._tone(1567.98, 'sine', 0.12, 0.22, now + 0.12);
        break;
      case 'portalEnter':
        // Joyful ascending sky-portal warp arpeggio!
        this._noise(0.14, 0.42, 1800, 'bandpass');
        this._tone(523.25, 'triangle', 0.14, 0.12, now);
        this._tone(659.25, 'triangle', 0.14, 0.12, now + 0.06);
        this._tone(783.99, 'triangle', 0.14, 0.14, now + 0.12);
        this._tone(1046.5, 'sine', 0.16, 0.22, now + 0.18);
        this._tone(1318.51, 'sine', 0.15, 0.3, now + 0.26);
        break;
      case 'portalExit':
        // Celebratory Cloud Bonus Complete fanfare!
        this._tone(659.25, 'triangle', 0.13, 0.1, now);
        this._tone(783.99, 'triangle', 0.14, 0.1, now + 0.08);
        this._tone(1046.5, 'triangle', 0.15, 0.14, now + 0.16);
        this._tone(1318.51, 'sine', 0.17, 0.34, now + 0.24);
        break;
      default:
        this._tone(520, 'sine', 0.1, 0.08, now);
    }
  }

  _playRetroSfx(name) {
    if (!this.ctx) return false;
    const t = this.ctx.currentTime;
    const sq = (freq, dur, delay = 0, vol = 0.085, endFreq = null) =>
      this._musicTone(freq, 'square', vol, dur, t + delay, endFreq, this.ctx.destination);
    const tri = (freq, dur, delay = 0, vol = 0.1, endFreq = null) =>
      this._musicTone(freq, 'triangle', vol, dur, t + delay, endFreq, this.ctx.destination);

    switch (name) {
      case 'token':
        sq(987.77, 0.06, 0, 0.09);
        sq(1318.51, 0.16, 0.055, 0.09);
        return true;
      case 'jump':
        sq(240, 0.17, 0, 0.09, 680);
        return true;
      case 'click':
        sq(740, 0.045, 0, 0.065);
        return true;
      case 'buy':
      case 'achievement':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => sq(f, 0.09, i * 0.065, 0.085));
        return true;
      case 'powerup':
      case 'powerpack':
      case 'magnet':
      case 'shield':
      case 'shrink':
        [330, 440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => sq(f, 0.065, i * 0.045, 0.08));
        return true;
      case 'jet':
      case 'spaceWarp':
      case 'portalEnter':
        sq(220, 0.36, 0, 0.09, 1480);
        this._musicSnare(t + 0.04, 0.09, this.ctx.destination);
        return true;
      case 'wind':
        this._musicSnare(t, 0.08, this.ctx.destination);
        sq(620, 0.18, 0.02, 0.06, 220);
        return true;
      case 'fuel':
        [440, 587.33, 880].forEach((f, i) => sq(f, 0.08, i * 0.055, 0.08));
        return true;
      case 'laser':
        sq(1280, 0.12, 0, 0.075, 240);
        return true;
      case 'crash':
      case 'stormZap':
      case 'thunder':
        this._musicSnare(t, 0.16, this.ctx.destination);
        this._musicSnare(t + 0.09, 0.12, this.ctx.destination);
        tri(160, 0.28, 0, 0.16, 36);
        sq(180, 0.24, 0.02, 0.09, 48);
        return true;
      case 'gameOver':
        [523.25, 493.88, 440, 392, 329.63].forEach((f, i) => sq(f, 0.13, i * 0.11, 0.085));
        return true;
      case 'countdown':
        sq(523.25, 0.08, 0, 0.08);
        return true;
      case 'countdownGo':
        sq(1046.5, 0.22, 0, 0.1);
        return true;
      default:
        return false;
    }
  }
}
