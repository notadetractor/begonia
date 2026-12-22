// ============================================================
// ROOM VIEW — draws Bill's room and Bill into any canvas, framed on him.
//
// Used by the monitor's Webcam window and by RGB. It always uses a
// whole-number scale so the pixel art stays crisp, and redraws itself
// when its window is resized.
// ============================================================

(function () {
  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn(`Couldn't load "${src}". Check the path in js/assets.js.`); resolve(null); };
      img.src = src;
    });
  }

  // Loads everything once; every RoomView shares it.
  let artPromise = null;
  function loadRoomArt(assets) {
    if (!artPromise) {
      artPromise = (async () => {
        const layers = [];
        for (const layer of assets.scene.layers) layers.push(typeof layer === "string" ? await loadImage(layer) : layer);
        const pose = assets.bill.poses.front;
        const bill = {};
        for (const name of assets.bill.layerOrder) bill[name] = await loadImage(pose[name]);
        const faces = {};
        for (const [name, files] of Object.entries(assets.bill.faces)) faces[name] = await loadImage(files.front);
        return { layers, bill, faces };
      })();
    }
    return artPromise;
  }

  class RoomView {
    // zoom: "cover" fills the canvas with the room; "bill" makes Bill big.
    // front: false leaves out the desk, monitors and mic in front of Bill
    // (the layers after his place in the stack), like a camera on him.
    constructor(canvas, assets, { zoom = "cover", front = true } = {}) {
      this.front = front;
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.assets = assets;
      this.zoom = zoom;
      this.face = null;      // a BILL_FACES name, or null for his normal face
      this.bounce = 0;       // art pixels to push Bill down (a poke squish)
      this.extraDraw = null; // optional function(ctx, view) drawn on top
      this.ready = loadRoomArt(assets).then((art) => { this.art = art; this.resize(); });
      new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    }

    // The canvas fills its box (see .view-box in style.css); match its
    // drawing size to the box, in the monitor's own pixels.
    resize() {
      const box = this.canvas.parentElement;
      this.canvas.width = Math.max(1, box.offsetWidth);
      this.canvas.height = Math.max(1, box.offsetHeight);
      this.draw();
    }

    // Whole-number scale for the current size, and where the room's
    // top-left lands so Bill is centered.
    layout() {
      const s = this.assets.scene;
      const w = this.canvas.width;
      const h = this.canvas.height;
      let k;
      // Even zoom (2x, 4x...) so its pixels line up with the monitor's 2x art.
      if (this.zoom === "bill") k = Math.max(2, Math.floor((h * 0.75) / 128) * 2);
      else k = Math.max(1, Math.ceil(Math.max(w / s.width, h / s.height)));
      const fx = (s.billPosition.x + 32) * k;
      const fy = (s.billPosition.y + (this.zoom === "bill" ? 36 : 30)) * k;
      return { k, ox: Math.round(w / 2 - fx), oy: Math.round(h / 2 - fy) };
    }

    draw() {
      if (!this.art) return;
      const ctx = this.ctx;
      const s = this.assets.scene;
      const { k, ox, oy } = this.layout();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = s.edgeColor;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      let behindBill = true;
      for (const layer of this.art.layers) {
        if (!layer) continue;
        if (layer.bill) {
          // Trinkets on the set stand behind Bill. Each: { img, x, y } with
          // x = middle and y = bottom, in room pixels.
          for (const p of this.props || []) {
            if (!p.img) continue;
            ctx.drawImage(p.img, ox + (p.x - Math.floor(p.img.width / 2)) * k, oy + (p.y - p.img.height) * k, p.img.width * k, p.img.height * k);
          }
          this.drawBill(ox + s.billPosition.x * k, oy + (s.billPosition.y + this.bounce) * k, k);
          behindBill = false;
        } else if (behindBill || this.front) {
          ctx.drawImage(layer, ox, oy, s.width * k, s.height * k);
        }
      }
      if (this.extraDraw) this.extraDraw(ctx, this);
    }

    drawBill(x, y, k) {
      const b = this.art.bill;
      const head = (this.face && this.art.faces[this.face]) || b.head;
      for (const img of [b.chair, b.body, head]) if (img) this.ctx.drawImage(img, x, y, 64 * k, 64 * k);
    }

    // Where Bill's 64x64 sprite is on the canvas right now.
    billBox() {
      const s = this.assets.scene;
      const { k, ox, oy } = this.layout();
      return { x: ox + s.billPosition.x * k, y: oy + (s.billPosition.y + this.bounce) * k, k };
    }

    // Which art pixel of Bill (0-63) is under a point on the canvas, or null
    // if the point isn't on Bill himself (his chair doesn't count).
    billPixelAt(cx, cy) {
      if (!this.art) return null;
      const { x, y, k } = this.billBox();
      const px = Math.floor((cx - x) / k);
      const py = Math.floor((cy - y) / k);
      if (px < 0 || py < 0 || px > 63 || py > 63) return null;
      if (!this.hitCanvas) {
        this.hitCanvas = document.createElement("canvas");
        this.hitCanvas.width = this.hitCanvas.height = 64;
        const h = this.hitCanvas.getContext("2d");
        for (const img of [this.art.bill.body, this.art.bill.head]) if (img) h.drawImage(img, 0, 0);
        this.hitData = h.getImageData(0, 0, 64, 64).data;
      }
      return this.hitData[(py * 64 + px) * 4 + 3] > 0 ? { x: px, y: py } : null;
    }
  }

  window.RoomView = RoomView;
})();
