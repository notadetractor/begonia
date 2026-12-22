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
  // The screen is the 960-wide desktop plus a side panel on each side.
  // With side banners (js/assets.js, monitor.sideBanners) the panels are as
  // wide as the banner art at its scale, so none of it is cut off.
  const H = 720;
  const DESK_W = 960;
  let SIDE = 160;      // width of each side panel
  let W = DESK_W + SIDE * 2;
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
      // Every icon uses the same scale (iconScale), so all their pixels match.
      const k = big * maxScale <= box ? maxScale : big > box ? box / big : Math.floor(box / big);
      img.style.width = `${img.naturalWidth * k}px`;
      img.style.height = `${img.naturalHeight * k}px`;
    };
    return img;
  }

  class Monitor {
    constructor(root, { config, assets, state, rgbConfig, rgbPokes, loadingRows, billConfig, trinketConfig, khetConfig, roachConfig, playSound }) {
      this.trinketConfig = trinketConfig;
      this.khetConfig = khetConfig;
      this.roachConfig = roachConfig;
      this.playSound = playSound;
      this.setProps = [];
      this.loadingRows = loadingRows;
      this.billConfig = billConfig;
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
      const b = assets.monitor.sideBanners;
      if (b && b.width) {
        SIDE = b.width * b.scale;
        W = DESK_W + SIDE * 2;
      }
      this.stage.style.setProperty("--mon-w", `${W}px`);
      this.stage.style.setProperty("--mon-side", `${SIDE}px`);
      window.addEventListener("resize", () => this.fit());
      state.onChange(() => { if (this.built) this.update(); });
    }

    // Scale the 1280x720 screen to fit the browser window.
    // Fits the screen in steps of half a screen pixel per page pixel. The
    // monitor's art is drawn at 2x, so each art pixel is always a whole
    // number of screen pixels: same size everywhere, nothing blurry.
    // Only screens too small for 1x get a fractional (slightly soft) scale.
    fit() {
      const dpr = window.devicePixelRatio || 1;
      const vw = window.innerWidth, vh = window.innerHeight;
      let s = Math.min(vw / W, vh / H);
      if (this.cfg.pixelPerfect !== false && s * dpr >= 1) s = Math.floor(s * dpr * 2) / 2 / dpr;
      this.scale = s;
      this.stage.style.setProperty("--mon-scale", s);
      // Line the corner up with real screen pixels.
      const snap = (v) => Math.round(v * dpr) / dpr;
      this.stage.style.left = `${snap((vw - W * s) / 2)}px`;
      this.stage.style.top = `${snap((vh - H * s) / 2)}px`;
    }

    // fadeSeconds > 0: the screen starts black and the desktop fades in,
    // once everything is built.
    async show(fadeSeconds = 0) {
      if (!this.built) await this.build();
      this.update();
      const st = this.stage.style;
      if (fadeSeconds > 0) { st.transition = "none"; st.opacity = "0"; }
      this.root.hidden = false;
      this.fit();
      if (fadeSeconds > 0) {
        void this.stage.offsetWidth; // start the fade from 0
        st.transition = `opacity ${fadeSeconds}s ease`;
        st.opacity = "1";
        await new Promise((r) => setTimeout(r, fadeSeconds * 1000));
        st.transition = "";
      }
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
        // Apps that work get a soft glow (monitor.highlightWorking in config).
        if (icon.opens && this.cfg.highlightWorking !== false) item.classList.add("is-live");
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

      // Trinkets: the closet. What's put on the set shows in the Webcam and RGB.
      this.wm.add("trinkets", {
        title: "Trinkets", box: place.trinkets, state: "closed", minSize: { w: 260, h: 260 },
        content: (body) => {
          this.closet = new TrinketCloset(body, {
            art: a.closet,
            config: this.trinketConfig,
            onChange: (placed) => {
              this.setProps = placed;
              for (const v of [this.webcam, this.rgb && this.rgb.view]) {
                if (v) { v.props = placed; v.draw(); }
              }
            },
          });
        },
        onResize: () => this.closet && this.closet.resize(),
      });

      // Minigames: Khetamari Dentmacy (the only one so far).
      this.wm.add("minigames", {
        title: "Minigames", box: place.minigames, state: "closed", minSize: { w: 340, h: 260 },
        content: (body) => { this.gamesBody = body; this.showGameMenu(); },
        onResize: () => this.game && this.game.resize(),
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
          // "Coming soon" over the map until Hang Out does something.
          if (this.cfg.hangoutComingSoon !== false) box.appendChild(el("p", "mon-map-soon", this.cfg.comingSoonText));
          body.appendChild(box);
          this.mapBox = box;
          this.mapImg = img;
        },
        onResize: () => this.fitMap(),
      });

      // Task Manager: Bill's stats with the mood heads.
      this.wm.add("taskmgr", { title: "Task Manager", box: place.taskmgr, minSize: { w: 220, h: 160 }, content: (body) => this.buildStats(body) });

      // Stream: pick a type, name it, GO LIVE (then it loads forever).
      this.wm.add("stream", {
        title: "Stream", box: place.stream, minSize: { w: 320, h: 260 },
        content: (body) => this.buildStreamSetup(body),
      });

      // RGB starts closed; its icon opens it.
      this.wm.add("rgb", {
        title: "RGB - Robust Game Broadcaster", box: place.rgb, minSize: { w: 300, h: 240 }, state: "closed",
        content: (body) => {
          this.rgb = new RgbApp(body, { assets: a, config: this.rgbConfig, state: this.state, pokes: this.rgbPokes });
          if (this.rgb.view) this.rgb.view.props = this.setProps;
        },
        onResize: () => this.rgb && this.rgb.resize(),
      });

      this.wm.focus("stream");
      this.built = true;
    }

    // The Stream window: type tiles, a title box with RANDOM, the mod name, GO LIVE.
    buildStreamSetup(body) {
      const cfg = this.cfg;
      this.streamBody = body;
      body.classList.add("mon-setup");
      let picked = null;

      const list = el("div", "mon-streams");
      list.setAttribute("role", "radiogroup");
      list.setAttribute("aria-label", "Stream type");
      const tiles = [];
      cfg.streamTypes.forEach((t) => {
        const tile = el("button", `mon-stream${t.locked ? " is-locked" : ""}`);
        tile.type = "button";
        tile.setAttribute("role", "radio");
        tile.setAttribute("aria-checked", "false");
        if (t.locked) { tile.disabled = true; tile.appendChild(el("span", "mon-stream-title", "???")); }
        else {
          tile.appendChild(el("span", "mon-stream-title", t.kind));
          if (t.subtitle) tile.appendChild(el("span", "mon-stream-kind", t.subtitle));
          tile.addEventListener("click", () => {
            picked = t;
            for (const x of tiles) x.setAttribute("aria-checked", String(x === tile));
            refresh();
          });
        }
        tiles.push(tile);
        list.appendChild(tile);
      });

      const label = el("label", "mon-title-label", "Stream title");
      const row = el("div", "mon-title-row");
      const input = el("input", "mon-title-input");
      input.type = "text";
      input.maxLength = cfg.titleMaxLength || 40;
      input.placeholder = "Name your stream";
      input.id = "mon-stream-title";
      label.htmlFor = input.id;
      const random = el("button", "btn mon-random", "RANDOM");
      random.type = "button";
      random.addEventListener("click", () => {
        const pool = picked ? picked.titles : cfg.streamTypes.flatMap((t) => t.titles || []);
        if (!pool || !pool.length) return;
        let next = input.value;
        for (let n = 0; n < 6 && next === input.value; n++) next = pool[Math.floor(Math.random() * pool.length)];
        input.value = next;
        refresh();
      });
      row.append(input, random);
      input.addEventListener("input", refresh);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !go.disabled) go.click(); });

      const foot = el("div", "mon-setup-foot");
      this.modLabel = el("span", "mon-mod", "");
      const go = el("button", "btn mon-golive", "GO LIVE");
      go.type = "button";
      go.addEventListener("click", () => this.goLive(picked, input.value.trim()));
      foot.append(this.modLabel, go);

      function refresh() {
        go.disabled = !picked || !input.value.trim();
        go.title = !picked ? "Pick a stream type first" : !input.value.trim() ? "Name the stream first" : "";
      }
      refresh();
      this.updateMod();
      body.append(list, label, row, foot);
    }

    updateMod() {
      if (this.modLabel) this.modLabel.textContent = this.playerName ? `Mod: ${this.playerName}` : "";
    }

    setPlayerName(name) {
      this.playerName = name;
      this.updateMod();
    }

    // GO LIVE: opens a "live" window that's glitched (for now).
    goLive(type, title) {
      if (!type || !title) return;
      const winTitle = `LIVE - ${type.kind}: ${title}`;
      if (this.wm.has("live")) {
        this.wm.setTitle("live", winTitle);
        this.wm.open("live");
      } else {
        const s = this.cfg.windows.stream;
        this.wm.add("live", {
          title: winTitle,
          box: { x: s.x + 60, y: Math.max(14, s.y - 120), w: 440, h: 260 },
          minSize: { w: 260, h: 160 },
          content: (body) => {
            body.classList.add("mon-glitched");
            const text = el("p", "mon-glitched-text", this.cfg.goLiveText);
            text.dataset.text = this.cfg.goLiveText;
            body.appendChild(text);
          },
        });
      }
      if (this.onGoLive) this.onGoLive(type, title);
    }

    // ---------- Minigames: a menu, then the picked game ----------
    gameUnlocked(g) {
      if (!g.locked) return true;
      if (this.unlocked && this.unlocked[g.id]) return true;
      // A secret: add ?<unlock> to the page's address (e.g. ?khetamari).
      return new URLSearchParams(location.search).has(g.unlock);
    }

    showGameMenu() {
      if (this.game) { this.game.destroy(); this.game = null; }
      const body = this.gamesBody;
      body.replaceChildren();
      body.className = body.className.replace(/\bkhet-body\b/, "").trim();
      body.classList.add("games-menu");
      this.wm.setTitle("minigames", "Minigames");
      body.appendChild(el("h2", "games-title", "Minigames"));
      const list = el("div", "games-list");
      for (const g of this.cfg.minigames) {
        const open = this.gameUnlocked(g);
        const b = el("button", `games-item${open ? "" : " is-locked"}`);
        b.type = "button";
        b.disabled = !open;
        b.append(el("span", "games-name", g.name), el("span", "games-sub", open ? g.blurb : g.lockedText));
        b.addEventListener("click", () => this.startGame(g));
        list.appendChild(b);
      }
      body.appendChild(list);
      // Typing the secret word while this menu is open unlocks a locked game.
      this.typed = "";
      if (!this.typingHooked) {
        this.typingHooked = true;
        window.addEventListener("keydown", (e) => {
          if (!this.gamesBody || !this.gamesBody.classList.contains("games-menu") || this.gamesBody.offsetParent === null) return;
          if (e.key.length !== 1) return;
          this.typed = (this.typed + e.key.toLowerCase()).slice(-20);
          for (const g of this.cfg.minigames) {
            if (g.locked && g.secret && this.typed.endsWith(g.secret) && !(this.unlocked || {})[g.id]) {
              this.unlocked = { ...(this.unlocked || {}), [g.id]: true };
              this.showGameMenu();
            }
          }
        });
      }
    }

    startGame(g) {
      const body = this.gamesBody;
      body.replaceChildren();
      body.classList.remove("games-menu");
      this.wm.setTitle("minigames", `Minigames - ${g.name}`);
      const opts = { assets: this.assets, playSound: this.playSound, onMenu: () => this.showGameMenu() };
      if (g.id === "roach") this.game = new RoachEndurers(body, { ...opts, config: this.roachConfig });
      if (g.id === "khetamari") this.game = new Khetamari(body, { ...opts, config: this.khetConfig });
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
        if (id === "trinkets" && this.closet) this.closet.closeDoor();
      }
    }

    // Side panels: the artist's banners (one per side) if there are any,
    // otherwise the edges of Bill's room, at 3x.
    async buildSides() {
      const a = this.assets;
      const b = a.monitor.sideBanners;
      if (b) {
        for (const side of ["left", "right"]) {
          const img = await loadImage(b[side]);
          const c = el("canvas", `mon-side mon-side-${side}`);
          c.width = SIDE;
          c.height = H;
          const ctx = c.getContext("2d");
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = b.fill || "#000";
          ctx.fillRect(0, 0, SIDE, H);
          if (img) {
            const w = img.width * b.scale, h = img.height * b.scale;
            ctx.drawImage(img, side === "left" ? 0 : SIDE - w, Math.round((H - h) / 2), w, h);
          }
          this.stage.appendChild(c);
        }
        return;
      }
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
