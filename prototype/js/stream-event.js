// ============================================================
// STREAM EVENT — the rules of a single stream. No drawing happens here.
//
// It builds the chat schedule, advances time, decides when Bill reads a
// message, and reports what happened through onEvent(type, data):
//   "line"    Bill starts a new line of the script
//   "chat"    a new chat message appears (can be deleted now)
//   "read"    Bill read a message; data.effect holds the stat changes
//   "deleted" the player deleted a message; data.effect holds the stat changes
//   "tick"    time moved forward
//   "end"     the stream finished; data holds the results
// Keeping rules apart from the display means the view (or the art) can
// change without touching the gameplay.
// ============================================================

(function () {
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Adds one effect ({ selfRegard: -5, rage: +4 }) into a running total.
  function addInto(total, effect) {
    for (const [stat, n] of Object.entries(effect || {})) total[stat] = (total[stat] || 0) + n;
  }

  class StreamEvent {
    constructor({ config, script, chatPool, onEvent, rng }) {
      this.cfg = config;
      this.emit = onEvent || function () {};
      this.rng = rng || Math.random;
      this.duration = config.stream.durationSeconds;
      this.time = 0;
      this.running = false;
      this.chats = this.buildChats(chatPool);
      this.lines = this.buildLines(script);
      this.lineIndex = -1;
      this.nextChat = 0;
      this.results = this.emptyResults();
    }

    emptyResults() {
      // Best case: you delete every message that would hurt Self-Regard.
      // Worst case: you delete nothing.
      let best = 0;
      let worst = 0;
      for (const chat of this.chats) {
        const sr = (chat.onRead && chat.onRead.selfRegard) || 0;
        if (sr > 0) best += sr;
        worst += sr;
      }
      const counts = {};
      for (const type of Object.keys(this.cfg.chatMix)) counts[type] = { total: 0, read: 0, deleted: 0 };
      for (const chat of this.chats) counts[chat.category].total++;
      return {
        changes: {},              // total stat changes this stream, e.g. { selfRegard: 12, rage: 8 }
        counts,                   // per type: how many appeared, were read, were deleted
        bestPossibleSelfRegard: best,
        unmoderatedSelfRegard: worst,
      };
    }

    buildChats(pool) {
      const s = this.cfg.stream;
      let list = [];
      for (const [category, def] of Object.entries(this.cfg.chatMix)) {
        const choices = shuffle((pool.messages[category] || []).slice(), this.rng);
        if (!choices.length) {
          if (def.count > 0) console.warn(`No chat messages written for type "${category}".`);
          continue;
        }
        for (let i = 0; i < def.count; i++) {
          const m = choices[i % choices.length];
          list.push({
            category,
            text: m.text,
            user: m.username || "",       // filled in below if blank
            onRead: def.onRead || {},
            onDelete: def.onDelete || {},
          });
        }
      }
      // Special chatters (js/config.js, specialChatters): 1-2 of their own messages each.
      const sp = this.cfg.specialChatters;
      if (sp && sp.names) {
        for (const name of sp.names) {
          const own = [];
          for (const [category, msgs] of Object.entries(pool.special || {})) {
            for (const m of msgs) if (m.username === name) own.push({ category, m });
          }
          if (!own.length) continue;
          shuffle(own, this.rng);
          const n = Math.min(own.length, sp.min + Math.floor(this.rng() * (sp.max - sp.min + 1)));
          for (let i = 0; i < n; i++) {
            const { category, m } = own[i];
            const def = this.cfg.chatMix[category] || {};
            list.push({ category, text: m.text, user: name, onRead: def.onRead || {}, onDelete: def.onDelete || {} });
          }
        }
      }
      list = shuffle(list, this.rng);

      // Messages without a named chatter get a random username.
      const users = shuffle(pool.usernames.slice(), this.rng);
      let u = 0;
      for (const chat of list) if (!chat.user) chat.user = users[u++ % users.length];

      // Arrival times, 1.5-2 seconds apart. If the last message wouldn't be
      // read before the stream ends, squeeze the gaps slightly so it is.
      const times = [];
      let t = s.firstChatAt;
      for (let i = 0; i < list.length; i++) {
        times.push(t);
        t += s.chatIntervalMin + this.rng() * (s.chatIntervalMax - s.chatIntervalMin);
      }
      const lastAllowed = this.duration - s.readDelaySeconds - 0.5;
      const lastTime = times[times.length - 1];
      if (lastTime > lastAllowed && lastTime > s.firstChatAt) {
        const squeeze = (lastAllowed - s.firstChatAt) / (lastTime - s.firstChatAt);
        for (let i = 0; i < times.length; i++) times[i] = s.firstChatAt + (times[i] - s.firstChatAt) * squeeze;
      }

      list.forEach((chat, i) => {
        chat.id = i + 1;
        chat.at = times[i];
        chat.readAt = times[i] + s.readDelaySeconds;
        chat.status = "queued"; // queued -> live -> read | deleted
      });
      return list;
    }

    buildLines(script) {
      const items = (script.lines || []).map((l) => (typeof l === "string" ? { text: l } : Object.assign({}, l)));
      const fixed = items.reduce((sum, l) => sum + (l.seconds || 0), 0);
      const flexCount = items.filter((l) => !l.seconds).length;
      const each = flexCount ? Math.max(0, (this.duration - fixed) / flexCount) : 0;
      let t = 0;
      return items.map((l) => {
        const seconds = l.seconds || each;
        const line = { text: l.text, at: t, seconds };
        t += seconds;
        return line;
      });
    }

    start() {
      this.running = true;
      this.emit("start", { duration: this.duration });
    }

    update(dt) {
      if (!this.running) return;
      this.time = Math.min(this.time + dt, this.duration);

      while (this.nextChat < this.chats.length && this.chats[this.nextChat].at <= this.time) {
        const chat = this.chats[this.nextChat++];
        chat.status = "live";
        this.emit("chat", chat);
      }

      for (const chat of this.chats) {
        if (chat.status === "live" && chat.readAt <= this.time) this.read(chat);
      }

      let idx = this.lineIndex;
      while (idx + 1 < this.lines.length && this.lines[idx + 1].at <= this.time) idx++;
      if (idx !== this.lineIndex) {
        this.lineIndex = idx;
        this.emit("line", Object.assign({ index: idx }, this.lines[idx]));
      }

      this.emit("tick", { time: this.time, duration: this.duration });

      if (this.time >= this.duration) this.finish();
    }

    read(chat) {
      chat.status = "read";
      const r = this.results;
      r.counts[chat.category].read++;
      addInto(r.changes, chat.onRead);
      this.emit("read", { chat, effect: chat.onRead });
    }

    deleteChat(id) {
      const chat = this.chats.find((c) => c.id === id);
      if (!this.running || !chat || chat.status !== "live") return false;
      chat.status = "deleted";
      const r = this.results;
      r.counts[chat.category].deleted++;
      addInto(r.changes, chat.onDelete);
      this.emit("deleted", { chat, effect: chat.onDelete });
      return true;
    }

    // Skip to the end: unread messages are dropped (not read), then the
    // stream ends as usual, which starts the after-stream.
    skip() {
      if (!this.running) return;
      for (const chat of this.chats) if (chat.status === "queued") chat.status = "skipped";
      this.running = false;
      this.emit("end", this.results);
    }

    finish() {
      // Anything Bill hasn't read yet gets read now, so totals stay predictable.
      for (const chat of this.chats) {
        if (chat.status === "queued") {
          chat.status = "live";
          this.emit("chat", chat);
        }
        if (chat.status === "live") this.read(chat);
      }
      this.running = false;
      this.emit("end", this.results);
    }
  }

  window.StreamEvent = StreamEvent;
})();
