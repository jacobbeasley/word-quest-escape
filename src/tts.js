/**
 * Zero-Backend Browser Text-to-Speech (Web Speech API) for Pre-Readers.
 * Features BGM volume ducking, anti-queueing cancel(), and warm voice selection.
 */
import { gameAudio } from "./audio.js";

class GameTTS {
  constructor() {
    this.enabled = true;
    this.voice = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices() || [];
        this.voice =
          voices.find((v) => /Google US English|Samantha|Aria|Zira/i.test(v.name) && v.lang.startsWith("en")) ||
          voices.find((v) => v.lang === "en-US") ||
          voices.find((v) => v.lang.startsWith("en")) ||
          null;
      };
      pickVoice();
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) this.stop();
  }

  isSupported() {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  stop() {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {}
    if (gameAudio.bgmAudio) gameAudio.bgmAudio.volume = 0.34;
  }

  speak(text, opts = {}) {
    if ((!this.enabled && !opts.force) || !this.isSupported() || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      if (this.voice) u.voice = this.voice;
      u.lang = "en-US";
      u.rate = opts.rate ?? 0.92;
      u.pitch = opts.pitch ?? 1.06;
      u.volume = 1;
      u.onstart = () => {
        if (gameAudio.bgmAudio) gameAudio.bgmAudio.volume = 0.12;
      };
      u.onend = () => {
        if (gameAudio.bgmAudio) gameAudio.bgmAudio.volume = 0.34;
      };
      u.onerror = () => {
        if (gameAudio.bgmAudio) gameAudio.bgmAudio.volume = 0.34;
      };
      window.speechSynthesis.speak(u);
    } catch {
      // silent fallback
    }
  }
}

export const gameTts = new GameTTS();
