// ============================================================
// RGB (Robust Game Broadcaster) — poke and pet Bill on the monitor.
//
// A broadcaster-style preview of Bill. Clicking a part of him (hair, face,
// arms, belly, legs) plays the next reaction for that part from
// data/rgb_pokes.csv: a face, an emote over his head, a line and some Rage.
// Each part starts friendlier and gets angrier the more you poke it, and
// after enough pokes in total he's angry whatever you touch. Leave him
// alone for a bit and he calms down. Settings: js/config.js under rgb.
// ============================================================

(function () {
  const REGIONS = ["hair", "face", "arms", "belly", "legs"];

  // Which part of Bill an art pixel (0-63) of his sprite belongs to.
  function regionAt(x, y) {
    if (y <= 13) return "hair";
    if (y <= 33) return "face";
    if (y >= 50) return "legs";
    if (x <= 24 || x >= 40) return "arms";
    return "belly";
  }

  // Little pixel emotes drawn over his head. "#" = color, "o" = outline.
  const EMOTES = {
    heart: { color: "#ff5c8a", rows: [".oo.oo.", "o##o##o", "o#####o", "o#####o", ".o###o.", "..o#o..", "...o..."] },
    anger: { color: "#ff3b3b", rows: ["o#.o.#o", "##...##", ".......", "o.....o", ".......", "##...##", "o#.o.#o"] },
    sweat: { color: "#8fd3ff", rows: ["...o...", "..o#o..", "..o#o..", ".o###o.", "o#####o", "o#####o", ".ooooo."] },
    music: { color: "#ffd35c", rows: ["...ooo.", "...o##o", "...o..o", "...o...", ".ooo...", "o###o..", ".ooo..."] },
    exclaim: { color: "#ffd35c", rows: ["..ooo..", "..o#o..", "..o#o..", "..o#o..", "..ooo..", "..ooo..", "..o#o.."] },
    question: { color: "#c8a2ff", rows: [".ooooo.", "o#####o", "oooo##o", "..o##o.", "..o#o..", "..ooo..", "..o#o.."] },
  };

  async function loadPokes(path, faces) {
    const problems = [];
    const records = await window.loadTable(path, ["region", "step"], problems);
    const byRegion = {};
    for (const r of REGIONS) byRegion[r] = [];
    for (const rec of records) {
      const where = `rgb_pokes.csv row ${rec._row}`;
      const region = (rec.region || "").toLowerCase();
      if (!byRegion[region]) { problems.push(`${where}: region "${rec.region}" isn't one of ${REGIONS.join(", ")}.`); continue; }
      const step = parseInt(rec.step, 10);
      if (!(step >= 1)) { problems.push(`${where}: step "${rec.step}" should be 1, 2, 3...`); continue; }
      let face = (rec.face || "").toLowerCase();
      if (face && !faces.includes(face)) { problems.push(`${where}: face "${rec.face}" isn't one of ${faces.join(", ")}.`); face = ""; }
      let emote = (rec.emote || "").toLowerCase();
      if (emote && !EMOTES[emote]) { problems.push(`${where}: emote "${rec.emote}" isn't one of ${Object.keys(EMOTES).join(", ")}.`); emote = ""; }
      const rage = rec.rage ? parseFloat(rec.rage) : 0;
      byRegion[region].push({ step, face, emote, line: rec.line || "", rage: Number.isFinite(rage) ? rage : 0 });
    }
    for (const r of REGIONS) byRegion[r].sort((a, b) => a.step - b.step);
    problems.forEach((p) => console.warn(p));
    return { byRegion, problems };
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  class RgbApp {
    constructor(body, { assets, config, state, pokes }) {
      this.cfg = config;
      this.state = state;
      this.pokes = pokes;
      this.counts = Object.fromEntries(REGIONS.map((r) => [r, 0]));
      this.total = 0;
      this.emotes = [];
      this.lastPoke = 0;

      body.classList.add("rgb-body");
      const preview = el("div", "view-box rgb-preview");
      const canvas = el("canvas");
      canvas.setAttribute("aria-label", "Bill. Click him to poke or pet him.");
      preview.appendChild(canvas);
      this.caption = el("p", "rgb-caption");
      this.caption.hidden = true;
      preview.appendChild(this.caption);
      const rec = el("span", "rgb-rec", "● REC");
      preview.appendChild(rec);

      // Broadcaster-style panels under the preview, just for show.
      const panels = el("div", "rgb-panels");
      for (const [title, items] of config.panels) {
        const p = el("div", "rgb-panel");
        p.appendChild(el("span", "rgb-panel-title", title));
        for (const item of items) p.appendChild(el("span", "rgb-panel-item", item));
        panels.appendChild(p);
      }
      body.append(preview, panels);

      this.view = new RoomView(canvas, assets, { zoom: "bill", front: false });
      this.view.extraDraw = (ctx, view) => this.drawEmotes(ctx, view);
      canvas.addEventListener("pointerdown", (e) => this.poke(e, canvas));
      canvas.addEventListener("pointermove", (e) => {
        const p = this.pointOn(e, canvas);
        canvas.classList.toggle("is-on-bill", !!this.view.billPixelAt(p.x, p.y));
      });
      setInterval(() => this.calmDown(), 1000);
    }

    resize() { this.view.resize(); }

    // A pointer position in the canvas's own pixels.
    pointOn(e, canvas) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
    }

    poke(e, canvas) {
      const p = this.pointOn(e, canvas);
      const px = this.view.billPixelAt(p.x, p.y);
      if (!px) return;
      const region = regionAt(px.x, px.y);
      const steps = this.pokes.byRegion[region];
      if (!steps.length) return;

      this.counts[region]++;
      this.total++;
      this.lastPoke = performance.now();
      // Past angerAfterPokes in total, every part jumps to its angriest step.
      let i = Math.min(this.counts[region], steps.length) - 1;
      if (this.total >= this.cfg.angerAfterPokes) i = steps.length - 1;
      const step = steps[i];

      if (step.face) this.view.face = step.face;
      if (step.emote) this.addEmote(step.emote);
      if (step.line) this.say(step.line);
      if (step.rage) this.state.apply({ rage: step.rage });

      // A little squish.
      this.view.bounce = 1;
      setTimeout(() => { this.view.bounce = 0; this.view.draw(); }, 120);
      this.view.draw();
      this.animate();
    }

    say(text) {
      this.caption.textContent = text;
      this.caption.hidden = false;
      clearTimeout(this.captionTimer);
      this.captionTimer = setTimeout(() => { this.caption.hidden = true; }, this.cfg.lineSeconds * 1000);
    }

    addEmote(name) {
      this.emotes.push({ name, born: performance.now(), dx: Math.round((Math.random() - 0.5) * 16) });
    }

    // Keep redrawing while emotes are floating.
    animate() {
      if (this.animating) return;
      this.animating = true;
      const step = () => {
        const now = performance.now();
        this.emotes = this.emotes.filter((m) => now - m.born < 900);
        this.view.draw();
        if (this.emotes.length) requestAnimationFrame(step);
        else this.animating = false;
      };
      requestAnimationFrame(step);
    }

    drawEmotes(ctx, view) {
      const { x, y, k } = view.billBox();
      const now = performance.now();
      for (const m of this.emotes) {
        const t = (now - m.born) / 900;
        const e = EMOTES[m.name];
        const ex = x + (32 - 3 + m.dx) * k;
        const ey = y + (0 - 6 - t * 10) * k;
        ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        e.rows.forEach((row, ry) => {
          for (let rx = 0; rx < row.length; rx++) {
            const c = row[rx];
            if (c === ".") continue;
            ctx.fillStyle = c === "#" ? e.color : "#25396a";
            ctx.fillRect(Math.round(ex + rx * k), Math.round(ey + ry * k), k, k);
          }
        });
        ctx.globalAlpha = 1;
      }
    }

    // Left alone, he calms down: one step per part, then his normal face.
    calmDown() {
      const idle = (performance.now() - this.lastPoke) / 1000;
      if (idle < this.cfg.calmAfterSeconds) return;
      let changed = false;
      for (const r of REGIONS) if (this.counts[r] > 0) { this.counts[r]--; changed = true; }
      if (this.total > 0) this.total = Math.max(0, this.total - 2);
      if (!changed && this.view.face) { this.view.face = null; this.view.draw(); }
    }
  }

  window.RgbApp = RgbApp;
  window.loadRgbPokes = loadPokes;
})();
