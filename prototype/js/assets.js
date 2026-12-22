// ============================================================
// ASSET MANIFEST — maps names the code uses to files from the artist.
//
// The code never hard-codes a file path; it looks things up here.
// Files keep the artist's names, so updating art is usually just:
// copy the new file from art-source/ over the old one in assets/.
// ============================================================

// Bill's faces. Each has a front version and a 3/4 version for when he's
// turned. Used on stream (data/post_stream.csv, bill_face column) and on
// the loading screen (data/loading_screen.csv, head column).
const BILL_FACES = {
  neutral: { front: "assets/sprites/dsp_head_front_neutral.png", threeQuarter: "assets/sprites/dsp_head_34.png" },
  angry:   { front: "assets/sprites/dsp_head_front_angry.png",   threeQuarter: "assets/sprites/dsp_head_34_burst.png" },
  yelling: { front: "assets/sprites/dsp_head_front_yelling.png", threeQuarter: "assets/sprites/dsp_head_34_burst.png" },
  smug:    { front: "assets/sprites/dsp_head_front_smug.png",    threeQuarter: "assets/sprites/dsp_head_34.png" },
  whiny:   { front: "assets/sprites/dsp_head_front_anxious.png", threeQuarter: "assets/sprites/dsp_head_34_babymouth.png" },
  raging:  { front: "assets/sprites/dsp_head_front_raging.png",  threeQuarter: "assets/sprites/dsp_head_34_burst.png" },
  joy:     { front: "assets/sprites/dsp_head_front_joy.png",     threeQuarter: "assets/sprites/dsp_head_34.png" },
  grin:    { front: "assets/sprites/dsp_head_front_grin.png",    threeQuarter: "assets/sprites/dsp_head_34.png" },
};

