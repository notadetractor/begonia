// ============================================================
// BILL'S MONITOR — the desktop after the end card's "Continue".
//
// Laid out like NSO's desktop on a 1280x720 screen that scales to fit:
// the edges of Bill's room on the left and right, a black desktop with
// icons in the middle, movable windows (js/desk-windows.js) and a taskbar.
//
// Clicking an icon opens its window. RGB lets you poke Bill
// (js/rgb-app.js). Apps that aren't built yet open a "Coming soon" window.
// Only "Go live" in the Stream window leaves the desktop.
//
// Text (stream types, day, window places) is in js/config.js under
// monitor; icons and labels are in js/assets.js under monitor.
// ============================================================

(function () {
  const W = 1280;
  const H = 720;
  const SIDE = 160;    // width of each side panel
  const TASKBAR = 34;  // height of the taskbar
  const ICON_BOX = 54; // desktop icons are scaled to fit this many pixels

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn(`Couldn't load "${src}". Check the path in js/assets.js.`); resolve(null); };
      img.src = src;
    });
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // An <img> scaled up by the biggest whole number that fits the box.
  function pixelIcon(file, box, maxScale) {
    const img = el("img");
    img.src = file;
    img.alt = "";
    img.onload = () => {
      const big = Math.max(img.naturalWidth, img.naturalHeight);
      // Whole-number enlargement keeps pixels crisp; art bigger than the box is shrunk to fit.
      const k = big > box ? box / big : Math.min(maxScale, Math.floor(box / big));
      img.style.width = `${img.naturalWidth * k}px`;
      img.style.height = `${img.naturalHeight * k}px`;
    };
    return img;
  }

  class Monitor {
    constructor(root, { config, assets, state, rgbConfig, rgbPokes }) {
      this.root = root;
      this.stage = root.querySelector(".mon-stage");
      this.cfg = config;
      this.assets = assets;
      this.state = state;
      this.rgbConfig = rgbConfig;
      this.rgbPokes = rgbPokes;
      this.onGoLive = null;
      this.built = false;
      this.scale = 1;
      window.addEventListener("resize", () => this.fit());
      state.onChange(() => { if (this.built) this.update(); });
    }

    // Scale the 1280x720 screen to fit the browser window.
    fit() {
      this.scale = Math.min(window.innerWidth / W, window.innerHeight / H);
      this.stage.style.setProperty("--mon-scale", this.scale);
    }

    async show() {
      if (!this.built) await this.build();
      this.update();
      this.root.hidden = false;
      this.fit();
    }

    hide() {
      this.root.hidden = true;
    }

    async build() {
      const a = this.assets;
      const stage = this.stage;
      stage.replaceChildren();
      await this.buildSides();

      const desk = el("div", "mon-desk");
      stage.appendChild(desk);

      // Taskbar: START menu, tabs for open windows, the day.
      const bar = el("div", "mon-taskbar");
      const start = el("button", "mon-start", "START");
      start.type = "button";
      const tabs = el("div", "mon-tabs");
      this.dayLabel = el("span", "mon-day");
      bar.append(start, tabs, this.dayLabel);
      const startMenu = el("div", "mon-start-menu");
      startMenu.hidden = true;
      desk.append(bar, startMenu);

      this.wm = new DeskWindows({
        desk, tabs, startButton: start, startMenu,
        area: { w: W - SIDE * 2, h: H - TASKBAR },
        getScale: () => this.scale,
      });
      const place = this.cfg.windows;

      // Desktop icons. Each opens its window.
      const icons = el("div", "mon-icons");
      for (const icon of a.monitor.icons) {
        const item = el("button", "mon-icon");
        item.type = "button";
        const pic = el("span", "mon-icon-pic");
        pic.appendChild(pixelIcon(icon.file, ICON_BOX, a.monitor.iconScale));
        item.append(pic, el("span", "mon-icon-label", icon.label));
        item.addEventListener("click", () => this.openApp(icon));
        icons.appendChild(item);
      }
      desk.appendChild(icons);

      // Webcam: Bill in his room.
      this.wm.add("webcam", {
        title: "Webcam", box: place.webcam,
        content: (body) => {
          const box = el("div", "view-box mon-cam");
          const canvas = el("canvas");
          canvas.setAttribute("aria-label", "Bill at his desk");
          box.appendChild(canvas);
          body.appendChild(box);
          this.webcam = new RoomView(canvas, a, { zoom: "cover" });
        },
        onResize: () => this.webcam && this.webcam.resize(),
      });

      // Hang Out: the town map. Look only for now.
      this.wm.add("hangout", {
        title: "Hang Out", box: place.hangout, state: "closed", minSize: { w: 240, h: 180 },
        content: (body) => {
          const box = el("div", "view-box mon-map");
          const img = el("img");
          img.alt = "Map of Bill's town";
          img.src = a.monitor.hangoutMap;
          img.draggable = false;
          img.onload = () => this.fitMap();
          img.onerror = () => { // map art missing: say so instead of a broken picture
            box.replaceChildren(el("p", "mon-soon-text", this.cfg.comingSoonText));
          };
          box.appendChild(img);
          body.appendChild(box);
          this.mapBox = box;
          this.mapImg = img;
        },
        onResize: () => this.fitMap(),
      });

      // Task Manager: Bill's stats with the mood heads.
      this.wm.add("taskmgr", { title: "Task Manager", box: place.taskmgr, minSize: { w: 220, h: 160 }, content: (body) => this.buildStats(body) });

      // Stream: stream types and Go live.
      this.wm.add("stream", {
        title: "Stream", box: place.stream,
        content: (body) => {
          const list = el("div", "mon-streams");
          for (const t of this.cfg.streamTypes) {
            const tile = el("div", `mon-stream${t.locked ? " is-locked" : ""}`);
            if (t.locked) tile.appendChild(el("span", "mon-stream-title", "???"));
            else tile.append(el("span", "mon-stream-kind", t.kind), el("span", "mon-stream-title", t.title));
            list.appendChild(tile);
          }
          const go = el("button", "btn mon-golive", "GO LIVE");
          go.type = "button";
          go.addEventListener("click", () => this.onGoLive && this.onGoLive());
          body.append(list, go);
        },
      });

      // RGB starts closed; its icon opens it.
      this.wm.add("rgb", {
        title: "RGB - Robust Game Broadcaster", box: place.rgb, minSize: { w: 300, h: 240 }, state: "closed",
        content: (body) => {
          this.rgb = new RgbApp(body, { assets: a, config: this.rgbConfig, state: this.state, pokes: this.rgbPokes });
        },
        onResize: () => this.rgb && this.rgb.resize(),
      });

      this.wm.focus("stream");
      this.built = true;
    }

    // Opens an app's window, or a "Coming soon" window for apps not built yet.
    // Fits the map in its window: whole-number scales when it's smaller, so pixels stay crisp.
    fitMap() {
      const img = this.mapImg, box = this.mapBox;
      if (!img || !box || !img.naturalWidth) return;
      const fit = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight);
      const k = fit >= 1 ? Math.floor(fit) : fit;
      img.style.width = `${Math.round(img.naturalWidth * k)}px`;
      img.style.height = `${Math.round(img.naturalHeight * k)}px`;
    }

    openApp(icon) {
      const id = icon.opens || `app-${icon.label}`;
      if (!this.wm.has(id)) {
        const n = this.wm.windows.size;
        this.wm.add(id, {
          title: icon.label,
          box: { x: 160 + (n % 5) * 36, y: 60 + (n % 5) * 30, w: 300, h: 200 },
          content: (body) => {
            body.classList.add("mon-soon");
            const pic = el("span", "mon-soon-pic");
            pic.appendChild(pixelIcon(icon.file, 64, 4));
            body.append(pic, el("p", "mon-soon-title", icon.label), el("p", "mon-soon-text", this.cfg.comingSoonText));
          },
        });
      } else {
        this.wm.open(id);
      }
    }

    // Side panels: the edges of Bill's room, at 3x.
    async buildSides() {
      const a = this.assets;
      const layers = [];
      for (const layer of a.scene.layers) if (typeof layer === "string") layers.push(await loadImage(layer));
      for (const side of ["left", "right"]) {
        const c = el("canvas", `mon-side mon-side-${side}`);
        c.width = SIDE;
        c.height = H;
        const ctx = c.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = a.scene.edgeColor;
        ctx.fillRect(0, 0, SIDE, H);
        const k = 3;
        const sw = a.scene.width * k;
        const sh = a.scene.height * k;
        const x = side === "left" ? 0 : SIDE - sw;
        const y = Math.round((H - sh) / 2);
        for (const img of layers) if (img) ctx.drawImage(img, x, y, sw, sh);
        const fade = (y0, y1, from, to) => {
          const g = ctx.createLinearGradient(0, y0, 0, y1);
          g.addColorStop(0, from);
          g.addColorStop(1, to);
          ctx.fillStyle = g;
          ctx.fillRect(0, Math.min(y0, y1), SIDE, Math.abs(y1 - y0));
        };
        fade(y, y + 40, a.scene.edgeColor, "rgba(47,56,66,0)");
        fade(y + sh - 40, y + sh, "rgba(47,56,66,0)", a.scene.edgeColor);
        this.stage.appendChild(c);
      }
    }

    buildStats(body) {
      const a = this.assets;
      this.statRows = {};
      const statNames = { followers: "Followers", money: "Money", selfRegard: "Self-Regard", paranoia: "Paranoia", rage: "Rage" };
      const icon = a.statIcons;
      for (const [key, name] of Object.entries(statNames)) {
        const row = el("div", "mon-stat");
        const pic = el("div", "mon-stat-icon");
        const [cx, cy, cw, ch] = icon.crop;
        const ks = icon.scale;
        Object.assign(pic.style, {
          width: `${cw * ks}px`, height: `${ch * ks}px`,
          backgroundImage: `url("${icon.icons[key]}")`,
          backgroundSize: `${64 * ks}px ${64 * ks}px`,
          backgroundPosition: `${-cx * ks}px ${-cy * ks}px`,
        });
        const info = el("div", "mon-stat-info");
        info.appendChild(el("div", "mon-stat-name", name));
        const value = el("div", "mon-stat-value");
        info.appendChild(value);
        let bar = null;
        if (key in this.state.statConfig.danger) {
          bar = el("div", "meter");
          bar.appendChild(el("div", "meter-fill"));
          info.appendChild(bar);
          row.dataset.stat = key;
        }
        row.append(pic, info);
        body.appendChild(row);
        this.statRows[key] = { row, value, bar };
      }
    }

    // Fill in the current stats and day.
    update() {
      const stats = this.state.stats;
      const max = this.state.statConfig.max;
      for (const [key, r] of Object.entries(this.statRows)) {
        if (key === "followers") r.value.textContent = stats.followers.toLocaleString();
        else if (key === "money") r.value.textContent = `$${stats.money.toLocaleString()}`;
        else {
          r.value.replaceChildren(String(stats[key]), el("span", "stat-max", "/220"));
          r.bar.firstChild.style.width = `${(stats[key] / max) * 100}%`;
          r.row.dataset.danger = this.state.danger(key);
        }
      }
      this.dayLabel.textContent = `DAY ${this.cfg.day}`;
    }
  }

  window.Monitor = Monitor;
})();
