// ============================================================
// MUSIC — the song that plays while Bill is live.
// Settings are in js/config.js under music. Credits are under credits.
// ============================================================

class StreamMusic {
  constructor(cfg, button) {
    this.cfg = cfg || {};
    this.button = button;
    this.audio = null;
    this.muted = false;
    this.target = 0;        // the volume we're fading toward
    this.fadeTimer = null;
    try { this.muted = localStorage.getItem("musicMuted") === "1"; } catch (e) { /* no storage here */ }
    if (button) {
      this.showButton();
      button.addEventListener("click", () => this.toggleMute());
    }
  }

  ready() {
    if (!this.cfg.enabled || !this.cfg.file) return false;
    if (!this.audio) {
      this.audio = new Audio(this.cfg.file);
      this.audio.loop = true;
      this.audio.volume = 0;
      this.audio.addEventListener("error", () => {
        console.warn(`Music: couldn't load ${this.cfg.file}. The stream plays without music.`);
        this.audio = null;
        this.cfg = { ...this.cfg, enabled: false };
      });
    }
    return true;
  }

  // Fades in from the start of the song.
  start() {
    if (!this.ready()) return;
    this.audio.currentTime = 0;
    const p = this.audio.play();
    if (p && p.catch) p.catch(() => {}); // the browser may block it; no harm
    this.fadeTo(this.muted ? 0 : this.cfg.volume ?? 0.4, this.cfg.fadeInSeconds ?? 2);
  }

  // Fades out, then stops.
  stop() {
    if (!this.audio) return;
    this.fadeTo(0, this.cfg.fadeOutSeconds ?? 3, () => this.audio && this.audio.pause());
  }

  fadeTo(volume, seconds, done) {
    clearInterval(this.fadeTimer);
    this.target = volume;
    const a = this.audio;
    if (!a) return;
    const from = a.volume;
    const steps = Math.max(1, Math.round((seconds || 0) * 30));
    let i = 0;
    this.fadeTimer = setInterval(() => {
      i++;
      a.volume = Math.min(1, Math.max(0, from + (volume - from) * (i / steps)));
      if (i >= steps) {
        clearInterval(this.fadeTimer);
        if (done) done();
      }
    }, 1000 / 30);
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem("musicMuted", this.muted ? "1" : "0"); } catch (e) { /* no storage here */ }
    this.showButton();
    // Only change the volume if the song is playing right now.
    if (this.audio && !this.audio.paused && this.target !== 0 || this.audio && !this.audio.paused && !this.muted) {
      this.fadeTo(this.muted ? 0 : this.cfg.volume ?? 0.4, 0.4);
    }
  }

  showButton() {
    if (!this.button) return;
    this.button.textContent = this.muted ? "SOUND OFF" : "SOUND ON";
    this.button.setAttribute("aria-pressed", this.muted ? "false" : "true");
    this.button.hidden = false;
  }
}

// Short sound effects: same on/off button as the music.
StreamMusic.prototype.playSfx = function (file, volume) {
  if (!file || this.muted) return;
  try {
    const a = new Audio(file);
    a.volume = Math.min(1, Math.max(0, volume ?? this.cfg.sfxVolume ?? 0.7));
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* no sound, no problem */ }
};

// Tiny made-up sounds (no files): "good" is a rising chirp, "bad" a low buzz.
// Same SOUND button as everything else.
StreamMusic.prototype.playBlip = function (kind, volume = 0.25) {
  if (this.muted || !kind) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = this.ctx || new Ctx();
    const ctx = this.ctx, t = ctx.currentTime;
    const notes = kind === "good" ? [[660, 0, 0.07], [990, 0.07, 0.11]] : [[180, 0, 0.12], [140, 0.1, 0.18]];
    for (const [freq, start, len] of notes) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = kind === "good" ? "square" : "sawtooth";
      osc.frequency.setValueAtTime(freq, t + start);
      gain.gain.setValueAtTime(0.0001, t + start);
      gain.gain.exponentialRampToValueAtTime(volume, t + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + start + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + start);
      osc.stop(t + start + len + 0.02);
    }
  } catch (e) { /* no sound, no problem */ }
};

// Bill's reaction sounds (js/config.js, billSounds): when Bill reads a
// message of the listed type, sometimes play one. Each sound plays at most
// maxEach times per stream, so they stay rare.
class BillSounds {
  constructor(cfg, music) {
    this.cfg = cfg || {};
    this.music = music;
    this.reset();
  }
  reset() {
    this.left = {};
    for (const s of this.cfg.sounds || []) this.left[s.file] = this.cfg.maxEach ?? 2;
    this.last = null;
  }
  onRead(category) {
    if (!(this.cfg.onReadTypes || []).includes(category)) return;
    const ready = (this.cfg.sounds || []).filter((s) => this.left[s.file] > 0);
    if (!ready.length || Math.random() > (this.cfg.chance ?? 0.4)) return;
    // Space them out: none within minGapSeconds of the last one.
    const now = performance.now() / 1000;
    if (now - (this.last || -1e9) < (this.cfg.minGapSeconds ?? 5)) return;
    this.last = now;
    const s = ready[Math.floor(Math.random() * ready.length)];
    this.left[s.file]--;
    this.music.playSfx(s.file, s.volume);
  }
}

// Fills the footer from config. [text](https://address) becomes a link.
function renderCredits(footer, lines) {
  if (!footer) return;
  footer.replaceChildren();
  for (const line of lines || []) {
    const p = document.createElement("p");
    const re = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)/g;
    let last = 0, m;
    while ((m = re.exec(line))) {
      p.append(line.slice(last, m.index));
      const a = document.createElement("a");
      a.href = m[2]; a.textContent = m[1];
      if (!m[2].startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener"; }
      p.append(a);
      last = re.lastIndex;
    }
    p.append(line.slice(last));
    footer.appendChild(p);
  }
  footer.hidden = !footer.childNodes.length;
}