window.ASSET_MANIFEST = {
  // GoutSydeBill is built from stacked layers (chair, body, head).
  // Every layer image is 64x64 and lines up when stacked, so no offsets are needed.
  bill: {
    frameSize: 64, // width and height of each sprite image, in pixels

    // Faces he can switch to during the after-stream (see BILL_FACES above).
    faces: BILL_FACES,
    // At 220 his face becomes this animated strip of 64x64 frames.
    insaneFace: { file: "assets/sprites/dsp_head_front_insane.png", frames: 4, frameSeconds: 0.12 },

    // Layers are drawn back to front in this order.
    layerOrder: ["chair", "body", "head"],

    // One entry per pose. Turned poses face right; the game mirrors them
    // to make Bill face left. A missing layer is skipped.
    // (The artist's "side" chair and body are drawn at the 3/4 angle.)
    poses: {
      front: {
        chair: "assets/sprites/chair_front.png",
        body:  "assets/sprites/dsp_body_front.png",
        head:  "assets/sprites/dsp_head_front_neutral.png",
      },
      threeQuarter: {
        chair: "assets/sprites/chair_side.png",
        body:  "assets/sprites/dsp_body_side.png",
        head:  "assets/sprites/dsp_head_34.png",
      },
      // True side-view head on the 3/4 body. Not used in the talking
      // animation by default; add { pose: "profile" } to turnSequence in
      // config.js to try it.
      profile: {
        chair: "assets/sprites/chair_side.png",
        body:  "assets/sprites/dsp_body_side.png",
        head:  "assets/sprites/dsp_head_side.png",
      },
    },
  },

  // The loading screen: Bill sitting on the loading bar, without his chair.
  // "heads" are the faces data/loading_screen.csv can ask for in its "head"
  // column. Each has a front version and, for swiveling, a 3/4 version.
  loadingScreen: {
    bodies: {
      front:        "assets/sprites/dsp_body_front.png",
      threeQuarter: "assets/sprites/dsp_body_side.png",
      flipoff1:     "assets/sprites/dsp_body_front_flipoff1.png", // one hand
      flipoff2:     "assets/sprites/dsp_front_flipoff2.png",       // both hands
    },
    heads: BILL_FACES,
  },

  // Bill's monitor (the desktop). Icons are shown at up to 3x. The RGB,
  // Hang Out, Xitter and Email icons are placeholders drawn for the
  // prototype (assets/ui/icons/icon_*.png); the rest are the artist's
  // trinkets. Labels can be renamed freely.
  monitor: {
    iconScale: 2,   // every desktop icon at 2x: same pixel size as the windows
    // "opens" names the window an icon opens: stream, rgb, hangout, webcam or taskmgr.
    // Icons without one open a "Coming soon" window for now.
    // The artist's originals are in art-source/ui/icons/; these are the game's copies.
    icons: [
      { file: "assets/ui/icons/icon-stream.png",     label: "Stream",       opens: "stream" },
      { file: "assets/ui/icons/icon-rgb.png",        label: "RGB",          opens: "rgb" },
      { file: "assets/ui/icons/icon-hangout.png",    label: "Hang Out",     opens: "hangout" },
      { file: "assets/ui/icons/icon-minigames.png",  label: "Minigames",    opens: "minigames" },
      { file: "assets/ui/icons/icon-trinkets.png",   label: "Trinkets",     opens: "trinkets" },
      { file: "assets/ui/icons/icon-xitter.png",     label: "Xitter" },
      { file: "assets/ui/icons/icon-usurp.png",      label: "Usurp" },
      { file: "assets/ui/icons/icon-email.png",      label: "Email" },
      { file: "assets/ui/icons/icon-fans.png",       label: "Fans" },
      { file: "assets/ui/icons/icon-halloffame.png", label: "Hall of Fame" },
    ],
    // The artist's galaxy banana banners on the left and right of the desktop.
    // width = the art's width in pixels; scale 3 makes them fill the 720-tall screen.
    // Remove this to go back to the edges of Bill's room.
    sideBanners: {
      left: "assets/backgrounds/monitor/banner-night-L.png",
      right: "assets/backgrounds/monitor/banner-night-R.png",
      width: 64,
      scale: 3,
      fill: "#07050a",
    },
    // Hang Out: the map of Bill's town (original in art-source/hangout/).
    // Nothing on it is clickable yet.
    hangoutMap: "assets/hangout/dspmap.png",
  },

  // Mood heads used as icons in the stats strip. Any of the artist's 64x64
  // head sprites works. "crop" is the part of the image shown (the face),
  // in art pixels: [x, y, width, height]. It's drawn at "scale" times size.
  // The channel picture next to "GoutSydeBill" at the top.
  // crop = [x, y, width, height] of the head art to show; box = the square's size in pixels.
  avatar: { file: "assets/sprites/dsp_head_34_babymouth.png", crop: [20, 9, 24, 26], scale: 2, box: 52 },

  // Khetamari Dentmacy sprites (placeholders; originals in art-source/minigames/khetamari/).
  // Khet rolling (art by snoodd; the original GIFs are in art-source).
  // Each sheet is frames side by side: rollRight = rolling sideways
  // (flipped for left), rollVert = rolling down (played backwards for up).
  khetamari: {
    rollRight: "assets/minigames/khetamari/khet_roll_right.png",
    rollVert: "assets/minigames/khetamari/khet_roll_vert.png",
    frameSize: 64,
  },

  // Trinkets closet (Bill's monitor). Sizes and spots are in art pixels.
  closet: {
    background: "assets/closet/closetbg1.png",          // 220x200, the shelves
    door: "assets/closet/closetdoor.png",               // 5 frames side by side, closed to open
    // The door sheet is a grid of 220x200 frames: [column, row] of each frame.
    doorFrameSize: [220, 200],
    doorOpenFrames: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],   // closed -> open
    doorCloseFrames: [[0, 1], [1, 1], [2, 1], [0, 0]],          // open -> closed
    doorSeconds: 0.45,
    shelves: [45, 76, 107, 138],  // y of each shelf's top (trinkets stand on it)
    shelfSpots: [85, 135],        // x of the middle of each spot on a shelf
    // Where trinkets stand on Bill's set: the table behind him (y = table top).
    setSpots: [
      { x: 200, y: 100 },
      { x: 223, y: 100 },
      { x: 247, y: 100 },
      { x: 271, y: 100 },
    ],
    items: [
      { id: "cologne1", name: "Cologne No. 1", file: "assets/ui/icons/trinket_cologne1.png" },
      { id: "cologne2", name: "Cologne No. 2", file: "assets/ui/icons/trinket_cologne2.png" },
      { id: "cologne3", name: "Cologne No. 3", file: "assets/ui/icons/trinket_cologne3.png" },
      { id: "cologne4", name: "Cologne No. 4", file: "assets/ui/icons/trinket_cologne4.png" },
      { id: "crown",    name: "Crown",         file: "assets/ui/icons/trinket_crown.png" },
      { id: "ghost",    name: "Ghost",         file: "assets/ui/icons/trinket_ghost.png" },
      { id: "rambo",    name: "Rambo",         file: "assets/ui/icons/trinket_rambo.png" },
      { id: "youtube",  name: "Play Button",   file: "assets/ui/icons/trinket_youtube.png" },
    ],
  },

  statIcons: {
    crop: [20, 4, 24, 33],
    scale: 2,
    icons: {
      followers:  "assets/sprites/dsp_head_front_joy.png",
      money:      "assets/sprites/dsp_head_front_grin.png",
      selfRegard: "assets/sprites/dsp_head_front_smug.png",
      paranoia:   "assets/sprites/dsp_head_front_anxious.png",
      rage:       "assets/sprites/dsp_head_front_raging.png",
    },
  },

  // OS-style window art. These pieces are cut from the artist's window
  // (art-source/ui/window_1.png). See js/ui-skin.js for how they're used.
  ui: {
    pixelScale: 3, // how many screen pixels per art pixel (2 on small screens)
    // Title bar of the main game window, in three pieces.
    titlebarLeft:   "assets/ui/titlebar_left.png",   // icon end, fixed width
    titlebarMiddle: "assets/ui/titlebar_middle.png", // 1px slice, stretched
    titlebarRight:  "assets/ui/titlebar_right.png",  // buttons end, fixed width
    // Border + background of the main window, below its title bar.
    windowBody:  { file: "assets/ui/window_body.png",  slice: [1, 12, 13, 3] },
    // Border + background of windows inside the game (no title bar).
    windowFrame: { file: "assets/ui/window_frame.png", slice: [3, 12, 13, 3] },
    // slice = [top, right, bottom, left]: how many art pixels on each side
    // belong to the border. The rest of the image stretches to fill.

    // The hoof cursor. "hotspot" is the pixel that does the clicking,
    // counted from the image's top-left corner (x across, y down).
    cursor: {
      scale: "ui", // "ui" = same size as the rest of the UI (3x, or 2x on small screens); or a number: 1 = the art's own 32x32 size
      // Both frames share one hotspot: the artist placed the pressed frame so
      // the hoof bends at the knuckle, so the frames must not shift.
      normal:  { file: "assets/ui/piggycursorC1.png", hotspot: [2, 6] },
      pressed: { file: "assets/ui/piggycursorC2.png", hotspot: [2, 6] }, // while the mouse button is held
    },
  },

  // Bill's streaming room, shown in the stream window. Every layer is
  // 320x200 and lines up when stacked. Layers are drawn back to front;
  // { bill: true } marks where Bill goes in the stack.
  scene: {
    width: 320,
    height: 200,
    // Color shown around the scene if the window shape doesn't match it.
    edgeColor: "#2f3842",
    layers: [
      "assets/backgrounds/bg_layer1.png", // backdrop
      "assets/backgrounds/bg_layer2.png", // wall art and counter
      "assets/backgrounds/bg_layer3.png", // side table
      { bill: true },
      "assets/backgrounds/bg_layer4.png", // desk
      "assets/backgrounds/bg_layer5.png", // monitors
      "assets/backgrounds/bg_layer6.png", // mic arm and speakers
    ],
    // Where Bill's 64x64 frame sits, in scene pixels from the top-left corner.
    billPosition: { x: 128, y: 82 },
  },
};
