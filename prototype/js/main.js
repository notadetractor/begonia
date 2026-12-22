// ============================================================
// MAIN — loads the content, wires the pieces together and runs the game loop.
// ============================================================

(async function () {
  const state = new GameState(GAME_CONFIG.startingStats, GAME_CONFIG.stats);
  const view = new StreamView(state, GAME_CONFIG, window.ASSET_MANIFEST);

  // For testing: in the browser's console (F12), try
  //   game.state.apply({ rage: 150 })     to push a stat up
  //   game.state.apply({ selfRegard: -80 }) to push one down
  const music = new StreamMusic(GAME_CONFIG.music, document.getElementById("music-button"));
  const billSounds = new BillSounds(GAME_CONFIG.billSounds, music);
  renderCredits(document.getElementById("site-footer"), GAME_CONFIG.credits);
  window.game = { state, view, music };

  // The disclaimer comes first (click or press a key to skip).
  await showDisclaimer(GAME_CONFIG.disclaimer);

  // The joke loading screen plays while everything else loads.
  // Turn it off with loadingScreen.enabled in js/config.js.
  const loadingRoot = document.getElementById("loading-screen");
  const loadingProblems = [];
  let loadingRows = [];
  if (GAME_CONFIG.loadingScreen.enabled) {
    try {
      const screen = new LoadingScreen(loadingRoot, window.ASSET_MANIFEST.loadingScreen, GAME_CONFIG.loadingScreen, GAME_CONFIG.bill);
      const script = await loadLoadingScript(
        GAME_CONFIG.loadingScreen.file,
        ["swivel", "flipoff", "flipoff1", "front", "threequarter"],
        Object.keys(window.ASSET_MANIFEST.loadingScreen.heads)
      );
      loadingProblems.push(...script.problems);
      loadingRows = script.rows;
      screen.play(script.rows); // not awaited: the game loads underneath
    } catch (err) {
      console.warn(err.message);
      loadingRoot.hidden = true;
    }
  } else {
    loadingRoot.hidden = true;
  }

  // Read chat messages, usernames and Bill's lines from the CSV files in data/.
  const chatTypes = Object.keys(GAME_CONFIG.chatMix);
  let content;
  try {
    view.setStartEnabled(false, "Loading chat…");
    content = await loadContent(GAME_CONFIG.content, chatTypes);
  } catch (err) {
    console.error(err);
    view.showContentReport({ error: err.message });
    return;
  }

  content.problems.push(...loadingProblems);

  // The after-stream: Nightbot's roadmap, the 220 meltdown and the glitch.
  let postRows = null;
  if (GAME_CONFIG.postStream.enabled) {
    try {
      const post = await loadPostStream(GAME_CONFIG.postStream.file, Object.keys(window.ASSET_MANIFEST.bill.faces));
      postRows = post.rows;
      content.problems.push(...post.problems);
    } catch (err) {
      content.problems.push(err.message);
    }
  }

  // Not an error, but worth knowing: too few messages means repeats in one stream.
  for (const type of chatTypes) {
    const need = GAME_CONFIG.chatMix[type].count;
    if (content.counts[type] < need) {
      content.problems.push(
        `Only ${content.counts[type]} ${type} messages, but each stream uses ${need}. Some will repeat.`
      );
    }
  }
  view.showContentReport(content);
  view.setStartEnabled(true);

  let stream = null;
  let lastFrame = 0;

  function startStream() {
    stream = new StreamEvent({
      config: GAME_CONFIG,
      script: content.script,
      chatPool: content.chatPool,
      onEvent: (type, data) => {
        if (type === "end") music.stop();
        if (type === "read") billSounds.onRead(data.chat.category);
        if (type === "deleted") {
          const ds = GAME_CONFIG.deleteSounds;
          if (ds) {
            const s = ds.goodTypes.includes(data.chat.category) ? ds.good : ds.bad;
            if (s === "good" || s === "bad") music.playBlip(s, ds.volume);
            else music.playSfx(s, ds.volume);
          }
        }
        // When the stream ends, play the after-stream instead of the results.
        if (type === "end" && postRows) return startAfterStream();
        view.handle(type, data);
      },
    });
    view.reset();
    billSounds.reset();
    stream.start();
    music.start();
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    // Cap the step so a hidden tab or a slow frame doesn't skip gameplay.
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    stream.update(dt * gameSpeed());
    if (stream.running) requestAnimationFrame(loop);
  }

  // SPEED: cycles through GAME_CONFIG.speeds. Remembered in this browser.
  const speeds = GAME_CONFIG.speeds || [1];
  let speedIndex = 0;
  try { speedIndex = Math.max(0, speeds.indexOf(parseFloat(localStorage.getItem("gameSpeed")))); } catch (e) { /* no storage here */ }
  const speedBtn = document.getElementById("speed-button");
  function gameSpeed() { return speeds[speedIndex] || 1; }
  function showSpeed() {
    speedBtn.textContent = `SPEED ${gameSpeed()}x`;
    speedBtn.setAttribute("aria-label", `Chat speed ${gameSpeed()} times. Click to change.`);
  }
  speedBtn.addEventListener("click", () => {
    speedIndex = (speedIndex + 1) % speeds.length;
    try { localStorage.setItem("gameSpeed", String(gameSpeed())); } catch (e) { /* no storage here */ }
    showSpeed();
  });
  showSpeed();
  window.game.speed = gameSpeed;

  // SKIP TO NIGHTBOT: before or during the stream, jump to the after-stream.
  const skipBtn = document.getElementById("skip-button");
  skipBtn.addEventListener("click", () => {
    if (!stream || !stream.running) {
      const go = document.getElementById("start-button");
      if (go.disabled) return;   // chat hasn't loaded yet
      go.click();
    }
    if (stream && stream.running) stream.skip();
  });

  function startAfterStream() {
    skipBtn.hidden = true;
    const post = new PostStream({
      config: GAME_CONFIG.postStream,
      state,
      view,
      scene: view.rig,
      usernames: content.chatPool.usernames,
      // The sound column: a name like seal_laugh means assets/audio/sfx/seal_laugh.mp3.
      speed: gameSpeed,
      playSound: (name) => music.playSfx(name.includes("/") ? name : `assets/audio/sfx/${name}.mp3`),
    });
    post.run(postRows);
  }

  // "Continue" on the end card: fresh stats, then Bill's monitor.
  // "Go live" on the monitor starts a new stream.
  let rgbPokes = { byRegion: {} };
  try {
    const pokes = await loadRgbPokes(GAME_CONFIG.rgb.file, Object.keys(window.ASSET_MANIFEST.bill.faces));
    rgbPokes = pokes;
    content.problems.push(...pokes.problems);
  } catch (err) {
    content.problems.push(err.message);
  }
  view.showContentReport(content); // again, now including rgb_pokes.csv
  const monitor = new Monitor(document.getElementById("monitor"), {
    config: GAME_CONFIG.monitor,
    assets: window.ASSET_MANIFEST,
    state,
    rgbConfig: GAME_CONFIG.rgb,
    rgbPokes,
    loadingRows,
    billConfig: GAME_CONFIG.bill,
    trinketConfig: GAME_CONFIG.trinkets,
    khetConfig: GAME_CONFIG.khetamari,
    roachConfig: GAME_CONFIG.roachEndurers,
    playSound: (file) => music.playSfx(file),
  });

  window.game.monitor = monitor;

  // Bill's sounds every few clicks on his monitor (config: monitorSounds).
  {
    const ms = GAME_CONFIG.monitorSounds;
    let clicks = 0;
    document.getElementById("monitor").addEventListener("pointerdown", (e) => {
      if (!ms || !ms.sounds.length || e.target.closest(".khet-box")) return;
      clicks++;
      if (clicks % ms.everyClicks !== 0) return;
      music.playSfx(ms.sounds[Math.floor(Math.random() * ms.sounds.length)], ms.volume);
    });
  }
  monitor.setPlayerName(loadPlayerName());
  view.onPlayAgain = async () => {
    // Ask for the player's sock account name before Bill's monitor.
    const name = await askPlayerName(GAME_CONFIG.playerName, loadPlayerName());
    monitor.setPlayerName(name);
    state.apply(Object.fromEntries(
      Object.entries(GAME_CONFIG.startingStats).map(([k, v]) => [k, v - state.stats[k]])
    ));
    // The name box fades away on black, then the monitor fades in over it.
    // Only then is the stream screen behind it reset, so nothing flashes.
    const screen = document.getElementById("name-screen");
    screen.classList.add("is-leaving");
    await new Promise((r) => setTimeout(r, 350));
    await monitor.show(GAME_CONFIG.playerName.fadeSeconds ?? 0.8);
    view.hideAfterStream();
    screen.hidden = true;
    skipBtn.hidden = true;
    speedBtn.hidden = true;  // nothing to skip on Bill's monitor
    screen.classList.remove("is-leaving");
  };
  // GO LIVE on the monitor: the Stream window loads forever (see monitor.js).
  monitor.onGoLive = () => music.stop();

  function showDisclaimer(cfg) {
    const box = document.getElementById("disclaimer");
    if (!cfg || !cfg.enabled || !box) return Promise.resolve();
    box.replaceChildren();
    for (const line of cfg.lines) {
      const p = document.createElement("p");
      p.textContent = line;
      box.appendChild(p);
    }
    box.hidden = false;
    box.focus();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        box.classList.add("is-leaving");
        setTimeout(() => { box.hidden = true; box.classList.remove("is-leaving"); resolve(); }, 400);
        window.removeEventListener("keydown", finish);
      };
      box.addEventListener("click", finish, { once: true });
      window.addEventListener("keydown", finish);
      setTimeout(finish, (cfg.seconds || 7) * 1000);
    });
  }

  // The sock account name: remembered in this browser.
  function loadPlayerName() {
    try { return localStorage.getItem("playerName") || ""; } catch (e) { return ""; }
  }
  function askPlayerName(cfg, current) {
    return new Promise((resolve) => {
      const screen = document.getElementById("name-screen");
      const input = document.getElementById("name-input");
      const form = document.getElementById("name-form");
      document.getElementById("name-title").textContent = cfg.title;
      document.getElementById("name-ok").textContent = cfg.button;
      input.placeholder = cfg.placeholder;
      input.maxLength = cfg.maxLength;
      input.value = current || "";
      screen.hidden = false;
      input.focus();
      form.onsubmit = (e) => {
        e.preventDefault();
        // Usernames: letters, numbers and _ only. Spaces become _.
        let name = input.value.trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9_]/g, "").slice(0, cfg.maxLength);
        if (!name) name = cfg.placeholder;
        try { localStorage.setItem("playerName", name); } catch (err) { /* no storage here */ }
        resolve(name); // the screen stays black until the monitor has faded in
      };
    });
  }

  view.onStart = startStream;
  view.onDelete = (id) => stream && stream.deleteChat(id);
})();
