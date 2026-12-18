// ============================================================
// BILL'S MONITOR — the desktop after the end card's "Continue".
//
// Laid out like NSO's desktop on a 1280x720 screen that scales to fit:
// the edges of Bill's room on the left and right, a black desktop with
// icons in the middle, four windows and a taskbar. Only "Go live" does
// anything for now.
//
// Text (stream types, day) is in js/config.js under monitor; icons and
// labels are in js/assets.js under monitor.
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

  // A window in the game's window art, with a title bar but no buttons that work.
  function makeWindow(title, box) {
    const win = el("div", "mon-win");
    Object.assign(win.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    const bar = el("div", "titlebar");
    bar.appendChild(el("span", "title-text", title));
    const body = el("div", "os-body mon-body");
    win.append(bar, body);
    return { win, body };
  }

  class Monitor {
    constructor(root, { config, assets, state }) {
      this.root = root;
      this.stage = root.querySelector(".mon-stage");
      this.cfg = config;
      this.assets = assets;
      this.state = state;
      this.onGoLive = null;
      this.built = false;
      window.addEventListener("resize", () => this.fit());
    }

    // Scale the 1280x720 screen to fit the browser window.
    fit() {
      const s = Math.min(window.innerWidth / W, window.innerHeight / H);
      this.stage.style.setProperty("--mon-scale", s);
    }

    async show() {
      if (!this.built) await this.build();
      this.update();
      this.root.hidden = false;
      this.fit();
      this.goLiveButton.focus();
    }

    hide() {
      this.root.hidden = true;
    }

    async build() {
      const a = this.assets;
      const stage = this.stage;
      stage.replaceChildren();

      // Side panels: the edges of Bill's room, at 3x.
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
        // Fade the room into the dark at the top and bottom.
        const fade = (y0, y1, from, to) => {
          const g = ctx.createLinearGradient(0, y0, 0, y1);
          g.addColorStop(0, from);
          g.addColorStop(1, to);
          ctx.fillStyle = g;
          ctx.fillRect(0, Math.min(y0, y1), SIDE, Math.abs(y1 - y0));
        };
        fade(y, y + 40, a.scene.edgeColor, "rgba(47,56,66,0)");
        fade(y + sh - 40, y + sh, "rgba(47,56,66,0)", a.scene.edgeColor);
        stage.appendChild(c);
      }

      // Desktop + icons.
      const desk = el("div", "mon-desk");
      const icons = el("div", "mon-icons");
      const k = a.monitor.iconScale;
      for (const icon of a.monitor.icons) {
        const item = el("div", "mon-icon");
        const img = el("img");
        img.src = icon.file;
        img.alt = "";
        // Whole-number scale, as big as fits the icon box (tall art gets less).
        img.onload = () => {
          const fit = Math.max(1, Math.min(k, Math.floor(ICON_BOX / Math.max(img.naturalWidth, img.naturalHeight))));
          img.style.width = `${img.naturalWidth * fit}px`;
          img.style.height = `${img.naturalHeight * fit}px`;
        };
        const pic = el("div", "mon-icon-pic");
        pic.appendChild(img);
        item.append(pic, el("span", "mon-icon-label", icon.label));
        icons.appendChild(item);
      }
      desk.appendChild(icons);

      // Webcam: Bill in his room, framed on him.
      const cam = makeWindow("Webcam", { x: 120, y: 14, w: 500, h: 312 });
      const camCanvas = el("canvas", "mon-cam");
      camCanvas.width = 472;
      camCanvas.height = 250;
      cam.body.appendChild(camCanvas);
      desk.appendChild(cam.win);
      await this.drawWebcam(camCanvas, layers);

      // Task Manager: Bill's stats with the mood heads.
      const tm = makeWindow("Task Manager", { x: 636, y: 14, w: 310, h: 450 });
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
        tm.body.appendChild(row);
        this.statRows[key] = { row, value, bar };
      }
      desk.appendChild(tm.win);

      // Stream: stream types and Go live.
      const st = makeWindow("Stream", { x: 120, y: 340, w: 500, h: 312 });
      const list = el("div", "mon-streams");
      for (const t of this.cfg.streamTypes) {
        const tile = el("div", `mon-stream${t.locked ? " is-locked" : ""}`);
        if (t.locked) tile.appendChild(el("span", "mon-stream-title", "???"));
        else tile.append(el("span", "mon-stream-kind", t.kind), el("span", "mon-stream-title", t.title));
        list.appendChild(tile);
      }
      this.goLiveButton = el("button", "btn mon-golive", "Go live");
      this.goLiveButton.type = "button";
      this.goLiveButton.addEventListener("click", () => this.onGoLive && this.onGoLive());
      st.body.append(list, this.goLiveButton);
      desk.appendChild(st.win);

      // Messages: empty for now.
      const msg = makeWindow("Messages", { x: 636, y: 478, w: 310, h: 174 });
      msg.body.appendChild(el("p", "mon-empty", this.cfg.messagesEmpty));
      desk.appendChild(msg.win);

      // Taskbar.
      const bar = el("div", "mon-taskbar");
      bar.appendChild(el("span", "mon-start", "START"));
      for (const name of ["Webcam", "Task Manager", "Stream", "Messages"]) bar.appendChild(el("span", "mon-tab", name));
      this.dayLabel = el("span", "mon-day");
      bar.appendChild(this.dayLabel);
      desk.appendChild(bar);

      stage.appendChild(desk);
      this.built = true;
    }

    // Bill at his desk, framed like a webcam: the room at 2x, centered on him.
    async drawWebcam(canvas, layers) {
      const a = this.assets;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const k = 2;
      const pose = a.bill.poses.front;
      const billLayers = [];
      for (const name of a.bill.layerOrder) billLayers.push(pose[name] ? await loadImage(pose[name]) : null);
      const fx = (a.scene.billPosition.x + 32) * k;
      const fy = (a.scene.billPosition.y + 30) * k;
      const ox = Math.round(canvas.width / 2 - fx);
      const oy = Math.round(canvas.height / 2 - fy);
      ctx.fillStyle = a.scene.edgeColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      let i = 0;
      for (const layer of a.scene.layers) {
        if (typeof layer === "string") {
          const img = layers[i++];
          if (img) ctx.drawImage(img, ox, oy, a.scene.width * k, a.scene.height * k);
        } else if (layer.bill) {
          const bx = ox + a.scene.billPosition.x * k;
          const by = oy + a.scene.billPosition.y * k;
          for (const img of billLayers) if (img) ctx.drawImage(img, bx, by, 64 * k, 64 * k);
        }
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
          r.value.innerHTML = "";
          r.value.append(String(stats[key]), el("span", "stat-max", "/220"));
          r.bar.firstChild.style.width = `${(stats[key] / max) * 100}%`;
        }
      }
      this.dayLabel.textContent = `DAY ${this.cfg.day}`;
    }
  }

  window.Monitor = Monitor;
})();
