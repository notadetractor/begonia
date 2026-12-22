// ============================================================
// AFTER-STREAM — the stream "ends", but Bill forgot to go offline.
//
// Nightbot keeps posting (data/post_stream.csv). Each message winds Bill
// up until his Rage hits exactly 220, then the screen glitches, fades to
// black, and the end card shows. Settings are in js/config.js under
// postStream.
//
// Rage: the "rage" column is each message's SHARE of the climb, not a
// fixed amount. However much Rage Bill has when the after-stream starts,
// the climb is split between the messages by share, so the last one
// always lands on exactly 220.
// ============================================================

(function () {
  // Reads data/post_stream.csv into rows, reporting mistakes.
  async function loadPostStream(path, faces) {
    const problems = [];
    const records = await window.loadTable(path, ["after", "message"], problems);
    const rows = [];
    for (const rec of records) {
      const where = `post_stream.csv row ${rec._row}`;
      const after = rec.after === "" ? 0 : parseFloat(rec.after);
      if (!(after >= 0)) { problems.push(`${where}: after "${rec.after}" isn't a number of seconds, so the row was skipped.`); continue; }
      const num = (name) => {
        if (!rec[name]) return 0;
        const n = parseFloat(rec[name]);
        if (Number.isNaN(n)) { problems.push(`${where}: ${name} "${rec[name]}" isn't a number, so it counts as 0.`); return 0; }
        return n;
      };
      let face = (rec.bill_face || "").toLowerCase();
      if (face && !faces.includes(face)) { problems.push(`${where}: bill_face "${rec.bill_face}" isn't one of ${faces.join(", ")}, so it was ignored.`); face = ""; }
      if (rec.message && !rec.username) problems.push(`${where}: has a message but no username, so it's posted by Nightbot.`);
      rows.push({
        after,
        username: rec.username || (rec.message ? "Nightbot" : ""),
        message: rec.message || "",
        rage: Math.max(0, num("rage")),
        paranoia: num("paranoia"),
        billLine: rec.bill_line || "",
        face,
        sound: rec.sound || "",
      });
    }
    problems.forEach((p) => console.warn(p));
    return { rows, problems };
  }

  class PostStream {
    constructor({ config, state, view, scene, usernames, playSound, speed }) {
      this.speed = speed || (() => 1);
      this.playSound = playSound || (() => {});
      this.cfg = config;
      this.state = state;
      this.view = view;
      this.scene = scene;
      this.usernames = usernames;
    }

    // Waits are shortened by the SPEED button (2x = half as long).
    wait(seconds) {
      return new Promise((resolve) => setTimeout(resolve, (seconds * 1000) / this.speed()));
    }

    async run(rows) {
      PostStream.runCount = (PostStream.runCount || 0) + 1;
      const max = this.state.statConfig.max;
      const view = this.view;
      view.startOvertime();

      // Split the Rage climb between the messages by their share.
      const totalShare = rows.reduce((sum, r) => sum + r.rage, 0);
      const climb = Math.max(0, max - this.state.stats.rage);
      let sharesSoFar = 0;
      let rageGiven = 0;

      // Extra laughs: random Nightbot rows after the first row with a sound.
      const extra = new Set();
      const xl = this.cfg.extraLaughs;
      if (xl && xl.count > 0) {
        const first = rows.findIndex((r) => r.sound);
        const bot = (r) => this.cfg.botNames.some((b) => b.toLowerCase() === r.username.toLowerCase());
        const options = rows.map((r, i) => i).filter((i) => i > first + 1 && !rows[i].sound && bot(rows[i]));
        for (let n = 0; n < xl.count && options.length; n++) {
          extra.add(options.splice(Math.floor(Math.random() * options.length), 1)[0]);
        }
      }

      for (const [index, row] of rows.entries()) {
        await this.wait(row.after);
        if (row.face) this.scene.setFace(row.face);

        // sound: "seal_laugh" plays now; "seal_laugh@3" plays 3 seconds later.
        const sound = row.sound || (extra.has(index) ? xl.sound : "");
        if (sound) {
          const [name, delay] = sound.split("@");
          setTimeout(() => this.playSound(name.trim()), ((parseFloat(delay) || 0) * 1000) / this.speed());
        }
        if (row.message) {
          const user = row.username.toLowerCase() === "random"
            ? this.usernames[Math.floor(Math.random() * this.usernames.length)]
            : row.username;
          const isBot = this.cfg.botNames.some((b) => b.toLowerCase() === user.toLowerCase());
          // "first | second": the options take turns, one per after-stream.
          const options = row.message.split("|").map((t) => t.trim()).filter(Boolean);
          const message = options[(PostStream.runCount - 1) % options.length] || row.message;
          view.addAfterChat(user, message, isBot);
        }

        const effect = {};
        if (row.rage > 0 && totalShare > 0) {
          sharesSoFar += row.rage;
          // Round as we go, and give the exact remainder at the end.
          const target = Math.round((climb * sharesSoFar) / totalShare);
          effect.rage = target - rageGiven;
          rageGiven = target;
        }
        if (row.paranoia) effect.paranoia = row.paranoia;
        if (Object.keys(effect).length) {
          view.applyEffect(effect);
          if (effect.rage) this.scene.react("hurt");
        }

        if (row.billLine) view.showLine({ text: row.billLine, seconds: 3 });
      }

      // Make sure he's at exactly 220, then lose it.
      if (this.state.stats.rage < max) view.applyEffect({ rage: max - this.state.stats.rage });
      // Always exactly one banner here, shown while the last message is read.
      view.finalAlert("rage", (this.cfg.lastMessageSeconds || 0) / this.speed() + 0.8);
      await this.wait(this.cfg.lastMessageSeconds || 0);
      await this.meltdown();
    }

    async meltdown() {
      const c = this.cfg;
      this.scene.setInsane(true);
      this.view.stopTalking();
      this.scene.zoomTo(c.zoom, c.zoomSeconds);
      await this.wait(c.insaneSeconds);

      // Glitch builds up, then everything fades to black.
      this.view.startGlitch();
      const start = performance.now();
      await new Promise((resolve) => {
        const step = (now) => {
          const t = Math.min((now - start) / 1000 / c.glitchSeconds, 1);
          this.scene.setGlitch(0.25 + 0.75 * t);
          this.view.setGlitchStrength(t);
          if (t < 1) requestAnimationFrame(step); else resolve();
        };
        requestAnimationFrame(step);
      });
      await this.view.fadeToBlack(c.fadeSeconds);
      this.scene.setGlitch(0);
      this.view.stopGlitch();
      this.view.showEndCard();
    }
  }

  window.PostStream = PostStream;
  window.loadPostStream = loadPostStream;
})();
