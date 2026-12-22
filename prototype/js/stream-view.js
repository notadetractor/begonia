// ============================================================
// STREAM VIEW — everything the player sees during a stream.
// It listens to StreamEvent and draws; it never decides game rules.
// ============================================================

(function () {
  const USER_COLORS = ["--u1", "--u2", "--u3", "--u4", "--u5", "--u6"];

  // Display names for stats, used in pop-ups, warnings and results.
  const STAT_NAMES = {
    followers: "Followers",
    money: "Money",
    selfRegard: "Self-Regard",
    paranoia: "Paranoia",
    rage: "Rage",
  };
  // The 0-220 stats shown with a bar, in screen order.
  const METER_STATS = ["selfRegard", "paranoia", "rage"];

  function colorFor(name) {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `var(${USER_COLORS[h % USER_COLORS.length]})`;
  }

  function formatClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function signed(n) {
    return n > 0 ? `+${n}` : `${n}`;
  }

  class StreamView {
    constructor(state, config, assets) {
      this.state = state;
      this.cfg = config;
      this.$ = (id) => document.getElementById(id);
      this.chatList = this.$("chat-list");
      this.bill = this.$("bill");
      this.caption = this.$("caption");
      this.items = new Map(); // chat id -> { li, bar, chat }
      this.onDelete = null;
      this.onStart = null;
      this.lastDanger = {};

      this.applyAssets(assets || {});
      this.$("start-button").addEventListener("click", () => this.onStart && this.onStart());
      this.$("again-button").addEventListener("click", () => this.onStart && this.onStart());
      this.$("end-again").addEventListener("click", () => this.onPlayAgain && this.onPlayAgain());
      this.chatList.addEventListener("click", (e) => {
        const row = e.target.closest(".chat-row");
        if (row && this.onDelete) this.onDelete(Number(row.dataset.id));
      });

      this.setupMeters();
      state.onChange((stats, changed) => this.renderStats(changed));
      this.renderStats({});
      this.renderSlot();
    }

    // Build Bill from his sprites, and the window art.
    applyAssets(assets) {
      applyUiSkin(assets.ui);
      const win = this.$("game-window");
      this.$("fullscreen-button").addEventListener("click", () => {
        try {
          if (document.fullscreenElement) document.exitFullscreen();
          else win.requestFullscreen().catch(() => {});
        } catch (e) { /* fullscreen not available here */ }
      });
      const q = (sel) => document.querySelector(sel);
      const layout = {
        area: q(".os-body"),
        header: q(".topbar"),
        row: q(".layout"),
        column: q(".stage-col"),
        stageWin: q(".stage-win"),
        below: [q(".progress"), q(".hud")],
        chat: q(".chat"),
      };
      this.setupIcons(assets.statIcons);
      this.setupAvatar(assets.avatar);
      this.rig = new StreamScene(this.$("bill-canvas"), this.$("stage"), assets.bill, assets.scene, this.cfg.bill, layout, this.cfg.layout);
    }

    // Draws each stat's mood-head icon: the face cropped out of the
    // artist's 64x64 head and enlarged with crisp pixels.
    setupIcons(statIcons) {
      if (!statIcons) return;
      const [x, y, w, h] = statIcons.crop;
      const k = statIcons.scale;
      for (const el of document.querySelectorAll(".stat-icon")) {
        const file = statIcons.icons[el.dataset.icon];
        if (!file) { el.hidden = true; continue; }
        el.style.width = `${w * k}px`;
        el.style.height = `${h * k}px`;
        el.style.backgroundImage = `url("${file}")`;
        el.style.backgroundSize = `${64 * k}px ${64 * k}px`;
        el.style.backgroundPosition = `${-x * k}px ${-y * k}px`;
      }
    }

    // The channel picture: Bill's grin, cropped and fitted inside the square.
    setupAvatar(def) {
      const el = this.$("avatar");
      if (!el || !def) return;
      const [x, y, w, h] = def.crop;
      el.textContent = "";
      el.style.backgroundImage = `url("${def.file}")`;
      el.style.backgroundRepeat = "no-repeat";
      el.style.backgroundSize = `${64 * def.scale}px ${64 * def.scale}px`;
      // Center the cropped face in the square.
      const box = def.box || 38;
      el.style.width = el.style.height = `${box}px`;
      el.style.backgroundPosition = `${Math.round((box - w * def.scale) / 2 - x * def.scale)}px ${Math.round((box - h * def.scale) / 2 - y * def.scale)}px`;
      el.style.imageRendering = "pixelated";
    }

    // Puts a tick on each bar where the 220 WARNING starts.
    setupMeters() {
      const max = this.cfg.stats.max;
      for (const key of METER_STATS) {
        const d = this.cfg.stats.danger[key];
        const mark = this.$(`mark-${key}`);
        if (d && mark) mark.style.left = `${(d.warnAt / max) * 100}%`;
      }
    }

    setStartEnabled(on, label) {
      const btn = this.$("start-button");
      btn.disabled = !on;
      btn.textContent = on ? "GO LIVE" : label || "GO LIVE";
    }

    // Shows what was loaded from data/*.csv, and any problems found.
    showContentReport(report) {
      const box = this.$("content-report");
      box.replaceChildren();
      const add = (tag, text, cls) => {
        const el = document.createElement(tag);
        el.textContent = text;
        if (cls) el.className = cls;
        box.appendChild(el);
        return el;
      };
      if (report.error) {
        add("p", report.error, "report-error");
        this.$("start-button").textContent = "Can't load chat";
        return;
      }
      const c = report.counts;
      const types = Object.keys(this.cfg.chatMix).map((t) => `${c[t]} ${t}`).join(", ");
      // The counts are for you, in the console (F12). Players only see problems.
      console.info(`Loaded ${types} messages, ${c.usernames} usernames, ${c.lines} lines.`);
      if (report.problems.length) {
        const list = add("ul", "", "report-problems");
        for (const problem of report.problems) {
          const li = document.createElement("li");
          li.textContent = problem;
          list.appendChild(li);
        }
      }
    }

    renderSlot() {
      this.$("slot-label").textContent = `Day ${this.state.day} · ${this.state.slotName}`;
    }

    renderStats(changed) {
      const stats = this.state.stats;
      const max = this.cfg.stats.max;
      this.$("stat-followers").textContent = stats.followers.toLocaleString();
      this.$("stat-money").textContent = `$${stats.money.toLocaleString()}`;
      this.$("viewers").textContent = `${stats.followers.toLocaleString()} followers`;

      for (const key of METER_STATS) {
        const value = stats[key];
        this.$(`stat-${key}`).textContent = value;
        this.$(`fill-${key}`).style.width = `${(value / max) * 100}%`;
        this.$(`band-${key}`).textContent = this.state.band(key);

        const danger = this.state.danger(key);
        const box = document.querySelector(`.stat[data-stat="${key}"]`);
        box.dataset.danger = danger;
        this.$(`flag-${key}`).textContent = danger === "alert" ? "220" : danger === "warning" ? "220 WARNING" : "";

        // Announce when a stat crosses into warning or alert.
        const before = this.lastDanger[key] || "ok";
        // (Not during Nightbot's takeover: it gets one banner at the very end.)
        if (danger !== before && danger !== "ok" && this.items.size && !this.inAfterStream) {
          this.banner(
            danger === "alert" ? `220 — ${STAT_NAMES[key]}` : `220 WARNING — ${STAT_NAMES[key]}`,
            danger
          );
        }
        this.lastDanger[key] = danger;
      }

      for (const key of Object.keys(changed)) {
        const box = document.querySelector(`.stat[data-stat="${key}"]`);
        if (!box) continue;
        box.classList.remove("bump-up", "bump-down");
        void box.offsetWidth; // restart the animation
        box.classList.add(changed[key] > 0 ? "bump-up" : "bump-down");
      }
      this.setMood();
    }

    setMood() {
      const r = this.state.stats.rage;
      const m = this.cfg.moods;
      this.bill.dataset.mood = r >= m.furiousAt ? "furious" : r >= m.annoyedAt ? "annoyed" : "smug";
    }

    reset() {
      this.items.clear();
      this.chatList.replaceChildren();
      this.caption.textContent = "";
      this.caption.hidden = true;
      this.$("start-screen").hidden = true;
      this.$("results-screen").hidden = true;
      this.$("progress-fill").style.width = "0%";
      this.$("chat-empty").hidden = false;
    }

    handle(type, data) {
      switch (type) {
        case "start": return this.onStreamStart(data);
        case "line": return this.showLine(data);
        case "chat": return this.addChat(data);
        case "read": return this.markRead(data.chat, data.effect);
        case "deleted": return this.markDeleted(data.chat, data.effect);
        case "tick": return this.onTick(data);
        case "end": return this.showResults(data);
      }
    }

    onStreamStart({ duration }) {
      const badge = this.$("live-badge");
      badge.textContent = "LIVE";
      badge.classList.add("is-live");
      this.$("clock").textContent = formatClock(duration);
    }

    showLine(line) {
      this.caption.hidden = false;
      this.caption.textContent = line.text;
      this.caption.classList.remove("enter");
      void this.caption.offsetWidth;
      this.caption.classList.add("enter");
      this.rig.setTalking(true);
      clearTimeout(this.talkTimer);
      // Talk for most of the line, then pause before the next one.
      this.talkTimer = setTimeout(() => this.rig.setTalking(false), Math.min(line.seconds * 700, 3500));
    }

    addChat(chat) {
      this.$("chat-empty").hidden = true;
      const li = document.createElement("li");
      li.className = "chat-item is-live";
      li.innerHTML = `
        <button class="chat-row" type="button" data-id="${chat.id}">
          <span class="chat-user"></span><span class="chat-text"></span>
          <span class="chat-del" aria-hidden="true">Delete</span>
        </button>
        <span class="chat-timer" aria-hidden="true"><span></span></span>`;
      li.querySelector(".chat-row").setAttribute("aria-label", `Delete message from ${chat.user}`);
      const user = li.querySelector(".chat-user");
      user.textContent = chat.user;
      user.style.color = colorFor(chat.user);
      li.querySelector(".chat-text").textContent = chat.text;
      this.chatList.appendChild(li);
      this.items.set(chat.id, { li, bar: li.querySelector(".chat-timer span"), chat });
      this.chatList.scrollTop = this.chatList.scrollHeight;
    }

    // Applies an effect to Bill's stats and shows what changed.
    applyEffect(effect) {
      const changed = this.state.apply(effect || {});
      let i = 0;
      for (const [key, n] of Object.entries(changed)) {
        // Self-Regard going up is good; everything else going up is bad.
        const good = key === "selfRegard" ? n > 0 : n < 0;
        this.pop(`${signed(n)} ${STAT_NAMES[key] || key}`, good ? "good" : "bad", i++);
      }
      return changed;
    }

    markRead(chat, effect) {
      const item = this.items.get(chat.id);
      if (!item) return;
      item.li.classList.replace("is-live", "is-read");
      item.li.querySelector(".chat-row").disabled = true;

      const changed = this.applyEffect(effect);
      if (changed.selfRegard) this.react(changed.selfRegard > 0 ? "pleased" : "hurt");
    }

    markDeleted(chat, effect) {
      const item = this.items.get(chat.id);
      if (!item) return;
      item.li.classList.replace("is-live", "is-deleted");
      item.li.querySelector(".chat-row").disabled = true;
      item.li.querySelector(".chat-text").textContent = "message deleted by a moderator";
      this.applyEffect(effect);
    }

    onTick({ time, duration }) {
      this.$("clock").textContent = formatClock(duration - time);
      this.$("progress-fill").style.width = `${(time / duration) * 100}%`;
      const delay = this.cfg.stream.readDelaySeconds;
      for (const { bar, chat } of this.items.values()) {
        if (chat.status !== "live") continue;
        const left = Math.max(0, (chat.readAt - time) / delay);
        bar.style.transform = `scaleX(${left})`;
      }
    }

    // Floating "+2 Self-Regard" text. Several at once are stacked.
    pop(text, kind, stack = 0) {
      const el = document.createElement("div");
      el.className = `pop pop-${kind}`;
      el.textContent = text;
      el.style.left = `${30 + Math.random() * 30}%`;
      el.style.marginTop = `${stack * 30}px`;
      this.$("pop-layer").appendChild(el);
      setTimeout(() => el.remove(), 1400);
    }

    // Big flashing message across the stream for the 220 WARNING / 220.
    // Only one at a time: a new one replaces whatever is showing.
    banner(text, level, seconds = 2.6) {
      for (const old of this.$("pop-layer").querySelectorAll(".alert-banner")) old.remove();
      const el = document.createElement("div");
      el.className = `alert-banner alert-${level}`;
      el.textContent = text;
      el.style.animationDuration = `${seconds}s`;
      this.$("pop-layer").appendChild(el);
      setTimeout(() => el.remove(), seconds * 1000);
    }

    // The one banner at the end of Nightbot's takeover: "220 — Rage".
    finalAlert(key, seconds) {
      this.banner(`220 — ${STAT_NAMES[key]}`, "alert", seconds);
    }

    react(kind) {
      this.rig.react(kind);
    }

    // ---------- After-stream (js/post-stream.js) ----------

    // Bill thinks the stream is over, but the LIVE badge stays on and the
    // clock counts up in red.
    startOvertime() {
      this.inAfterStream = true;
      this.$("live-badge").textContent = "LIVE";
      this.$("live-badge").classList.add("is-live");
      const clock = this.$("clock");
      clock.classList.add("is-overtime");
      const start = performance.now();
      clearInterval(this.overtimeTimer);
      const tick = () => {
        const s = Math.floor((performance.now() - start) / 1000);
        clock.textContent = `+${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      };
      tick();
      this.overtimeTimer = setInterval(tick, 250);
    }

    // A chat message after the stream: can't be deleted. Bots get a BOT tag.
    addAfterChat(user, text, isBot) {
      this.$("chat-empty").hidden = true;
      const li = document.createElement("li");
      li.className = `chat-item is-after${isBot ? " is-bot" : ""}`;
      li.innerHTML = `<div class="chat-row"><span class="chat-bot-tag" aria-hidden="true">BOT</span><span class="chat-user"></span><span class="chat-text"></span></div>`;
      if (!isBot) li.querySelector(".chat-bot-tag").remove();
      const userEl = li.querySelector(".chat-user");
      userEl.textContent = user;
      if (!isBot) userEl.style.color = colorFor(user);
      li.querySelector(".chat-text").textContent = text;
      this.chatList.appendChild(li);
      this.chatList.scrollTop = this.chatList.scrollHeight;
    }

    stopTalking() {
      clearTimeout(this.talkTimer);
      this.rig.setTalking(false);
    }

    startGlitch() {
      this.$("game-window").classList.add("is-glitching");
      this.$("glitch-layer").hidden = false;
      const canvas = this.$("glitch-static");
      const ctx = canvas.getContext("2d");
      const img = ctx.createImageData(canvas.width, canvas.height);
      // Static: random grey pixels, redrawn every frame.
      const draw = () => {
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.random() * 255;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        this.staticFrame = requestAnimationFrame(draw);
      };
      draw();
    }

    setGlitchStrength(t) {
      this.$("glitch-layer").style.setProperty("--glitch", t.toFixed(2));
    }

    stopGlitch() {
      cancelAnimationFrame(this.staticFrame);
      this.$("game-window").classList.remove("is-glitching");
      this.$("glitch-layer").hidden = true;
    }

    fadeToBlack(seconds) {
      const fade = this.$("fade-black");
      fade.hidden = false;
      fade.style.transitionDuration = `${seconds}s`;
      void fade.offsetWidth;
      fade.classList.add("is-black");
      return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    }

    // The black end card: title, lines and button text from js/config.js.
    showEndCard() {
      clearInterval(this.overtimeTimer);
      this.$("clock").classList.remove("is-overtime");
      this.$("live-badge").textContent = "OFFLINE";
      this.$("live-badge").classList.remove("is-live");
      const card = this.cfg.postStream.endCard;
      this.$("end-title").textContent = card.title;
      const lines = this.$("end-lines");
      lines.replaceChildren(...card.lines.map((text) => {
        const p = document.createElement("p");
        p.textContent = text;
        return p;
      }));
      this.$("end-card").hidden = false;
      this.$("end-again").textContent = card.button || "Continue";
      this.$("end-again").focus();
    }

    hideAfterStream() {
      this.inAfterStream = false;
      for (const old of this.$("pop-layer").querySelectorAll(".alert-banner")) old.remove();
      clearInterval(this.overtimeTimer);
      this.stopGlitch();
      this.$("clock").classList.remove("is-overtime");
      this.$("end-card").hidden = true;
      const fade = this.$("fade-black");
      fade.classList.remove("is-black");
      fade.hidden = true;
      this.rig.setInsane(false);
      this.rig.setFace(null);
      this.rig.setGlitch(0);
      this.rig.zoomTo(1, 0);
    }

    showResults(r) {
      clearTimeout(this.talkTimer);
      this.rig.setTalking(false);
      const badge = this.$("live-badge");
      badge.textContent = "OFFLINE";
      badge.classList.remove("is-live");
      this.$("clock").textContent = "0:00";
      this.$("progress-fill").style.width = "100%";

      const ch = (key) => r.changes[key] || 0;
      const sr = this.$("result-selfRegard");
      sr.textContent = signed(ch("selfRegard"));
      sr.dataset.tone = ch("selfRegard") > 0 ? "good" : ch("selfRegard") < 0 ? "bad" : "flat";

      const c = r.counts;
      this.$("result-verdict").textContent = this.verdict(r);
      this.$("result-caught").textContent = `${c.detractor.deleted} of ${c.detractor.total}`;
      this.$("result-missed").textContent = c.detractor.read;
      this.$("result-dents").textContent = c.dent.deleted;
      this.$("result-neutral").textContent = c.neutral.deleted;
      this.$("result-rage").textContent = signed(ch("rage"));
      this.$("result-paranoia").textContent = signed(ch("paranoia"));
      this.$("result-range").textContent =
        `Perfect moderation: ${signed(r.bestPossibleSelfRegard)} Self-Regard · ` +
        `No moderation: ${signed(r.unmoderatedSelfRegard)} Self-Regard`;
      this.$("results-screen").hidden = false;
      this.$("again-button").focus();
    }

    verdict(r) {
      const c = r.counts;
      if (c.detractor.read === 0 && c.dent.deleted === 0) return "Flawless. Bill thinks the internet loves him.";
      if (c.detractor.read === 0) return "No Detractors got through, but deleting his Dents made him suspicious.";
      if (c.detractor.read <= 2) return "A couple of Detractors slipped through. Bill noticed.";
      return "The Detractors ate him alive. He's going to take it out on you.";
    }
  }

  window.StreamView = StreamView;
})();
