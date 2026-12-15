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

export class AudioManager {
  constructor(storage, { allowClassic = true } = {}) {
    this.storage = storage;
    this.allowClassic = allowClassic;
    this.ctx = null;
    this.currentTrack = null;
    this.synthTimer = null;
    this.synthStep = 0;
    this.classicBgmEl = null;
    this.activeSfxEls = new Set();
    this.classicCache = new Map();
    this.sfxBuffers = new Map();
    this.sfxLoading = new Set();
    this.unlocked = false;
    this.isSuspended = false;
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

    if (this.classicBgmEl) this.classicBgmEl.muted = false;
    if (!this.storage.data.musicEnabled || !this.unlocked || !this.currentTrack) return;

    if (this.useClassic() && CLASSIC_BGM[this.currentTrack] && this.classicBgmEl) {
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

  stopMusic(clearTrack = true) {
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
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
    if (!forceRestart && this.currentTrack === trackName && (this.synthTimer || (this.classicBgmEl && !this.classicBgmEl.paused))) {
      return;
    }
    this.stopMusic(false);
    this.currentTrack = trackName;
    if (!this.storage.data.musicEnabled || !this.unlocked || this.isSuspended || document.hidden) return;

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

  startSynthLoop(trackName) {
    const track = SYNTH_TRACKS[trackName] || SYNTH_TRACKS.gameplay;
    if (!this.ctx || this.isSuspended || document.hidden) return;
    this.synthStep = 0;
    const stepMs = (60 / track.tempo / 2) * 1000;
    this.synthTimer = setInterval(() => {
      if (this.isSuspended || document.hidden || !this.storage.data.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = track.notes[this.synthStep % track.notes.length];
      const bass = track.bass[Math.floor(this.synthStep / 2) % track.bass.length];

      // Warm marimba-like lead
      this._tone(note, 'triangle', 0.055, 0.14, now);
      // Soft sub-bass on even beats
      if (this.synthStep % 2 === 0) {
        this._tone(bass, 'sine', 0.06, 0.22, now);
      }
      this.synthStep++;
    }, stepMs);
  }

  playSfx(name) {
    if (!this.storage.data.sfxEnabled || this.isSuspended || document.hidden) return;
    if (!this.unlocked) this.unlock();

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
}
