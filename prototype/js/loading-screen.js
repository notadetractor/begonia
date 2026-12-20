// ============================================================
// LOADING SCREEN — Bill sits on a loading bar and complains.
//
// Plays the timeline in data/loading_screen.csv when the page opens, then
// fades into the game. Clicking or pressing any key skips it.
// The art is listed in js/assets.js under loadingScreen; the swivel uses
// the same timing as on stream (js/config.js, under bill).
// ============================================================

(function () {
  // The drawing area, in art pixels. Bill's 64x64 sprite sits in the middle,
  // with the loading bar across his lap.
  const AREA_W = 128;
  const AREA_H = 58;
  const BILL_X = 32;
  const BAR = { x: 13, y: 44, w: 102, h: 8 }; // outline included: 100 px of fill = 1 px per percent

  const COLORS = {
    outline: "#25396a",
    track: "#3f5673",
    fill: "#9fd7f9",
    shine: "#d4f0ff",
  };

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn(`Couldn't load "${src}". Check the path in js/assets.js.`);
        resolve(null);
      };
      img.src = src;
    });
  }

  // Reads data/loading_screen.csv into timeline rows, reporting mistakes.
  async function loadLoadingScript(path, poses, heads) {
    const problems = [];
    const records = await window.loadTable(path, ["line", "seconds"], problems);
    const rows = [];
    let lastBar = 0;
    for (const rec of records) {
      const where = `loading_screen.csv row ${rec._row}`;
      const seconds = parseFloat(rec.seconds);
      if (!(seconds > 0)) { problems.push(`${where}: seconds "${rec.seconds}" isn't a number above 0, so the row was skipped.`); continue; }
      let pose = (rec.pose || "swivel").toLowerCase();
      if (!poses.includes(pose)) { problems.push(`${where}: pose "${rec.pose}" isn't one of ${poses.join(", ")}, so it's "swivel".`); pose = "swivel"; }
      let head = (rec.head || "neutral").toLowerCase();
      if (!heads.includes(head)) { problems.push(`${where}: head "${rec.head}" isn't one of ${heads.join(", ")}, so it's "neutral".`); head = "neutral"; }
      let bar = rec.bar === "" || rec.bar === undefined ? lastBar : parseFloat(rec.bar);
      if (!(bar >= 0 && bar <= 100)) { problems.push(`${where}: bar "${rec.bar}" should be 0 to 100, so it stays at ${lastBar}.`); bar = lastBar; }
      lastBar = bar;
      rows.push({ line: rec.line || "", seconds, pose, head, bar });
    }
    problems.forEach((p) => console.warn(p));
    return { rows, problems };
  }

  class LoadingScreen {
    constructor(root, art, config, billConfig) {
      this.root = root;
      this.canvas = root.querySelector("canvas");
      this.ctx = this.canvas.getContext("2d");
      this.caption = root.querySelector(".loading-caption");
      this.percent = root.querySelector(".loading-percent");
      this.art = art;
      this.cfg = config;
      this.billCfg = billConfig;
    }

    async loadArt() {
      this.bodies = {};
      for (const [key, file] of Object.entries(this.art.bodies)) this.bodies[key] = await loadImage(file);
      this.heads = {};
      for (const [key, files] of Object.entries(this.art.heads)) {
        this.heads[key] = { front: await loadImage(files.front), threeQuarter: await loadImage(files.threeQuarter || files.front) };
      }
    }

    // Plays the rows, then fades out. Resolves when the game should show.
    async play(rows) {
      await this.loadArt();
      this.resize();
      this.resizeHandler = () => this.resize();
      window.addEventListener("resize", this.resizeHandler);

      return new Promise((resolve) => {
        let rowIndex = -1;
        let rowTime = 0;
        let animTime = 0;
        let barFrom = 0;
        let barNow = 0;
        let last = 0;
        let done = false;

        const finish = () => {
          if (done) return;
          done = true;
          barNow = 100;
          this.draw(rows[rows.length - 1] || { pose: "front", head: "neutral" }, 0, barNow);
          window.removeEventListener("pointerdown", finish);
          window.removeEventListener("keydown", finish);
          window.removeEventListener("resize", this.resizeHandler);
          this.root.classList.add("is-leaving");
          setTimeout(() => { this.root.hidden = true; resolve(); }, 450);
        };
        // Skip on click or any key (a short delay stops an accidental double-skip).
        setTimeout(() => {
          window.addEventListener("pointerdown", finish);
          window.addEventListener("keydown", finish);
        }, 150);

        const nextRow = () => {
          rowIndex++;
          rowTime = 0;
          if (rowIndex >= rows.length) return finish();
          barFrom = barNow;
          const row = rows[rowIndex];
          // Rows without a line hide the caption but keep its space, so nothing jumps.
          this.caption.textContent = row.line || "\u00a0";
          this.caption.style.visibility = row.line ? "visible" : "hidden";
        };

        const frame = (now) => {
          if (done) return;
          const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
          last = now;
          rowTime += dt;
          animTime += dt;
          const row = rows[rowIndex];
          if (row) {
            const t = Math.min(rowTime / row.seconds, 1);
            barNow = barFrom + (row.bar - barFrom) * t;
            this.draw(row, animTime, barNow);
            if (rowTime >= row.seconds) nextRow();
          }
          requestAnimationFrame(frame);
        };

        if (!rows.length) return finish();
        nextRow();
        requestAnimationFrame(frame);
      });
    }

    // Never finishes: for the Stream window after GO LIVE on Bill's monitor.
    // Cycles through the rows whose bar is under 100 while the bar creeps
    // toward percentCap and never gets there. Clicks don't skip it.
    async playEndless(rows, percentCap = 99) {
      await this.loadArt();
      const loop = rows.filter((r) => r.bar < 100 && r.line);
      if (!loop.length) loop.push({ line: "", seconds: 4, pose: "swivel", head: "neutral", bar: 0 });
      this.resize();
      let i = -1, rowTime = 0, animTime = 0, bar = 0, last = 0;
      const next = () => {
        i = (i + 1) % loop.length;
        rowTime = 0;
        this.caption.textContent = loop[i].line || "\u00a0";
        this.caption.style.visibility = loop[i].line ? "visible" : "hidden";
      };
      next();
      this.stopped = false;
      const frame = (now) => {
        if (this.stopped) return;
        const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
        last = now;
        rowTime += dt;
        animTime += dt;
        // Fast at first, then slower and slower: it never reaches the cap.
        bar += (percentCap - bar) * dt * 0.06;
        this.draw(loop[i], animTime, Math.min(bar, percentCap - 0.01));
        if (rowTime >= loop[i].seconds + 2) next();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    stop() { this.stopped = true; }

    // Biggest whole-number scale that fits, so the pixels stay crisp.
    resize() {
      const dpr = window.devicePixelRatio || 1;
      const box = this.root.getBoundingClientRect();
      const fit = Math.min((box.width * 0.85 * dpr) / AREA_W, (box.height * 0.5 * dpr) / AREA_H);
      this.scale = Math.max(1, Math.floor(fit));
      this.canvas.width = AREA_W * this.scale;
      this.canvas.height = AREA_H * this.scale;
      this.canvas.style.width = `${(AREA_W * this.scale) / dpr}px`;
      this.canvas.style.height = `${(AREA_H * this.scale) / dpr}px`;
    }

    // Which body and head to draw right now, and whether to mirror them.
    frameFor(row, animTime) {
      // Flip-offs are held still: "flipoff" is both hands, "flipoff1" one hand.
      if (row.pose === "flipoff") return { body: "flipoff2", angle: "front", flip: false };
      if (row.pose === "flipoff1") return { body: "flipoff1", angle: "front", flip: false };
      if (row.pose === "swivel") {
        const seq = this.billCfg.turnSequence;
        const f = seq[Math.floor(animTime / this.billCfg.turnFrameSeconds) % seq.length];
        const angle = f.pose === "threeQuarter" ? "threeQuarter" : "front";
        return { body: angle, angle, flip: f.flip };
      }
      if (row.pose === "threequarter") return { body: "threeQuarter", angle: "threeQuarter", flip: false };
      return { body: "front", angle: "front", flip: false };
    }

    draw(row, animTime, barPct) {
      const ctx = this.ctx;
      const s = this.scale;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.imageSmoothingEnabled = false;

      // The bar, behind Bill so his legs hang over the front of it.
      const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x * s, y * s, w * s, h * s); };
      rect(BAR.x, BAR.y, BAR.w, BAR.h, COLORS.outline);
      rect(BAR.x + 1, BAR.y + 1, BAR.w - 2, BAR.h - 2, COLORS.track);
      const fillW = Math.round(((BAR.w - 2) * barPct) / 100);
      if (fillW > 0) {
        rect(BAR.x + 1, BAR.y + 1, fillW, BAR.h - 2, COLORS.fill);
        rect(BAR.x + 1, BAR.y + 1, fillW, 1, COLORS.shine);
      }

      // Bill: body, then head.
      const f = this.frameFor(row, animTime);
      const head = this.heads[row.head] || this.heads.neutral;
      const layers = [this.bodies[f.body], head && head[f.angle]];
      ctx.save();
      if (f.flip) { ctx.translate((BILL_X + 64) * s, 0); ctx.scale(-1, 1); }
      else ctx.translate(BILL_X * s, 0);
      for (const img of layers) if (img) ctx.drawImage(img, 0, 0, 64 * s, 64 * s);
      ctx.restore();

      this.percent.textContent = barPct >= 100 ? "Done. 100%" : `Compiling shaders… ${Math.floor(barPct)}%`;
    }
  }

  window.LoadingScreen = LoadingScreen;
  window.loadLoadingScript = loadLoadingScript;
})();
