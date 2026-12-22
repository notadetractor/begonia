// ============================================================
// GAME CONFIG — all the tuning numbers live here.
// Change values in this file to rebalance the game.
// ============================================================

window.GAME_CONFIG = {
  // Where the game reads its words from. Edit these files in Excel,
  // Google Sheets or VS Code; see data/README.md.
  content: {
    chatMessages: "data/chat_messages.csv",
    chatUsernames: "data/chat_usernames.csv",
    streamerScript: "data/streamer_script.csv",
  },

  stream: {
    durationSeconds: 90,   // how long a stream lasts (at speed 1x)
    firstChatAt: 2.0,      // seconds before the first chat appears
    chatIntervalMin: 3.5,  // shortest gap between chat messages (seconds)
    chatIntervalMax: 4.5,  // longest gap between chat messages (seconds)
    readDelaySeconds: 9,   // how long you have to delete a message before Bill reads it
  },

  // The SPEED button at the top cycles through these. 1 = normal (the
  // timings above); 2 = everything twice as fast, Nightbot included.
  speeds: [1, 1.5, 2],

  // ------------------------------------------------------------
  // STATS
  // ------------------------------------------------------------
  // Self-Regard, Paranoia and Rage run from 0 to 220 (the "220" alert).
  // Followers and Money are plain numbers with no cap.
  stats: {
    max: 220,
    // Labels for ranges of the 0-220 stats (NSO's bands, doubled).
    bands: [
      { from: 0,   label: "Very low" },
      { from: 40,  label: "Low" },
      { from: 80,  label: "Moderate" },
      { from: 120, label: "High" },
      { from: 160, label: "Very high" },
      { from: 200, label: "Extreme" },
    ],
    // When each stat shows the "220 WARNING", and when it hits "220".
    // Rage and Paranoia are dangerous when HIGH; Self-Regard when LOW.
    danger: {
      rage:       { direction: "high", warnAt: 180, alertAt: 220 },
      paranoia:   { direction: "high", warnAt: 180, alertAt: 220 },
      selfRegard: { direction: "low",  warnAt: 44,  alertAt: 17 },
    },
  },

  // Bill's stats at the start of the game.
  startingStats: {
    followers: 1651,
    money: 37,
    selfRegard: 100,
    paranoia: 40,
    rage: 40,
  },

  // ------------------------------------------------------------
  // CHAT
  // ------------------------------------------------------------
  // How many of each kind of message appear per stream, and what each does.
  //   onRead:   applied when Bill reads the message (you didn't delete it)
  //   onDelete: applied when you delete it
  // The names (dent, neutral, detractor) are the values allowed in the
  // "type" column of data/chat_messages.csv.
  //
  // With these numbers:
  //   10 dents      x +2 Self-Regard = +20 (the best possible stream)
  //    6 detractors x -5 Self-Regard = -30
  //   If nobody moderates, the stream nets 20 - 30 = -10 Self-Regard.
  chatMix: {
    dent: {
      count: 7,
      onRead:   { selfRegard: +3, rage: -1 },          // praise calms him down a little
      onDelete: { paranoia: +4, selfRegard: -1 },      // "why are my mods deleting my fans?"
    },
    neutral: {
      count: 8,
      onRead:   { selfRegard: +1, paranoia: +1 },      // attention is nice... but why are they asking that?
      onDelete: { paranoia: +1 },
    },
    detractor: {
      count: 5,
      onRead:   { selfRegard: -6, rage: +5, paranoia: +3 },
      onDelete: { rage: -1 },                          // one less troll
    },
  },

  // The joke loading screen when the page opens (data/loading_screen.csv).
  loadingScreen: {
    enabled: true,          // false = skip straight to the game
    file: "data/loading_screen.csv",
  },

  // After the stream "ends": Nightbot keeps posting until Bill hits 220,
  // the screen glitches and fades to black (data/post_stream.csv).
  postStream: {
    enabled: true,            // false = show the normal results screen instead
    file: "data/post_stream.csv",
    botNames: ["Nightbot"],   // usernames shown as bots (BOT tag, green)
    // Extra laughs at random Nightbot messages (after the first sound in the csv).
    // count: 0 = none, so the seal laugh plays just once.
    extraLaughs: { count: 0, sound: "seal_laugh" },
    zoom: 3,                  // at 220 the camera zooms this much onto his face
    zoomSeconds: 0.5,         // how fast it zooms
    lastMessageSeconds: 2.5,  // extra time to read the last message before he snaps
    insaneSeconds: 1.8,       // how long his insane face shows before the glitch
    glitchSeconds: 3.5,       // how long the glitch builds up
    fadeSeconds: 1.5,         // fade to black
    // The end card on black. The first line is shown bigger.
    endCard: {
      title: "No, I'm Not a Detractor",
      lines: ["Coming 2027"],
      button: "Continue",     // goes to Bill's monitor
    },
  },

  // Music while Bill is live. It fades in when the stream starts and fades out
  // when it ends. Put the file in assets/audio/ as .mp3 or .ogg (not .wav:
  // .wav files go to Git LFS and wouldn't load on GitHub Pages).
  // If the file is missing, the game just plays without music.
  music: {
    enabled: true,
    file: "assets/audio/stream_music.mp3",
    volume: 0.4,            // 0 to 1
    fadeInSeconds: 2.5,
    fadeOutSeconds: 3,
    sfxVolume: 0.7,         // sound effects (0 to 1); the SOUND button mutes both
  },

  // A sound when you delete a message: good for the types in goodTypes
  // (trolls), bad for anything else (a dent or a normal chatter).
  // Use "good"/"bad" for the built-in blips, or a file path to an .mp3.
  deleteSounds: {
    goodTypes: ["detractor"],
    good: "good",
    bad: "bad",
    volume: 0.25,
  },

  // Bill's reaction sounds while he reads chat. When he reads a message of
  // a type in onReadTypes, there's a chance (0 to 1) he plays one of these.
  // Each one plays at most maxEach times per stream.
  billSounds: {
    onReadTypes: ["detractor"],
    chance: 0.45,
    maxEach: 2,
    minGapSeconds: 5,       // at least this long between two of them
    sounds: [
      { file: "assets/audio/sfx/nuh.mp3" },
      { file: "assets/audio/sfx/hissbuzz.mp3" },
    ],
  },

  // Bill's sounds when you click around his monitor: one plays every
  // everyClicks clicks (picked at random from sounds). Clicks inside the
  // minigame don't count.
  monitorSounds: {
    everyClicks: 6,
    volume: 0.6,
    sounds: ["assets/audio/sfx/nuh.mp3", "assets/audio/sfx/hissbuzz.mp3"],
  },

  // Roach Endurers: a Vampire Survivors-style minigame. Bill attacks on his
  // own (spit at first); survive for seconds. Upgrades come at each level.
  roachEndurers: {
    title: "Roach Endurers",
    intro: [],   // lines under the title before START (none, like Vampire Survivors)
    winTitle: "Bill endured!",
    winText: "The swarm retreats. For now.",
    loseTitle: "The swarm won.",
    loseText: "Bill has been overrun by his own stuff.",
    killWord: "squashed",
    seconds: 180,
    body: "assets/sprites/dsp_body_front.png",
    faces: {
      neutral: "assets/sprites/dsp_head_front_neutral.png",
      angry: "assets/sprites/dsp_head_front_angry.png",
      raging: "assets/sprites/dsp_head_front_raging.png",
      grin: "assets/sprites/dsp_head_front_grin.png",
    },
    player: { hp: 100, speed: 72, magnet: 40 },
    spit: { damage: 10, every: 0.75, speed: 170 },
    snort: { damage: 7, every: 3, count: 6, speed: 120 },
    // The swarm: each enemy is a random picture from sprites.
    roach: { hp: 9, speedMin: 20, speedMax: 34, damage: 4, xp: 1, toughenOverTime: 2,
      sprites: ["assets/ui/icons/trinket_cologne1.png", "assets/ui/icons/trinket_cologne2.png", "assets/ui/icons/trinket_cologne3.png", "assets/ui/icons/trinket_cologne4.png", "assets/ui/icons/trinket_ghost.png", "assets/ui/icons/trinket_youtube.png"] },
    // Bigger, tougher ones that show up after a while.
    bigRoach: { hp: 45, speedMin: 16, speedMax: 24, damage: 14, xp: 5, after: 60, chance: 0.08,
      sprites: ["assets/ui/icons/trinket_rambo.png", "assets/ui/icons/trinket_crown.png"] },
    spawn: { startPerSecond: 0.6, endPerSecond: 5, max: 180 },
    swarms: [60, 120, 165],   // seconds when a ring of roaches surrounds Bill
    swarmSize: 36,
    xpToLevel: (level) => 3 + level * 2,
    // Level-up choices. max = how many times each can be picked.
    upgrades: [
      { id: "spitDamage", name: "Extra Phlegm", text: "Spit hits harder.", max: 5 },
      { id: "spitRate", name: "Allergy Season", text: "Spit more often.", max: 5 },
      { id: "spitCount", name: "Double Spit", text: "One more spit each time.", max: 4 },
      { id: "snort", name: "Clear Snort Sacs", text: "Snot flies out in every direction.", max: 4 },
      { id: "speed", name: "Cherry Juice", text: "Move faster.", max: 3 },
      { id: "hp", name: "Fresh Cologne", text: "More health, and heal some.", max: 3 },
      { id: "magnet", name: "Long Arms", text: "Grab drops from farther away.", max: 3 },
    ],
    // One is picked at random each run. Pictures are shown at their real
    // pixel size (same as Bill and the roaches) and repeated to make a big
    // arena: tiles = how many across and down. mirror: flip every other tile
    // so the edges meet (off for the office, so it isn't upside down).
    backgrounds: [
      { name: "Bill's Office", image: "room", tiles: [3, 3], mirror: false },
      { name: "Hang Out", image: "assets/hangout/dspmap.png", tiles: [4, 4] },
      { name: "Galaxy Banana", image: "galaxy", tiles: [7, 3] },
    ],
  },

  // Khetamari Dentmacy: Khet helps Bill clean by rolling up his stuff.
  // Sizes are in "cm" (the ball's radius). Things up to pickUpRatio x the
  // ball's size stick to it, and each one makes it bigger (growth: bigger = faster).
  // Each item line scatters count copies, sized between min and max.
  khetamari: {
    title: "Khetamari Dentmacy",
    intro: ["Bill's place is a mess. Help Khet clean up by rolling up his stuff!", "Small things stick first; the more you pick up, the bigger the things you can roll up. Arrow keys or WASD, or hold the mouse."],
    winTitle: "Bill's place is spotless.",
    winText: "Even the galaxy banana got tidied up.",
    clearSound: "",         // a sound when a level is cleared ("" = none)
    speed: 60,
    khetScreenSize: 0.07,   // how big Khet looks on screen (the camera zooms out as the pile grows)
    pickUpRatio: 0.8,
    growth: 0.5,
    levels: [
      {
        name: "Bill's Office",
        background: "room", backgroundScale: 1,
        startSize: 5, goal: 18, seconds: 60,
        items: [
        { file: "assets/ui/icons/trinket_cologne1.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_cologne2.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_cologne3.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_cologne4.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_crown.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_ghost.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_rambo.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/trinket_youtube.png", count: 5, min: 2, max: 8 },
        { file: "assets/ui/icons/icon-email.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-fans.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-halloffame.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-hangout.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-minigames.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-rgb.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-trinkets.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-usurp.png", count: 2, min: 3, max: 10 },
        { file: "assets/ui/icons/icon-xitter.png", count: 2, min: 3, max: 10 },
        { file: "assets/sprites/dsp_head_front_angry.png", crop: [20, 4, 24, 33], count: 1, min: 12, max: 18 },
        { file: "assets/sprites/dsp_head_front_grin.png", crop: [20, 4, 24, 33], count: 1, min: 12, max: 18 },
        { file: "assets/sprites/dsp_head_front_joy.png", crop: [20, 4, 24, 33], count: 1, min: 12, max: 18 },
        ],
      },
      {
        name: "Hang Out",
        background: "assets/hangout/dspmap.png", backgroundScale: 2,
        startSize: 12, goal: 40, seconds: 110,
        items: [
        { file: "assets/ui/icons/trinket_cologne1.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_cologne2.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_cologne3.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_cologne4.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_crown.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_ghost.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_rambo.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/trinket_youtube.png", count: 3, min: 4, max: 10 },
        { file: "assets/ui/icons/icon-email.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-fans.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-halloffame.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-hangout.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-minigames.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-rgb.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-trinkets.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-usurp.png", count: 2, min: 6, max: 14 },
        { file: "assets/ui/icons/icon-xitter.png", count: 2, min: 6, max: 14 },
        { file: "assets/hangout/buildings/buildings1.png", count: 6, min: 10, max: 30 },
        { file: "assets/hangout/buildings/buildings2.png", count: 6, min: 10, max: 30 },
        { file: "assets/hangout/buildings/buildings3.png", count: 6, min: 10, max: 30 },
        { file: "assets/hangout/buildings/buildings4.png", count: 6, min: 10, max: 30 },
        { file: "assets/hangout/buildings/buildings5.png", count: 6, min: 10, max: 30 },
        { file: "assets/sprites/dsp_head_front_angry.png", crop: [20, 4, 24, 33], count: 1, min: 18, max: 30 },
        { file: "assets/sprites/dsp_head_front_grin.png", crop: [20, 4, 24, 33], count: 1, min: 18, max: 30 },
        { file: "assets/sprites/dsp_head_front_joy.png", crop: [20, 4, 24, 33], count: 1, min: 18, max: 30 },
        { file: "assets/sprites/dsp_head_front_raging.png", crop: [20, 4, 24, 33], count: 1, min: 18, max: 30 },
        ],
      },
      {
        name: "Galaxy Banana",
        worldWidth: 900, worldHeight: 720, stars: 320,
        banners: ["assets/backgrounds/monitor/banner-night-L.png", "assets/backgrounds/monitor/banner-night-R.png"],
        bannerScale: 3,
        startSize: 20, goal: 65, seconds: 150,
        items: [
        { file: "assets/ui/icons/trinket_cologne1.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_cologne2.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_cologne3.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_cologne4.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_crown.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_ghost.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_rambo.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/trinket_youtube.png", count: 5, min: 8, max: 16 },
        { file: "assets/ui/icons/icon-email.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-fans.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-halloffame.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-hangout.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-minigames.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-rgb.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-trinkets.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-usurp.png", count: 4, min: 10, max: 22 },
        { file: "assets/ui/icons/icon-xitter.png", count: 4, min: 10, max: 22 },
        { file: "assets/hangout/buildings/buildings1.png", count: 4, min: 18, max: 45 },
        { file: "assets/hangout/buildings/buildings2.png", count: 4, min: 18, max: 45 },
        { file: "assets/hangout/buildings/buildings3.png", count: 4, min: 18, max: 45 },
        { file: "assets/hangout/buildings/buildings4.png", count: 4, min: 18, max: 45 },
        { file: "assets/hangout/buildings/buildings5.png", count: 4, min: 18, max: 45 },
        { file: "assets/sprites/dsp_head_front_angry.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        { file: "assets/sprites/dsp_head_front_grin.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        { file: "assets/sprites/dsp_head_front_joy.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        { file: "assets/sprites/dsp_head_front_raging.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        { file: "assets/sprites/dsp_head_front_smug.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        { file: "assets/sprites/dsp_head_front_yelling.png", crop: [20, 4, 24, 33], count: 1, min: 25, max: 50 },
        ],
      },
    ],
  },

  // Trinkets: the closet on Bill's monitor. Click a trinket to put it on
  // Bill's set (the table behind him); click it again to put it back.
  // The art and where things go are in js/assets.js under closet.
  trinkets: {
    maxOnSet: 4,
  },

  // The small print at the bottom of the page. Each line is its own line.
  // Links: write [text](https://address).
  credits: [
    "Music: Sometimes Cats Just Barf (Instrumental) by The Misery Merchant, used with permission.",
    "No, I'm Not a Detractor is a fan-made parody. GoutSydeBill is a fictional character.",
    "All art and story is human-made. AI was used only for the game's code.",
    "Copyright 2026 [Snaga](mailto:lazybeggaroverload@gmail.com) & Rhopunzel. All rights reserved. Art, writing and code may not be reused without permission.",
  ],

  // The player's name, asked after "Continue" on the end card, before Bill's
  // monitor. It's remembered in the browser and shown as the mod name.
  playerName: {
    title: "Sock account name",
    placeholder: "TotallyNotADetractor",
    button: "Log in",
    maxLength: 20,
    fadeSeconds: 0.8,       // how long Bill's monitor takes to fade in after
  },

  // Chatters with their own messages (rows in chat_messages.csv with their
  // username). They aren't in the random name pool; each shows up between
  // min and max times per stream, using their own messages.
  specialChatters: {
    names: ["DentingLiger", "WaydeR"],
    min: 1,
    max: 2,
  },

  // The disclaimer shown first, before the loading screen (South Park style).
  // Click or press a key to skip it. enabled: false turns it off.
  disclaimer: {
    enabled: true,
    seconds: 7,
    lines: [
      "Everything in this game is made up. Every character and event, even the ones that seem a lot like real people, is fictional and exists purely for parody.",
      "Any resemblance to an actual streamer has been exaggerated... badly.",
      "This game contains crude humor and probably shouldn't be played by anyone.",
    ],
  },

  // Bill's monitor: the desktop after "Continue" on the end card.
  // For now only "Go live" does anything; everything else is for show.
  // Icons (art and labels) are in js/assets.js under monitor.
  monitor: {
    day: 1,
    // Stream types in the Stream window. Pick one, name the stream, GO LIVE.
    // subtitle is optional (shown under the type). titles are what the
    // RANDOM button picks from. locked: true shows a tile you can't pick.
    streamTypes: [
      { kind: "Q&A",               titles: ["No, I Do Not Have a Garden", "THAT'S AN INTERESTING QUESTION!", "Yes, I Can Do a Pushup"] },
      { kind: "Suggestion Box",    titles: ["You Suggested It, I'm Reading It", "Suggestions (Within Reason)"] },
      { kind: "GSB Tries It",      subtitle: "Cologne Reviews", titles: ["Smells Like Support", "An Old Country Buffet of Scents"] },
      { kind: "Chill with Bill",   titles: ["Not a Children's Entertainer", "Just Chatting, Of Support"] },
      { kind: "Tech Issue Stream", titles: ["I Didn't Tell It to Do That", "It's CLAIMING", "Life Doesn't Run at 30 FPS"] },
      { kind: "GSB Reacks!",       titles: ["Reacking to Thumbwhales", "GSB Reacks to Your Clips"] },
      { kind: "Gameplay",          titles: ["This Game Is Broken", "Graphics Are Great. Music Is Great."] },
    ],
    titleMaxLength: 40,
    // true: the monitor only grows in steps (1x, 1.5x, 2x...), so every art
    // pixel is crisp and the same size, with black edges around it if needed.
    // false: it always fills the screen, but pixels can look uneven.
    pixelPerfect: true,
    // true: "Coming soon." shows over the Hang Out map.
    hangoutComingSoon: true,
    // true: desktop icons that open something get a soft, slow glow.
    highlightWorking: true,
    // The Minigames menu. locked: true shows lockedText and can't be played,
    // unless you add ?<unlock> to the page address (like ?khetamari) or type
    // the secret word while the menu is open.
    minigames: [
      { id: "roach", name: "Roach Endurers", blurb: "Survive the swarm." },
      { id: "khetamari", name: "Khetamari Dentmacy", blurb: "Roll up everything." },
    ],
    // GO LIVE opens a window with this text (for now).
    goLiveText: "Glitched until 2027",
    comingSoonText: "Coming soon.",
    // Where each window starts, in pixels on the 960x686 desktop.
    windows: {
      webcam:  { x: 120, y: 14,  w: 500, h: 272 },
      taskmgr: { x: 636, y: 14,  w: 310, h: 450 },
      stream:  { x: 120, y: 296, w: 500, h: 380 },
      rgb:     { x: 240, y: 70,  w: 560, h: 460 },
      hangout: { x: 180, y: 40,  w: 600, h: 480 },
      trinkets:{ x: 330, y: 30,  w: 470, h: 520 },
      minigames:{ x: 150, y: 30, w: 680, h: 476 },
    },
  },

  // RGB on the monitor: poking and petting Bill (data/rgb_pokes.csv).
  rgb: {
    file: "data/rgb_pokes.csv",
    angerAfterPokes: 14,   // after this many pokes in a row he's angry wherever you poke
    calmAfterSeconds: 4,   // leave him alone this long and he starts to calm down
    lineSeconds: 2.2,      // how long his lines stay up
    // The panels under the preview. Just for show.
    panels: [
      ["Scenes", ["Bill's Room", "BRB (never used)"]],
      ["Sources", ["Bill", "Desk", "Mic"]],
      ["Audio", ["Mic ▮▮▮▮▮▯▯", "Desktop ▮▮▯▯▯▯▯"]],
    ],
  },

  // Screen layout. The stream window is sized to fit the room art; the chat
  // panel gets the leftover width, within these limits (in screen pixels).
  layout: {
    chatMinWidth: 300,
    chatMaxWidth: 420,
    // The room is scaled by whole numbers (2x, 3x) when that fills at least
    // this share of the available space; otherwise it uses an in-between
    // scale so it isn't tiny. 1 = always fill exactly; 0 = always whole numbers.
    minWholeScaleFill: 0.75,
  },

  // How Bill is drawn and animated.
  bill: {
    heightFraction: 0.85,   // how much of the stream window's height Bill can fill
    turnFrameSeconds: 0.3,  // how long each turn pose is held while talking
    // The pose Bill holds while he isn't talking.
    idleFrame: { pose: "front", flip: false },
    // Poses cycled while he talks. flip: true mirrors the sprite (faces left).
    turnSequence: [
      { pose: "front", flip: false },
      { pose: "threeQuarter", flip: false },
      { pose: "front", flip: false },
      { pose: "threeQuarter", flip: true },
    ],
  },

  // Rage levels that change Bill's mood (for mood faces later).
  moods: {
    annoyedAt: 120,
    furiousAt: 180,
  },
};
