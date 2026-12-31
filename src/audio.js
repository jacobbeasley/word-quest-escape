function getTensionIntervalMs(gapPct) {
  const clamped = Math.max(0, Math.min(40, Number(gapPct) || 0));
  return Math.round(240 + (clamped / 40) * 620);
}

function withAssetVersion(url) {
  const v = typeof window !== "undefined" && window.__ASSET_VERSION__;
  if (!v || !url || url.includes("?")) return url;
  return `${url}?v=${v}`;
}

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.sfxMuted = false;
    this.bgmEnabled = false;
    this.bgmAudio = null;
    this.currentBgmUrl = null;
    this.activeBgmRawUrl = null;
    this.pulseTimer = null;
    this.beatFlip = false;
    this.lastStepAt = 0;
  }

  applySettings(settings) {
    if (!settings) return;
    this.sfxMuted = Boolean(settings.sfxMuted);
    this.bgmEnabled = Boolean(settings.bgmEnabled);
    if (!this.bgmEnabled) {
      this.stopBgm();
    } else if (this.currentBgmUrl && (!this.bgmAudio || this.bgmAudio.paused)) {
      this.playBgm(this.currentBgmUrl);
    }
  }

  getCtx() {
    if (this.sfxMuted) return null;
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  unlock() {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx && !this.ctx) this.ctx = new AudioCtx();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    if (this.bgmEnabled && this.currentBgmUrl) {
      if (!this.bgmAudio || this.bgmAudio.paused) {
        this.playBgm(this.currentBgmUrl);
      }
    }
  }

  tone(freq, duration = 0.08, type = "triangle", gainVal = 0.1, delay = 0, endFreq = null) {
    const c = this.getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(Math.max(0.001, gainVal), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playClick() {
    this.tone(580, 0.05, "triangle", 0.09, 0, 740);
  }

  playBack() {
    this.tone(440, 0.06, "triangle", 0.08, 0, 300);
  }

  playSave() {
    this.tone(523.25, 0.08, "square", 0.06, 0);
    this.tone(783.99, 0.12, "square", 0.06, 0.07);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepAt < 180) return;
    this.lastStepAt = now;
    const jitter = 220 + Math.random() * 60;
    this.tone(jitter, 0.028, "triangle", 0.035, 0, 140);
  }

  playBump() {
    this.tone(135, 0.06, "triangle", 0.08, 0, 72);
  }

  playAlert() {
    this.tone(440, 0.06, "square", 0.09, 0);
    this.tone(880, 0.06, "square", 0.09, 0.055);
    this.tone(1174.66, 0.11, "square", 0.09, 0.11);
  }

  playDialogueBlip(pitch = 340) {
    const jitter = pitch * (0.94 + Math.random() * 0.12);
    this.tone(jitter, 0.032, "square", 0.045);
  }

  playKeyOk() {
    this.tone(780, 0.025, "triangle", 0.055, 0, 920);
  }

  playKeyHit(streak = 1) {
    const base = 523.25 * Math.pow(1.06, Math.min(Math.max(streak - 1, 0), 8));
    this.tone(base, 0.09, "square", 0.075, 0, base * 1.12);
    this.tone(base * 1.25, 0.11, "triangle", 0.11, 0.065, base * 1.5);
    this.tone(base * 1.5, 0.14, "triangle", 0.09, 0.13);
  }
  playKeyMiss() {
    this.playKeyError();
  }
  playEscapeFanfare() {
    this.playEscapeVictory();
  }
  playKeyError() {
    this.tone(195, 0.09, "sawtooth", 0.07, 0, 135);
  }

  playPulse() {
    const c = this.getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(this.beatFlip ? 87.31 : 82.41, now);
    this.beatFlip = !this.beatFlip;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(220, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  startPulse(getGapPct, isActive) {
    this.stopPulse();
    const tick = () => {
      if (!isActive()) return;
      this.playPulse();
      this.pulseTimer = setTimeout(tick, getTensionIntervalMs(getGapPct()));
    };
    tick();
  }

  stopPulse() {
    if (this.pulseTimer) {
      clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
  }

  playStarWhoosh() {
    this.tone(523.25, 0.28, "triangle", 0.09, 0, 1567.98);
  }

  playStarDing(pitchOffset = 0) {
    const mult = Math.pow(1.12246, pitchOffset);
    this.tone(1046.5 * mult, 0.16, "triangle", 0.12, 0);
    this.tone(2093.0 * mult, 0.2, "sine", 0.08, 0.02);
  }

  playEscapeVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => this.tone(f, 0.18, "square", 0.075, idx * 0.075));
  }

  playLevelComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
    notes.forEach((f, idx) => this.tone(f, 0.22, "square", 0.08, idx * 0.09));
  }

  playCaught() {
    const c = this.getCtx();
    if (!c) return;
    this.tone(130, 0.25, "triangle", 0.2, 0, 36);
    [293.66, 233.08, 174.61].forEach((f, i) => {
      this.tone(f, 0.13, "square", 0.08, 0.12 + i * 0.11);
    });
  }

  playBgm(url) {
    this.currentBgmUrl = url;
    if (!this.bgmEnabled || !url || typeof Audio === "undefined") return;
    const versioned = withAssetVersion(url);
    if (this.bgmAudio && this.activeBgmRawUrl === url) {
      if (this.bgmAudio.paused) this.bgmAudio.play().catch(() => {});
      return;
    }
    this.stopBgm(false);
    try {
      const a = new Audio(versioned);
      a.loop = true;
      a.preload = "auto";
      a.volume = 0.34;
      this.bgmAudio = a;
      this.activeBgmRawUrl = url;
      a.play().catch(() => {});
    } catch {
      // ignore autoplay block until next gesture
    }
  }

  stopBgm(clearUrl = true) {
    if (clearUrl) this.currentBgmUrl = null;
    this.activeBgmRawUrl = null;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {}
      this.bgmAudio = null;
    }
  }
}

export const gameAudio = new GameAudio();
