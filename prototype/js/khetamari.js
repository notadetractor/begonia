// ============================================================
// KHETAMARI DENTMACY — a minigame on Bill's monitor (Minigames icon).
//
// Khet helps Bill clean: she rolls around, and things smaller than her
// ball stick to it, so the ball keeps getting bigger (like Katamari).
// Reach the goal size before time runs out to clear the level.
// Levels, items and sizes are in js/config.js under khetamari; the art
// paths are in js/assets.js under khetamari.
//
// Controls: arrow keys or WASD, or hold the mouse / a finger on the game.
// ============================================================

(function () {
  const VIEW_W = 320, VIEW_H = 200;   // the game draws at this size, then scales up

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn(`Khetamari: couldn't load ${src}`); resolve(null); };
      img.src = src;
    });
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;

  class Khetamari {
    destroy() { this.destroyed = true; }

    constructor(body, { assets, config, playSound, onMenu }) {
      this.onMenu = onMenu;
      this.art = assets.khetamari;
      this.scene = assets.scene;
      this.cfg = config;
      this.playSound = playSound || (() => {});
      this.mode = "title";
      this.levelIndex = 0;
      this.keys = new Set();
      this.pointer = null;

      body.classList.add("khet-body");
      this.box = el("div", "khet-box");
      this.canvas = el("canvas", "khet-canvas");
      this.canvas.width = VIEW_W;
      this.canvas.height = VIEW_H;
      this.canvas.tabIndex = 0;
      this.canvas.setAttribute("role", "img");
      this.canvas.setAttribute("aria-label", "Khetamari Dentmacy. Use the arrow keys or WASD to roll Khet around.");
      this.ctx = this.canvas.getContext("2d");
      this.panel = el("div", "khet-panel");
      this.box.append(this.canvas, this.panel);
      body.appendChild(this.box);

      this.bindInput();
      // Refit whenever the window opens or is resized.
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.box);
      this.ready = this.load().then(() => { this.showTitle(); this.resize(); });
      let last = 0;
      const frame = (now) => {
        if (this.destroyed) return;
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now;
        // Only runs while the window is open and showing.
        if (this.canvas.isConnected && this.canvas.offsetParent !== null) {
          if (this.mode === "play") this.update(dt);
          this.draw();
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    async load() {
      const a = this.art;
      const [rollRight, rollVert] = await Promise.all([a.rollRight, a.rollVert].map(loadImage));
      this.sprites = { rollRight, rollVert };
      // Every picture any level uses, loaded once.
      const files = new Set();
      for (const lv of this.cfg.levels) {
        if (lv.background && lv.background !== "room") files.add(lv.background);
        for (const b of lv.banners || []) files.add(b);
        for (const it of lv.items) files.add(it.file);
      }
      const roomLayers = this.scene.layers.filter((l) => !l.bill).map((l) => l.file || l);
      for (const f of roomLayers) files.add(f);
      const list = [...files];
      const imgs = await Promise.all(list.map(loadImage));
      this.images = Object.fromEntries(list.map((f, i) => [f, imgs[i]]));
      // Bill's room, flattened into one picture (for the office level).
      const c = document.createElement("canvas");
      c.width = this.scene.width;
      c.height = this.scene.height;
      const cx = c.getContext("2d");
      for (const f of roomLayers) if (this.images[f]) cx.drawImage(this.images[f], 0, 0);
      this.images.room = c;
    }

    bindInput() {
      const keyMap = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowUp: "u", w: "u", W: "u", ArrowDown: "d", s: "d", S: "d" };
      window.addEventListener("keydown", (e) => {
        if (this.mode !== "play" || !keyMap[e.key]) return;
        if (document.activeElement !== this.canvas) return;
        this.keys.add(keyMap[e.key]);
        e.preventDefault();
      });
      window.addEventListener("keyup", (e) => { if (keyMap[e.key]) this.keys.delete(keyMap[e.key]); });
      this.canvas.addEventListener("blur", () => this.keys.clear());
      const toView = (e) => {
        const r = this.canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * VIEW_W, y: ((e.clientY - r.top) / r.height) * VIEW_H };
      };
      this.canvas.addEventListener("pointerdown", (e) => {
        this.canvas.focus();
        this.canvas.setPointerCapture(e.pointerId);
        this.pointer = toView(e);
      });
      this.canvas.addEventListener("pointermove", (e) => { if (this.pointer) this.pointer = toView(e); });
      const up = () => { this.pointer = null; };
      this.canvas.addEventListener("pointerup", up);
      this.canvas.addEventListener("pointercancel", up);
    }

    // Biggest whole-number scale that fits, so pixels stay crisp.
    // Uses the box's layout size: the monitor is zoomed to fit the screen,
    // and on-screen sizes would count that zoom twice.
    resize() {
      const w = this.box.clientWidth, h = this.box.clientHeight;
      if (!w || !h) return;
      const fit = Math.min(w / VIEW_W, h / VIEW_H);
      const k = fit >= 1 ? Math.floor(fit) : fit;
      this.canvas.style.width = `${Math.round(VIEW_W * k)}px`;
      this.canvas.style.height = `${Math.round(VIEW_H * k)}px`;
    }

    // ---------- screens ----------
    setPanel(title, lines, button, onClick) {
      this.panel.replaceChildren();
      this.panel.hidden = false;
      this.panel.appendChild(el("h2", "khet-title", title));
      for (const line of lines) this.panel.appendChild(el("p", "khet-text", line));
      if (button) {
        const b = el("button", "btn khet-btn", button);
        b.type = "button";
        b.addEventListener("click", onClick);
        this.panel.appendChild(b);
        setTimeout(() => b.focus(), 0);
      }
    }

    showTitle() {
      this.mode = "title";
      this.setPanel(this.cfg.title, this.cfg.intro, "START", () => { this.levelIndex = 0; this.startLevel(); });
      if (this.onMenu) {
        const b = el("button", "btn khet-btn", "MENU");
        b.type = "button";
        b.addEventListener("click", () => this.onMenu());
        this.panel.appendChild(b);
      }
    }

    startLevel() {
      const lv = this.cfg.levels[this.levelIndex];
      this.level = lv;
      this.buildWorld(lv);
      this.mode = "play";
      this.panel.hidden = true;
      this.keys.clear();
      this.canvas.focus();
    }

    endLevel(won) {
      this.mode = won ? "clear" : "fail";
      const lv = this.level;
      const last = this.levelIndex >= this.cfg.levels.length - 1;
      if (won) {
        this.playSound(this.cfg.clearSound);
        if (last) {
          this.setPanel(this.cfg.winTitle, [this.cfg.winText, `Final size: ${Math.round(this.p.r)} cm`], "PLAY AGAIN", () => this.showTitle());
        } else {
          this.setPanel(`${lv.name}: cleared!`, [`The pile reached ${Math.round(this.p.r)} cm.`, `Next: ${this.cfg.levels[this.levelIndex + 1].name}`], "NEXT LEVEL", () => { this.levelIndex++; this.startLevel(); });
        }
      } else {
        this.setPanel("Time's up!", [`The pile only reached ${Math.round(this.p.r)} of ${lv.goal} cm.`], "TRY AGAIN", () => this.startLevel());
      }
    }

    // ---------- the world ----------
    buildWorld(lv) {
      const bg = lv.background === "room" ? this.images.room : this.images[lv.background];
      this.bg = bg;
      this.worldW = lv.worldWidth || (bg ? bg.width * lv.backgroundScale : 640);
      this.worldH = lv.worldHeight || (bg ? bg.height * lv.backgroundScale : 400);
      this.stars = [];
      if (lv.stars) {
        for (let i = 0; i < lv.stars; i++) this.stars.push({ x: Math.random() * this.worldW, y: Math.random() * this.worldH, b: Math.random() < 0.15 });
      }
      this.p = { x: this.worldW / 2, y: this.worldH / 2, vx: 0, vy: 0, r: lv.startSize, face: "right", dir: "side", bump: 0, roll: 0, rolled: 0, stuck: [] };
      this.zoom = this.targetZoom();
      this.timeLeft = lv.seconds;

      // Scatter items. Each item type has a size range (in cm, same as Khet).
      // Smaller ones are more common, so there's always something to pick up.
      this.items = [];
      for (const def of lv.items) {
        const img = this.images[def.file];
        if (!img) continue;
        for (let n = 0; n < def.count; n++) {
          const size = def.min + (def.max - def.min) * Math.pow(Math.random(), 1.6);
          const src = def.crop || [0, 0, img.width, img.height];
          const scale = (size * 2) / Math.max(src[2], src[3]);
          let x, y, tries = 0;
          do {
            x = size + Math.random() * (this.worldW - size * 2);
            y = size + Math.random() * (this.worldH - size * 2);
            tries++;
          } while (tries < 30 && (Math.hypot(x - this.p.x, y - this.p.y) < this.p.r * 4 ||
                   this.items.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + size) * 0.9)));
          this.items.push({ img, src, x, y, r: size, w: src[2] * scale, h: src[3] * scale, flip: Math.random() < 0.5 });
        }
      }
    }

    targetZoom() {
      // Khet stays about the same size on screen; the world zooms out as she grows.
      return clamp((VIEW_H * this.cfg.khetScreenSize) / this.p.r, 0.2, 2);
    }

    update(dt) {
      const p = this.p, lv = this.level;
      this.timeLeft -= dt;
      // Input: keys, or steer toward the pointer.
      let ax = 0, ay = 0;
      if (this.keys.has("l")) ax -= 1;
      if (this.keys.has("r")) ax += 1;
      if (this.keys.has("u")) ay -= 1;
      if (this.keys.has("d")) ay += 1;
      if (this.pointer) {
        const sx = (p.x - this.camX) * this.zoom + VIEW_W / 2;
        const sy = (p.y - this.camY) * this.zoom + VIEW_H / 2;
        const dx = this.pointer.x - sx, dy = this.pointer.y - sy;
        const d = Math.hypot(dx, dy);
        if (d > 4) { ax = dx / d; ay = dy / d; }
      }
      const len = Math.hypot(ax, ay) || 1;
      // Speed grows with size, so big Khet still feels fast.
      const speed = this.cfg.speed * (0.6 + p.r / 10);
      p.vx += (ax / len) * speed * 4 * dt;
      p.vy += (ay / len) * speed * 4 * dt;
      const drag = Math.pow(0.04, dt);
      p.vx *= drag;
      p.vy *= drag;
      const v = Math.hypot(p.vx, p.vy);
      if (v > speed) { p.vx *= speed / v; p.vy *= speed / v; }
      p.x = clamp(p.x + p.vx * dt, p.r, this.worldW - p.r);
      p.y = clamp(p.y + p.vy * dt, p.r, this.worldH - p.r);
      if (Math.abs(p.vx) > 2) p.face = p.vx < 0 ? "left" : "right";
      p.roll += (p.vx / Math.max(4, p.r)) * dt;
      p.bump = Math.max(0, p.bump - dt);
      // Rolling: which way she's going, and how far (for the animation).
      if (v > 2) p.dir = Math.abs(p.vx) >= Math.abs(p.vy) ? "side" : (p.vy > 0 ? "down" : "up");
      p.rolled += v * dt;

      // Roll up what's small enough; bump off what isn't.
      const canPick = p.r * this.cfg.pickUpRatio;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d > p.r + it.r * 0.7) continue;
        if (it.r <= canPick) {
          this.items.splice(i, 1);
          p.r = Math.sqrt(p.r * p.r + this.cfg.growth * it.r * it.r);
          p.bump = 0.25;
          // It sticks to Khet at a random spot.
          p.stuck.push({ it, a: Math.random() * Math.PI * 2 - p.roll });
          if (p.stuck.length > 40) p.stuck.shift();
        } else if (d < p.r + it.r * 0.6) {
          const nx = (p.x - it.x) / (d || 1), ny = (p.y - it.y) / (d || 1);
          p.x = clamp(it.x + nx * (p.r + it.r * 0.6), p.r, this.worldW - p.r);
          p.y = clamp(it.y + ny * (p.r + it.r * 0.6), p.r, this.worldH - p.r);
          p.vx = nx * 40;
          p.vy = ny * 40;
        }
      }

      this.zoom += (this.targetZoom() - this.zoom) * Math.min(1, dt * 2);
      if (p.r >= lv.goal) this.endLevel(true);
      else if (this.timeLeft <= 0) { this.timeLeft = 0; this.endLevel(false); }
    }

    // ---------- drawing ----------
    draw() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = (this.level && this.level.fill) || "#07050a";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (!this.p) { this.drawTitleArt(); return; }
      const p = this.p, z = this.zoom;
      // Camera follows Khet, but doesn't show past the edges when it can help it.
      const halfW = VIEW_W / 2 / z, halfH = VIEW_H / 2 / z;
      this.camX = this.worldW > halfW * 2 ? clamp(p.x, halfW, this.worldW - halfW) : this.worldW / 2;
      this.camY = this.worldH > halfH * 2 ? clamp(p.y, halfH, this.worldH - halfH) : this.worldH / 2;
      ctx.setTransform(z, 0, 0, z, VIEW_W / 2 - this.camX * z, VIEW_H / 2 - this.camY * z);

      const lv = this.level;
      for (const s of this.stars) {
        ctx.fillStyle = s.b ? "#ffe9a8" : "#7d86c7";
        ctx.fillRect(s.x, s.y, s.b ? 2 : 1, s.b ? 2 : 1);
      }
      if (this.bg) {
        const w = this.bg.width * lv.backgroundScale, h = this.bg.height * lv.backgroundScale;
        ctx.drawImage(this.bg, (this.worldW - w) / 2, (this.worldH - h) / 2, w, h);
      }
      for (const b of lv.banners || []) {
        const img = this.images[b.file || b];
        if (!img) continue;
        const s = lv.bannerScale || 3;
        const i = (lv.banners || []).indexOf(b);
        const totalW = (lv.banners || []).reduce((sum, f) => sum + ((this.images[f.file || f] || {}).width || 0) * s, 0);
        let x = (this.worldW - totalW) / 2;
        for (let j = 0; j < i; j++) x += ((this.images[lv.banners[j]] || {}).width || 0) * s;
        ctx.drawImage(img, x, (this.worldH - img.height * s) / 2, img.width * s, img.height * s);
      }
      // Edge of the level.
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2 / z;
      ctx.strokeRect(0, 0, this.worldW, this.worldH);

      const pickable = p.r * this.cfg.pickUpRatio;
      for (const it of this.items) this.drawItem(ctx, it, it.x, it.y, 0, it.r <= pickable ? 1 : 0.85);

      // Stuck items: the ones on her far side first, then Khet, then the near side.
      const stuck = p.stuck.map((s) => ({ s, a: s.a + p.roll }));
      const ring = p.r * 0.85;
      for (const { s, a } of stuck) if (Math.sin(a) < 0) this.drawItem(ctx, s.it, p.x + Math.cos(a) * ring, p.y + Math.sin(a) * ring * 0.8, a, 1, 0.8);
      this.drawKhet(ctx, p);
      for (const { s, a } of stuck) if (Math.sin(a) >= 0) this.drawItem(ctx, s.it, p.x + Math.cos(a) * ring, p.y + Math.sin(a) * ring * 0.8, a, 1, 0.8);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawHud(ctx);
    }

    drawItem(ctx, it, x, y, angle, alpha, shrink = 1) {
      const w = it.w * shrink, h = it.h * shrink;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle * 0.5);
      if (it.flip) ctx.scale(-1, 1);
      ctx.drawImage(it.img, it.src[0], it.src[1], it.src[2], it.src[3], -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    drawHud(ctx) {
      const p = this.p, lv = this.level;
      ctx.fillStyle = "rgba(7,5,10,0.75)";
      ctx.fillRect(0, 0, VIEW_W, 13);
      ctx.fillStyle = "#fff";
      ctx.font = "10px PixelMplus10, monospace";
      ctx.textBaseline = "top";
      ctx.fillText(lv.name.toUpperCase(), 4, 2);
      const t = fmtTime(Math.ceil(this.timeLeft));
      ctx.fillStyle = this.timeLeft < 10 ? "#ff6b6b" : "#fff";
      ctx.fillText(t, VIEW_W / 2 - ctx.measureText(t).width / 2, 2);
      ctx.fillStyle = "#fff";
      const size = `${Math.floor(p.r)} / ${lv.goal} cm`;
      ctx.fillText(size, VIEW_W - 4 - ctx.measureText(size).width, 2);
      // Progress bar along the bottom.
      const f = clamp((p.r - lv.startSize) / (lv.goal - lv.startSize), 0, 1);
      ctx.fillStyle = "rgba(7,5,10,0.75)";
      ctx.fillRect(0, VIEW_H - 4, VIEW_W, 4);
      ctx.fillStyle = "#ffd23f";
      ctx.fillRect(0, VIEW_H - 3, Math.round(VIEW_W * f), 2);
    }

    // Khet: a rolling ball. One quarter turn per frame, as far as a quarter
    // of the way around her. A little hop when something sticks.
    drawKhet(ctx, p) {
      const side = p.dir === "side";
      const sheet = side ? this.sprites.rollRight : this.sprites.rollVert;
      if (!sheet) return;
      const fs = this.art.frameSize;
      const frames = Math.round(sheet.width / fs);
      let f = Math.floor(p.rolled / Math.max(1, (Math.PI * p.r) / 2)) % frames;
      if (p.dir === "up") f = (frames - f) % frames;
      const hop = p.bump > 0 ? -Math.sin((p.bump / 0.25) * Math.PI) * p.r * 0.15 : 0;
      const d = p.r * 2.1;
      ctx.save();
      ctx.translate(p.x, p.y + hop);
      if (side && p.face === "left") ctx.scale(-1, 1);
      ctx.drawImage(sheet, f * fs, 0, fs, fs, -d / 2, -d / 2, d, d);
      ctx.restore();
    }

    drawTitleArt() {
      const s = this.sprites && this.sprites.rollRight;
      if (!s) return;
      const ctx = this.ctx;
      const t = performance.now() / 1000;
      const fs = this.art.frameSize;
      const f = Math.floor(t * 4) % Math.round(s.width / fs);
      ctx.drawImage(s, f * fs, 0, fs, fs, VIEW_W / 2 - fs / 2, 18 + Math.round(Math.sin(t * 3) * 3), fs, fs);
    }
  }

  window.Khetamari = Khetamari;
})();
