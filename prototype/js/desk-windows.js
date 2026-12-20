// ============================================================
// DESK WINDOWS — movable windows for Bill's monitor.
//
// Drag a window by its title bar; resize it from the bottom-right corner.
// The title bar's three buttons minimize, maximize and close. Taskbar tabs
// bring windows back, and the START menu reopens closed ones.
// ============================================================

(function () {
  const TITLE_H = 32; // title bar height at the monitor's 2x window art

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  class DeskWindows {
    // desk: the desktop element. tabs: where taskbar tabs go.
    // getScale: how much the monitor is scaled (to convert mouse movement).
    constructor({ desk, tabs, startButton, startMenu, area, getScale }) {
      this.desk = desk;
      this.tabs = tabs;
      this.startMenu = startMenu;
      this.area = area; // { w, h }: the space windows can use
      this.getScale = getScale;
      this.windows = new Map();
      this.order = [];
      this.z = 10;
      this.focused = null;

      startButton.addEventListener("click", (e) => { e.stopPropagation(); this.toggleStartMenu(); });
      document.addEventListener("pointerdown", (e) => {
        if (!this.startMenu.hidden && !this.startMenu.contains(e.target) && e.target !== startButton) this.startMenu.hidden = true;
      });
    }

    // Changes a window's title (title bar, taskbar tab and START menu).
    setTitle(id, title) {
      const w = this.windows.get(id);
      if (!w) return;
      w.title = title;
      const t = w.win.querySelector(".title-text");
      if (t) t.textContent = title;
      this.render();
    }

    // Adds a window. content(body) fills it. state: "open", "minimized" or "closed".
    add(id, { title, box, minSize = { w: 220, h: 140 }, state = "open", content, onResize }) {
      const win = el("div", "mon-win");
      win.dataset.win = id;
      const bar = el("div", "titlebar");
      bar.appendChild(el("span", "title-text", title));
      const buttons = el("div", "title-buttons");
      for (const [action, label] of [["minimize", "Minimize"], ["maximize", "Maximize"], ["close", "Close"]]) {
        const b = el("button", "tb-btn");
        b.type = "button";
        b.title = label;
        b.setAttribute("aria-label", `${label} ${title}`);
        b.addEventListener("click", (e) => { e.stopPropagation(); this[action](id); });
        buttons.appendChild(b);
      }
      bar.appendChild(buttons);
      const body = el("div", "os-body mon-body");
      const grip = el("div", "mon-grip");
      grip.setAttribute("aria-hidden", "true");
      win.append(bar, body, grip);
      this.desk.appendChild(win);

      const w = { id, title, win, body, box: { ...box }, minSize, state, max: false, onResize };
      this.windows.set(id, w);
      this.order.push(id);
      if (content) content(body);

      win.addEventListener("pointerdown", () => this.focus(id));
      this.dragOn(bar, w, "move");
      this.dragOn(grip, w, "resize");
      this.place(w);
      if (state === "open") this.focus(id);
      this.render();
      return w;
    }

    has(id) { return this.windows.has(id); }

    // Mouse/touch dragging for moving (title bar) or resizing (corner).
    dragOn(handle, w, mode) {
      handle.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.target.closest(".tb-btn") || w.max) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        const start = { x: e.clientX, y: e.clientY, box: { ...w.box } };
        const move = (ev) => {
          const s = this.getScale();
          const dx = (ev.clientX - start.x) / s;
          const dy = (ev.clientY - start.y) / s;
          if (mode === "move") {
            w.box.x = Math.round(Math.min(this.area.w - 80, Math.max(80 - w.box.w, start.box.x + dx)));
            w.box.y = Math.round(Math.min(this.area.h - TITLE_H, Math.max(0, start.box.y + dy)));
          } else {
            w.box.w = Math.round(Math.max(w.minSize.w, Math.min(this.area.w - w.box.x, start.box.w + dx)));
            w.box.h = Math.round(Math.max(w.minSize.h, Math.min(this.area.h - w.box.y, start.box.h + dy)));
          }
          this.place(w);
        };
        const up = () => {
          handle.removeEventListener("pointermove", move);
          handle.removeEventListener("pointerup", up);
          handle.removeEventListener("pointercancel", up);
          if (mode === "resize" && w.onResize) w.onResize();
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", up);
        handle.addEventListener("pointercancel", up);
      });
    }

    place(w) {
      const b = w.max ? { x: 0, y: 0, w: this.area.w, h: this.area.h } : w.box;
      Object.assign(w.win.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      w.win.hidden = w.state !== "open";
      w.win.classList.toggle("is-max", w.max);
    }

    focus(id) {
      const w = this.windows.get(id);
      if (!w || w.state !== "open") return;
      w.win.style.zIndex = ++this.z;
      this.focused = id;
      this.render();
    }

    open(id) {
      const w = this.windows.get(id);
      if (!w) return;
      w.state = "open";
      this.place(w);
      this.focus(id);
      if (w.onResize) w.onResize();
    }

    minimize(id) {
      const w = this.windows.get(id);
      w.state = "minimized";
      this.place(w);
      if (this.focused === id) this.focused = null;
      this.render();
    }

    maximize(id) {
      const w = this.windows.get(id);
      w.max = !w.max;
      this.place(w);
      this.focus(id);
      if (w.onResize) w.onResize();
    }

    close(id) {
      const w = this.windows.get(id);
      w.state = "closed";
      w.max = false;
      this.place(w);
      if (this.focused === id) this.focused = null;
      this.render();
    }

    // Taskbar tabs for open and minimized windows; the START menu lists all.
    render() {
      this.tabs.replaceChildren();
      for (const id of this.order) {
        const w = this.windows.get(id);
        if (w.state === "closed") continue;
        const tab = el("button", "mon-tab", w.title);
        tab.type = "button";
        tab.classList.toggle("is-active", w.state === "open" && this.focused === id);
        tab.classList.toggle("is-min", w.state === "minimized");
        tab.addEventListener("click", () => {
          if (w.state !== "open") this.open(id);
          else if (this.focused === id) this.minimize(id);
          else this.focus(id);
        });
        this.tabs.appendChild(tab);
      }
      this.startMenu.replaceChildren();
      for (const id of this.order) {
        const w = this.windows.get(id);
        const item = el("button", "mon-start-item", w.title);
        item.type = "button";
        item.addEventListener("click", () => { this.startMenu.hidden = true; this.open(id); });
        this.startMenu.appendChild(item);
      }
    }

    toggleStartMenu() {
      this.startMenu.hidden = !this.startMenu.hidden;
    }
  }

  window.DeskWindows = DeskWindows;
})();
