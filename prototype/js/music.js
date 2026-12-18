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
    this.button.textContent = this.muted ? "MUSIC OFF" : "MUSIC ON";
    this.button.setAttribute("aria-pressed", this.muted ? "false" : "true");
    this.button.hidden = !this.cfg.enabled;
  }
}

// Fills the footer from config. [text](https://address) becomes a link.
function renderCredits(footer, lines) {
  if (!footer) return;
  footer.replaceChildren();
  for (const line of lines || []) {
    const p = document.createElement("p");
    const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
    let last = 0, m;
    while ((m = re.exec(line))) {
      p.append(line.slice(last, m.index));
      const a = document.createElement("a");
      a.href = m[2]; a.textContent = m[1]; a.target = "_blank"; a.rel = "noopener";
      p.append(a);
      last = re.lastIndex;
    }
    p.append(line.slice(last));
    footer.appendChild(p);
  }
  footer.hidden = !footer.childNodes.length;
}
