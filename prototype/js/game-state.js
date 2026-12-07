// ============================================================
// GAME STATE — Bill's stats and where we are in the calendar.
// This is the one place stats are stored. Every system (streams,
// breaks, events) changes stats by calling state.apply({...}).
// ============================================================

(function () {
  const SLOTS = ["Day Stream", "Break", "Night Stream"];

  class GameState {
    // statConfig is GAME_CONFIG.stats: the 0-220 cap, band labels and danger levels.
    constructor(startingStats, statConfig) {
      this.stats = Object.assign({}, startingStats);
      this.statConfig = statConfig;
      this.day = 1;
      this.slotIndex = 0; // 0 = Day Stream, 1 = Break, 2 = Night Stream
      this.listeners = [];
    }

    get slotName() {
      return SLOTS[this.slotIndex];
    }

    // The stats that run from 0 to 220 (Self-Regard, Paranoia, Rage).
    isScaled(key) {
      return key in this.statConfig.danger;
    }

    // Apply a change like { selfRegard: -5, rage: +4 }.
    apply(delta) {
      const changed = {};
      for (const key of Object.keys(delta)) {
        if (!(key in this.stats) || !delta[key]) continue;
        const before = this.stats[key];
        let after = before + delta[key];
        if (this.isScaled(key)) after = Math.max(0, Math.min(this.statConfig.max, after));
        this.stats[key] = after;
        if (after !== before) changed[key] = after - before;
      }
      this.listeners.forEach((fn) => fn(this.stats, changed));
      return changed;
    }

    // "Very low" ... "Extreme" for a 0-220 stat.
    band(key) {
      const value = this.stats[key];
      let label = this.statConfig.bands[0].label;
      for (const b of this.statConfig.bands) if (value >= b.from) label = b.label;
      return label;
    }

    // "ok", "warning" (the 220 WARNING) or "alert" (220 reached).
    danger(key) {
      const d = this.statConfig.danger[key];
      if (!d) return "ok";
      const v = this.stats[key];
      if (d.direction === "high") return v >= d.alertAt ? "alert" : v >= d.warnAt ? "warning" : "ok";
      return v <= d.alertAt ? "alert" : v <= d.warnAt ? "warning" : "ok";
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    // Moves to the next part of the day. Not used by the stream prototype yet,
    // but this is where Day Stream -> Break -> Night Stream will be driven.
    advanceSlot() {
      this.slotIndex += 1;
      if (this.slotIndex >= SLOTS.length) {
        this.slotIndex = 0;
        this.day += 1;
      }
    }
  }

  window.GameState = GameState;
})();
