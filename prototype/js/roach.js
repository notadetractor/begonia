// ============================================================
// ROACH ENDURERS — a minigame on Bill's monitor (Minigames icon).
//
// A Vampire Survivors-style game: Bill floats around one of his
// backgrounds (picked at random) while roaches swarm him. He attacks on
// his own: move to stay alive, pick up the drops, choose an upgrade at
// each level. Survive until the clock runs out.
//
// Settings are in js/config.js under roachEndurers. The roaches, spit and
// drops are simple placeholder pixels drawn in code until the artist
// makes real ones.
//
// Controls: arrow keys or WASD, or hold the mouse / a finger on the game.
// Esc or P pauses. 1, 2, 3 pick an upgrade.
// ============================================================

(function () {
  const VIEW_W = 320, VIEW_H = 200;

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
      img.onerror = () => { console.warn(`Roach Endurers: couldn't load ${src}`); resolve(null); };
      img.src = src;
    });
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const rand = (a, b) => a + Math.random() * (b - a);

  // Placeholder pixel art, drawn once into little canvases.
  // Each string row is one pixel row; letters pick colors.
  function pixelSprite(rows, colors) {
    const c = document.createElement("canvas");
    c.width = rows[0].length;
    c.height = rows.length;
    const ctx = c.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (colors[ch]) { ctx.fillStyle = colors[ch]; ctx.fillRect(x, y, 1, 1); }
    }));
    return c;
  }
  const ROACH_COLORS = { b: "#5a3018", r: "#9a5228", h: "#e0a060", l: "#3a1e10" };
  const ROACH_FRAMES = [
    pixelSprite([
      "l..l..l..",
      ".bbbbbbr.",
      "brrhrrrbb",
      ".bbbbbbr.",
      "..l..l..l",
    ], ROACH_COLORS),
    pixelSprite([
      "..l..l..l",
      ".bbbbbbr.",
      "brrhrrrbb",
      ".bbbbbbr.",
      "l..l..l..",
    ], ROACH_COLORS),
  ];
  const GEM = pixelSprite([".c.", "cwc", ".c."], { c: "#4fd1ff", w: "#e8fbff" });
  const SPIT = pixelSprite([".g.", "gwg", ".g."], { g: "#9be35b", w: "#e9ffd6" });
  const SNOT = pixelSprite(["ww", "ww"], { w: "#eef6d0" });

  class RoachEndurers {
    constructor(body, { assets, config, playSound, onMenu }) {
      this.assets = assets;
      this.cfg = config;
      this.playSound = playSound || (() => {});
      this.onMenu = onMenu;
      this.mode = "title";
      this.keys = new Set();
      this.pointer = null;
      this.destroyed = false;

      body.classList.add("khet-body");
      this.box = el("div", "khet-box");
      this.canvas = el("canvas", "khet-canvas");
      this.canvas.width = VIEW_W;
      this.canvas.height = VIEW_H;
      this.canvas.tabIndex = 0;
      this.canvas.setAttribute("role", "img");
      this.canvas.setAttribute("aria-label", "Roach Endurers. Move Bill with the arrow keys or WASD; he attacks on his own.");
      this.ctx = this.canvas.getContext("2d");
      this.panel = el("div", "khet-panel");
      this.box.append(this.canvas, this.panel);
      body.appendChild(this.box);

      this.bindInput();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.box);
      this.load().then(() => { this.showTitle(); this.resize(); });
      let last = 0;
      const frame = (now) => {
        if (this.destroyed) return;
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now;
        if (this.canvas.isConnected && this.canvas.offsetParent !== null) {
          if (this.mode === "play") this.update(dt);
          this.draw();
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    destroy() { this.destroyed = true; }

    async load() {
      const a = this.assets;
      const faces = this.cfg.faces;
      const files = new Set([...Object.values(faces), this.cfg.body, ...this.cfg.roach.sprites, ...this.cfg.bigRoach.sprites]);
      const banners = ["assets/backgrounds/monitor/banner-night-L.png", "assets/backgrounds/monitor/banner-night-R.png"];
      for (const bg of this.cfg.backgrounds) if (bg.image && bg.image !== "room" && bg.image !== "galaxy") files.add(bg.image);
      for (const b of banners) files.add(b);
      const roomLayers = a.scene.layers.filter((l) => !l.bill).map((l) => l.file || l);
      for (const f of roomLayers) files.add(f);
      const list = [...files];
      const imgs = await Promise.all(list.map(loadImage));
      this.images = Object.fromEntries(list.map((f, i) => [f, imgs[i]]));
      const c = document.createElement("canvas");
      c.width = a.scene.width;
      c.height = a.scene.height;
      const cx = c.getContext("2d");
      for (const f of roomLayers) if (this.images[f]) cx.drawImage(this.images[f], 0, 0);
      this.images.room = c;
      // Galaxy: the two banana banners side by side.
      const [L, R] = banners.map((f) => this.images[f]);
      if (L && R) {
        const g = document.createElement("canvas");
        g.width = L.width + R.width;
        g.height = Math.max(L.height, R.height);
        const gx = g.getContext("2d");
        gx.drawImage(L, 0, 0);
        gx.drawImage(R, L.width, 0);
        this.images.galaxy = g;
      }
    }

    bindInput() {
      const keyMap = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowUp: "u", w: "u", W: "u", ArrowDown: "d", s: "d", S: "d" };
      window.addEventListener("keydown", (e) => {
        if (this.destroyed || !this.box.contains(document.activeElement)) return;
        if (this.mode === "levelup" && ["1", "2", "3"].includes(e.key)) {
          const b = this.panel.querySelectorAll(".roach-choice")[+e.key - 1];
          if (b) { b.click(); e.preventDefault(); }
          return;
        }
        if ((e.key === "Escape" || e.key === "p" || e.key === "P") && (this.mode === "play" || this.mode === "pause")) {
          this.mode === "play" ? this.pause() : this.resume();
          e.preventDefault();
          return;
        }
        if (this.mode !== "play" || !keyMap[e.key]) return;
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

    // Biggest whole-number scale that fits (layout size, not on-screen size).
    resize() {
      const w = this.box.clientWidth, h = this.box.clientHeight;
      if (!w || !h) return;
      const fit = Math.min(w / VIEW_W, h / VIEW_H);
      const k = fit >= 1 ? Math.floor(fit) : fit;
      this.canvas.style.width = `${Math.round(VIEW_W * k)}px`;
      this.canvas.style.height = `${Math.round(VIEW_H * k)}px`;
    }

    // ---------- screens ----------
    setPanel(title, lines, buttons) {
      this.panel.replaceChildren();
      this.panel.hidden = false;
      if (title) this.panel.appendChild(el("h2", "khet-title", title));
      for (const line of lines) this.panel.appendChild(el("p", "khet-text", line));
      const row = el("div", "roach-buttons");
      buttons.forEach(([label, onClick, cls]) => {
        const b = el("button", `btn khet-btn ${cls || ""}`, label);
        b.type = "button";
        b.addEventListener("click", onClick);
        row.appendChild(b);
      });
      this.panel.appendChild(row);
      const first = row.querySelector("button");
      if (first) setTimeout(() => first.focus(), 0);
    }

    menuButton() { return this.onMenu ? [["MENU", () => this.onMenu()]] : []; }

    showTitle() {
      this.mode = "title";
      this.p = null;
      this.setPanel(this.cfg.title, this.cfg.intro, [["START", () => this.start()], ...this.menuButton()]);
    }

    pause() {
      this.mode = "pause";
      this.keys.clear();
      this.setPanel("Paused", [`Survived ${fmt(this.time)} · ${this.kills} ${this.cfg.killWord}`], [["RESUME", () => this.resume()], ["QUIT", () => this.showTitle()]]);
    }

    resume() {
      this.mode = "play";
      this.panel.hidden = true;
      this.canvas.focus();
    }

    start() {
      const c = this.cfg;
      // A random background each run.
      this.bg = c.backgrounds[Math.floor(Math.random() * c.backgrounds.length)];
      const img = this.images[this.bg.image];
      this.bgImg = img;
      const [tx, ty] = this.bg.tiles || [3, 3];
      this.worldW = img ? img.width * tx : 900;
      this.worldH = img ? img.height * ty : 700;
      this.stars = [];
      for (let i = 0; i < (this.bg.stars || 0); i++) this.stars.push({ x: Math.random() * this.worldW, y: Math.random() * this.worldH, b: Math.random() < 0.15 });

      this.p = { x: this.worldW / 2, y: this.worldH / 2, hp: c.player.hp, maxHp: c.player.hp, speed: c.player.speed, face: "neutral", hurt: 0, flip: false };
      this.stats = { spitDamage: c.spit.damage, spitEvery: c.spit.every, spitCount: 1, cough: 0, snort: 0, magnet: c.player.magnet };
      this.levels = {};
      this.enemies = [];
      this.shots = [];
      this.gems = [];
      this.floaters = [];
      this.time = 0;
      this.kills = 0;
      this.xp = 0;
      this.level = 1;
      this.nextXp = c.xpToLevel(1);
      this.spitTimer = 0.5;
      this.snortTimer = 2;
      this.coughTimer = 0;
      this.spawnTimer = 0;
      this.mode = "play";
      this.panel.hidden = true;
      this.keys.clear();
      this.canvas.focus();
    }

    end(won) {
      this.mode = won ? "won" : "lost";
      this.keys.clear();
      const c = this.cfg;
      const lines = [`Survived ${fmt(this.time)} · ${this.kills} ${this.cfg.killWord} · level ${this.level}`];
      this.setPanel(won ? c.winTitle : c.loseTitle, [won ? c.winText : c.loseText, ...lines], [["PLAY AGAIN", () => this.start()], ...this.menuButton()]);
    }

    // ---------- level ups ----------
    levelUp() {
      this.mode = "levelup";
      this.keys.clear();
      this.p.face = "grin";
      const pool = this.cfg.upgrades.filter((u) => (this.levels[u.id] || 0) < u.max);
      const picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      if (!picks.length) { this.mode = "play"; return; }
      this.panel.replaceChildren();
      this.panel.hidden = false;
      const row = el("div", "roach-choices");
      picks.forEach((u, i) => {
        const lvl = (this.levels[u.id] || 0) + 1;
        const b = el("button", "btn roach-choice");
        b.type = "button";
        // Name, then one little up arrow per level it will be at.
        const name = el("span", "roach-choice-name", u.name);
        const arrows = el("span", "roach-arrows");
        arrows.setAttribute("aria-label", `level ${lvl}`);
        for (let n = 0; n < lvl; n++) arrows.appendChild(el("span", "roach-arrow"));
        name.appendChild(arrows);
        b.append(name, el("span", "roach-choice-text", u.text));
        b.addEventListener("click", () => {
          this.levels[u.id] = lvl;
          this.apply(u.id);
          this.panel.hidden = true;
          this.mode = "play";
          this.p.face = "neutral";
          this.canvas.focus();
        });
        row.appendChild(b);
      });
      this.panel.appendChild(row);
      setTimeout(() => row.querySelector("button").focus(), 0);
    }

    apply(id) {
      const s = this.stats, p = this.p;
      if (id === "spitDamage") s.spitDamage *= 1.3;
      if (id === "spitRate") s.spitEvery *= 0.82;
      if (id === "spitCount") s.spitCount += 1;
      if (id === "cough") s.cough += 1;
      if (id === "snort") s.snort += 1;
      if (id === "speed") p.speed *= 1.12;
      if (id === "hp") { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 40); }
      if (id === "magnet") s.magnet *= 1.5;
    }

    // ---------- the game ----------
    update(dt) {
      const c = this.cfg, p = this.p, s = this.stats;
      this.time += dt;
      if (this.time >= c.seconds) { this.end(true); return; }

      // Move Bill.
      let ax = 0, ay = 0;
      if (this.keys.has("l")) ax -= 1;
      if (this.keys.has("r")) ax += 1;
      if (this.keys.has("u")) ay -= 1;
      if (this.keys.has("d")) ay += 1;
      if (this.pointer) {
        const dx = this.pointer.x - (p.x - this.camX), dy = this.pointer.y - (p.y - this.camY);
        const d = Math.hypot(dx, dy);
        if (d > 4) { ax = dx / d; ay = dy / d; }
      }
      const len = Math.hypot(ax, ay);
      if (len) {
        p.x = clamp(p.x + (ax / len) * p.speed * dt, 12, this.worldW - 12);
        p.y = clamp(p.y + (ay / len) * p.speed * dt, 16, this.worldH - 16);
        if (ax) p.flip = ax < 0;
      }
      p.hurt = Math.max(0, p.hurt - dt);

      // Spawn roaches just off screen. More over time; big ones later.
      const phase = this.time / c.seconds;
      const rate = c.spawn.startPerSecond + (c.spawn.endPerSecond - c.spawn.startPerSecond) * phase;
      this.spawnTimer -= dt;
      while (this.spawnTimer <= 0 && this.enemies.length < c.spawn.max) {
        this.spawnTimer += 1 / rate;
        const big = this.time > c.bigRoach.after && Math.random() < c.bigRoach.chance;
        this.spawn(big);
      }
      // Swarms: a ring of roaches all at once.
      for (const at of c.swarms) {
        if (this.time >= at && !this["swarm" + at]) {
          this["swarm" + at] = true;
          for (let i = 0; i < c.swarmSize; i++) this.spawn(false, (i / c.swarmSize) * Math.PI * 2);
          this.floaters.push({ text: "SWARM!", x: p.x, y: p.y - 30, t: 1.5, color: "#ff6b6b" });
        }
      }

      // Roaches chase Bill.
      for (const e of this.enemies) {
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;
        e.flip = dx < 0;
        e.anim += dt * 8;
        e.hit = Math.max(0, e.hit - dt);
        if (d < e.r + 12 && p.hurt <= 0) {
          p.hp -= e.damage;
          p.hurt = 0.5;
          p.face = "angry";
          if (p.hp <= 0) { p.hp = 0; this.end(false); return; }
        }
      }
      if (p.hurt <= 0 && p.face === "angry") p.face = p.hp < p.maxHp * 0.3 ? "raging" : "neutral";

      // Spit: at the nearest roaches.
      this.spitTimer -= dt;
      if (this.spitTimer <= 0 && this.enemies.length) {
        this.spitTimer = s.spitEvery;
        const near = [...this.enemies].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
        for (let i = 0; i < s.spitCount; i++) {
          const t = near[i % near.length];
          const a = Math.atan2(t.y - p.y, t.x - p.x) + (i >= near.length ? rand(-0.3, 0.3) : 0);
          this.shots.push({ x: p.x, y: p.y + 4, vx: Math.cos(a) * c.spit.speed, vy: Math.sin(a) * c.spit.speed, dmg: s.spitDamage, life: 1.4, img: SPIT, pierce: 1 });
        }
      }
      // Snort: a ring of snot in every direction.
      if (s.snort) {
        this.snortTimer -= dt;
        if (this.snortTimer <= 0) {
          this.snortTimer = Math.max(1.2, c.snort.every - s.snort * 0.3);
          const n = c.snort.count + s.snort * 2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            this.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * c.snort.speed, vy: Math.sin(a) * c.snort.speed, dmg: c.snort.damage * (1 + s.snort * 0.25), life: 0.7, img: SNOT, pierce: 3 });
          }
        }
      }
      // Cough cloud: hurts everything close to Bill, a few times a second.
      if (s.cough) {
        this.coughTimer -= dt;
        if (this.coughTimer <= 0) {
          this.coughTimer = 0.4;
          const r = c.cough.radius + s.cough * 6;
          for (const e of this.enemies) if (Math.hypot(e.x - p.x, e.y - p.y) < r + e.r) this.damage(e, c.cough.damage * (1 + s.cough * 0.3));
        }
      }

      // Shots fly and hit.
      for (const sh of this.shots) {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.life -= dt;
        for (const e of this.enemies) {
          if (sh.pierce <= 0 || e.dead) continue;
          if (Math.abs(e.x - sh.x) < e.r + 2 && Math.abs(e.y - sh.y) < e.r + 2) {
            this.damage(e, sh.dmg);
            sh.pierce--;
          }
        }
      }
      this.shots = this.shots.filter((sh) => sh.life > 0 && sh.pierce > 0);
      this.enemies = this.enemies.filter((e) => !e.dead);

      // Drops: pulled in when close, then collected.
      for (const g of this.gems) {
        const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
        if (d < s.magnet) { g.x += (dx / d) * 160 * dt; g.y += (dy / d) * 160 * dt; }
        if (d < 10) {
          g.taken = true;
          this.xp += g.xp;
        }
      }
      this.gems = this.gems.filter((g) => !g.taken);
      for (const f of this.floaters) { f.t -= dt; f.y -= 12 * dt; }
      this.floaters = this.floaters.filter((f) => f.t > 0);
      if (this.xp >= this.nextXp) {
        this.xp -= this.nextXp;
        this.level++;
        this.nextXp = c.xpToLevel(this.level);
        this.levelUp();
      }
    }

    spawn(big, angle) {
      const c = this.cfg, p = this.p;
      const a = angle ?? Math.random() * Math.PI * 2;
      const dist = Math.hypot(VIEW_W, VIEW_H) / 2 + 12;
      const x = clamp(p.x + Math.cos(a) * dist, 4, this.worldW - 4);
      const y = clamp(p.y + Math.sin(a) * dist, 4, this.worldH - 4);
      const def = big ? c.bigRoach : c.roach;
      const toughen = 1 + (this.time / c.seconds) * c.roach.toughenOverTime;
      // Each one is a random trinket from the list (js/config.js).
      const img = this.images[def.sprites[Math.floor(Math.random() * def.sprites.length)]];
      const r = img ? Math.max(3, Math.round(Math.max(img.width, img.height) / 2) - 2) : 4;
      this.enemies.push({ x, y, r, img, hp: def.hp * toughen, speed: rand(def.speedMin, def.speedMax), damage: def.damage, xp: def.xp, anim: Math.random() * 2, hit: 0, flip: false });
    }

    damage(e, amount) {
      e.hp -= amount;
      e.hit = 0.1;
      if (e.hp <= 0 && !e.dead) {
        e.dead = true;
        this.kills++;
        this.gems.push({ x: e.x, y: e.y, xp: e.xp });
      }
    }

    // ---------- drawing (1 game pixel = 1 canvas pixel: always crisp) ----------
    draw() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = (this.bg && this.bg.fill) || "#07050a";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (!this.p) { this.drawTitleArt(); return; }
      const p = this.p;
      this.camX = Math.round(this.worldW > VIEW_W ? clamp(p.x - VIEW_W / 2, 0, this.worldW - VIEW_W) : (this.worldW - VIEW_W) / 2);
      this.camY = Math.round(this.worldH > VIEW_H ? clamp(p.y - VIEW_H / 2, 0, this.worldH - VIEW_H) : (this.worldH - VIEW_H) / 2);
      ctx.translate(-this.camX, -this.camY);

      // The background, repeated and mirrored so the edges meet.
      if (this.bgImg) {
        const iw = this.bgImg.width, ih = this.bgImg.height;
        const [tx, ty] = this.bg.tiles || [3, 3];
        for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
          const x = i * iw, y = j * ih;
          if (x + iw < this.camX || x > this.camX + VIEW_W || y + ih < this.camY || y > this.camY + VIEW_H) continue;
          ctx.save();
          const m = this.bg.mirror !== false;
          ctx.translate(x + (m && i % 2 ? iw : 0), y + (m && j % 2 ? ih : 0));
          ctx.scale(m && i % 2 ? -1 : 1, m && j % 2 ? -1 : 1);
          ctx.drawImage(this.bgImg, 0, 0);
          ctx.restore();
        }
      }
      // Stars twinkle on top of the galaxy's empty space.
      if (this.bg.image === "galaxy") for (const st of this.stars) {
        ctx.fillStyle = st.b ? "#ffe9a8" : "#7d86c7";
        ctx.fillRect(Math.round(st.x), Math.round(st.y), 1, 1);
      }

      // Cough cloud.
      if (this.stats.cough) {
        const r = this.cfg.cough.radius + this.stats.cough * 6;
        ctx.fillStyle = "rgba(180, 200, 120, 0.18)";
        ctx.beginPath();
        ctx.arc(Math.round(p.x), Math.round(p.y), r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const g of this.gems) ctx.drawImage(GEM, Math.round(g.x) - 1, Math.round(g.y) - 1);
      for (const e of this.enemies) {
        const img = e.img || ROACH_FRAMES[Math.floor(e.anim) % 2];
        const bob = Math.floor(e.anim) % 2;   // a little hop as they chase
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y) - bob);
        if (e.flip) ctx.scale(-1, 1);
        if (e.hit > 0) ctx.globalAlpha = 0.5;
        ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2));
        ctx.restore();
      }
      // Bill: body and head, flipped to face where he's going; blinks when hit.
      if (!(p.hurt > 0 && Math.floor(p.hurt * 20) % 2)) {
        const head = this.images[this.cfg.faces[p.face]] || this.images[this.cfg.faces.neutral];
        const bodyImg = this.images[this.cfg.body];
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        if (p.flip) ctx.scale(-1, 1);
        const bob = Math.round(Math.sin(this.time * 6) * 1);
        if (bodyImg) ctx.drawImage(bodyImg, -32, -38 + bob);
        if (head) ctx.drawImage(head, -32, -38 + bob);
        ctx.restore();
      }
      for (const sh of this.shots) ctx.drawImage(sh.img, Math.round(sh.x) - 1, Math.round(sh.y) - 1);
      ctx.font = "10px PixelMplus10, monospace";
      ctx.textBaseline = "middle";
      for (const f of this.floaters) {
        ctx.fillStyle = f.color;
        const w = ctx.measureText(f.text).width;
        ctx.fillText(f.text, Math.round(f.x - w / 2), Math.round(f.y));
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawHud(ctx);
    }

    drawHud(ctx) {
      const p = this.p, c = this.cfg;
      ctx.fillStyle = "rgba(7,5,10,0.75)";
      ctx.fillRect(0, 0, VIEW_W, 13);
      ctx.font = "10px PixelMplus10, monospace";
      ctx.textBaseline = "top";
      // Health.
      ctx.fillStyle = "#3a1a24";
      ctx.fillRect(4, 4, 60, 5);
      ctx.fillStyle = p.hp < p.maxHp * 0.3 ? "#ff6b6b" : "#e0526e";
      ctx.fillRect(4, 4, Math.round(60 * (p.hp / p.maxHp)), 5);
      ctx.fillStyle = "#fff";
      ctx.fillText(`LV ${this.level}`, 70, 2);
      const t = `${fmt(this.time)} / ${fmt(c.seconds)}`;
      ctx.fillText(t, Math.round(VIEW_W / 2 - ctx.measureText(t).width / 2), 2);
      const k = `${this.kills} ${this.cfg.killWord}`;
      ctx.fillText(k, Math.round(VIEW_W - 4 - ctx.measureText(k).width), 2);
      // XP bar along the bottom.
      ctx.fillStyle = "rgba(7,5,10,0.75)";
      ctx.fillRect(0, VIEW_H - 4, VIEW_W, 4);
      ctx.fillStyle = "#4fd1ff";
      ctx.fillRect(0, VIEW_H - 3, Math.round(VIEW_W * Math.min(1, this.xp / this.nextXp)), 2);
    }

    drawTitleArt() {
      const ctx = this.ctx;
      const head = this.images && this.images[this.cfg.faces.angry];
      const bodyImg = this.images && this.images[this.cfg.body];
      const t = performance.now() / 1000;
      if (bodyImg) ctx.drawImage(bodyImg, VIEW_W / 2 - 32, 8 + Math.round(Math.sin(t * 3) * 2));
      if (head) ctx.drawImage(head, VIEW_W / 2 - 32, 8 + Math.round(Math.sin(t * 3) * 2));
      const sprites = this.cfg.roach.sprites.map((f) => this.images && this.images[f]).filter(Boolean);
      for (let i = 0; i < 9; i++) {
        const img = sprites.length ? sprites[i % sprites.length] : ROACH_FRAMES[Math.floor(t * 8 + i) % 2];
        const a = t * 0.8 + (i / 9) * Math.PI * 2;
        ctx.drawImage(img, Math.round(VIEW_W / 2 + Math.cos(a) * 80 - img.width / 2), Math.round(42 + Math.sin(a) * 30 - img.height / 2));
      }
    }
  }

  window.RoachEndurers = RoachEndurers;
})();
