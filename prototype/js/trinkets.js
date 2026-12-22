// ============================================================
// TRINKETS — Bill's closet, on his monitor.
//
// The closet door swings open to shelves of trinkets. Click one to put it
// on Bill's set (the table behind him, seen in the Webcam window); click
// it again to put it back. Only so many fit on the set (js/config.js,
// trinkets.maxOnSet). The art and spots are in js/assets.js under closet.
// ============================================================

(function () {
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
      img.onerror = () => { console.warn(`Trinkets: couldn't load ${src}`); resolve(null); };
      img.src = src;
    });
  }

  class TrinketCloset {
    // onChange(onSet) is called with the list of trinkets on the set:
    // [{ id, img, x, y }] (x = middle, y = bottom, in room pixels).
    constructor(body, { art, config, onChange }) {
      this.art = art;
      this.max = (config && config.maxOnSet) || 4;
      this.onChange = onChange || (() => {});
      this.onSet = [];        // ids, in the order they were put out
      this.doorTime = 0;
      this.ready = false;

      body.classList.add("closet-body");
      this.box = el("div", "closet-box");
      this.canvas = el("canvas", "closet-canvas");
      this.canvas.setAttribute("aria-hidden", "true");
      this.buttons = el("div", "closet-buttons");
      this.box.append(this.canvas, this.buttons);
      this.status = el("p", "closet-status");
      this.status.setAttribute("aria-live", "polite");
      body.append(this.box, this.status);
      this.ctx = this.canvas.getContext("2d");
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.box);
      this.load();
    }

    async load() {
      const a = this.art;
      const [bg, door, ...imgs] = await Promise.all([loadImage(a.background), loadImage(a.door), ...a.items.map((t) => loadImage(t.file))]);
      this.bg = bg;
      this.door = door;
      this.items = a.items.map((t, i) => ({ ...t, img: imgs[i], shelf: this.shelfSpot(i) }));
      for (const item of this.items) {
        const b = el("button", "closet-item");
        b.type = "button";
        b.addEventListener("click", () => this.toggle(item));
        item.button = b;
        this.buttons.appendChild(b);
      }
      // The doors: one big button over the closet until it's opened.
      this.doorBtn = el("button", "closet-door");
      this.doorBtn.type = "button";
      this.doorBtn.setAttribute("aria-label", "Open the closet doors");
      this.doorBtn.title = "Open the closet";
      this.doorBtn.addEventListener("click", () => this.openDoor());
      this.buttons.appendChild(this.doorBtn);
      this.ready = true;
      this.resize();
      this.closeDoor();
    }

    // Closed again every time the window opens; click the doors to open.
    closeDoor() {
      if (!this.ready) return;
      cancelAnimationFrame(this.raf);
      this.doorFrame = 0;
      this.isOpen = false;
      this.doorBtn.hidden = false;
      this.setButtonsEnabled(false);
      this.message = "";
      this.draw();
    }

    // Shelf spots go left to right, top shelf first.
    shelfSpot(i) {
      const per = this.art.shelfSpots.length;
      return { x: this.art.shelfSpots[i % per], y: this.art.shelves[Math.floor(i / per)] ?? this.art.shelves[this.art.shelves.length - 1] };
    }

    // The door swings open every time the window opens.
    openDoor() {
      if (!this.ready || this.isOpen) return;
      this.isOpen = true;
      this.doorBtn.hidden = true;
      cancelAnimationFrame(this.raf);
      const frames = this.art.doorFrames || 1;
      const total = this.art.doorSeconds || 0.4;
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let start = null;
      this.setButtonsEnabled(false);
      const step = (now) => {
        if (start === null) start = now;
        const t = reduce ? total : (now - start) / 1000;
        this.doorFrame = Math.min(frames - 1, Math.floor((t / total) * frames));
        this.draw();
        if (t < total) this.raf = requestAnimationFrame(step);
        else { this.doorFrame = frames - 1; this.draw(); this.setButtonsEnabled(true); if (this.items[0]) this.items[0].button.focus({ preventScroll: true }); }
      };
      this.doorFrame = 0;
      this.raf = requestAnimationFrame(step);
    }

    setButtonsEnabled(on) {
      for (const it of this.items || []) it.button.disabled = !on;
    }

    toggle(item) {
      const i = this.onSet.indexOf(item.id);
      if (i >= 0) {
        this.onSet.splice(i, 1);
        this.say(`${item.name} is back in the closet.`);
      } else if (this.onSet.length >= this.max) {
        this.say(`The set is full (${this.max} trinkets). Put one back first.`);
        return;
      } else {
        this.onSet.push(item.id);
        this.say(`${item.name} is on Bill's set.`);
      }
      this.draw();
      this.onChange(this.placed());
    }

    // Trinkets on the set, each in the next free spot on the table.
    placed() {
      return this.onSet.map((id, i) => {
        const item = this.items.find((t) => t.id === id);
        const spot = this.art.setSpots[i] || this.art.setSpots[this.art.setSpots.length - 1];
        return { id, img: item.img, x: spot.x, y: spot.y };
      });
    }

    say(text) {
      this.message = text;
      this.updateStatus();
    }

    updateStatus() {
      const n = this.onSet.length;
      const hint = this.isOpen ? "Click a trinket to put it on Bill's set." : "Click the doors to open the closet.";
      this.status.textContent = `On set: ${n}/${this.max} · ` + (this.message || hint);
    }

    // Biggest whole-number scale that fits the window, so pixels stay crisp.
    resize() {
      if (!this.ready || !this.bg) return;
      const W = this.bg.width, H = this.bg.height;
      // Layout size, not on-screen size (the monitor is zoomed to fit the screen).
      const bw = this.box.clientWidth, bh = this.box.clientHeight;
      if (!bw || !bh) return;
      const fit = Math.min(bw / W, bh / H);
      this.k = fit >= 1 ? Math.floor(fit) : fit;
      this.canvas.width = Math.max(1, Math.round(W * this.k));
      this.canvas.height = Math.max(1, Math.round(H * this.k));
      this.canvas.style.width = `${this.canvas.width}px`;
      this.canvas.style.height = `${this.canvas.height}px`;
      this.buttons.style.width = this.canvas.style.width;
      this.buttons.style.height = this.canvas.style.height;
      // Clickable areas over each trinket.
      for (const it of this.items) {
        if (!it.img) { it.button.hidden = true; continue; }
        const pad = 3;
        const x = it.shelf.x - Math.floor(it.img.width / 2) - pad;
        const y = it.shelf.y - it.img.height - pad;
        Object.assign(it.button.style, {
          left: `${x * this.k}px`, top: `${y * this.k}px`,
          width: `${(it.img.width + pad * 2) * this.k}px`, height: `${(it.img.height + pad) * this.k}px`,
        });
      }
      this.draw();
    }

    draw() {
      if (!this.ready || !this.bg) return;
      const ctx = this.ctx, k = this.k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.drawImage(this.bg, 0, 0, this.bg.width * k, this.bg.height * k);
      for (const it of this.items) {
        if (!it.img) continue;
        const out = this.onSet.includes(it.id);
        const x = (it.shelf.x - Math.floor(it.img.width / 2)) * k;
        const y = (it.shelf.y - it.img.height) * k;
        // On the set: a faint outline stays on the shelf, so you can see where it goes back.
        ctx.globalAlpha = out ? 0.22 : 1;
        ctx.drawImage(it.img, x, y, it.img.width * k, it.img.height * k);
        ctx.globalAlpha = 1;
        it.button.setAttribute("aria-pressed", String(out));
        it.button.setAttribute("aria-label", out ? `${it.name} (on Bill's set). Put it back.` : `${it.name}. Put it on Bill's set.`);
        it.button.title = it.name;
      }
      if (this.door) {
        const frames = this.art.doorFrames || 1;
        const fw = this.door.width / frames;
        const f = this.doorFrame ?? frames - 1;
        ctx.drawImage(this.door, f * fw, 0, fw, this.door.height, 0, 0, fw * k, this.door.height * k);
      }
      this.updateStatus();
    }
  }

  window.TrinketCloset = TrinketCloset;
})();
