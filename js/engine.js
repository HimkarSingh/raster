/**
 * PixelGridEngine
 * Manages canvas rendering, camera capture, and image quantization filters.
 */
export class PixelGridEngine {
  constructor(canvas, screenEl, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.screenEl = screenEl;
    
    this.onResize = options.onResize || (() => {});
    this.onFpsUpdate = options.onFpsUpdate || (() => {});
    this.onCameraStatusChange = options.onCameraStatusChange || (() => {});

    this.offCanvas = document.createElement('canvas');
    this.offCtx = this.offCanvas.getContext('2d', { willReadFrequently: true });

    this.video = document.createElement('video');
    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;

    this.CELL_MIN = 5;
    this.CELL_MAX = 24;
    this.CELL = 11;
    this.cols = 0;
    this.rows = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.usingCamera = false;
    this.mode = 'phosphor';
    this.prevData = null;

    this.lastFpsTime = performance.now();
    this.frameCount = 0;
    this.loopId = null;
    this.isRunning = false;

    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);

    window.addEventListener('resize', this.resize);
    this.resize();
  }

  setCellSize(size) {
    this.CELL = Math.min(this.CELL_MAX, Math.max(this.CELL_MIN, size));
    this.resize();
  }

  setMode(mode) {
    this.mode = mode;
  }

  resize() {
    const rect = this.screenEl.getBoundingClientRect();
    this.canvas.width = Math.floor(rect.width * this.dpr);
    this.canvas.height = Math.floor(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.cols = Math.max(20, Math.floor(rect.width / this.CELL));
    this.rows = Math.max(12, Math.floor(rect.height / this.CELL));
    this.offCanvas.width = this.cols;
    this.offCanvas.height = this.rows;

    this.onResize({
      cols: this.cols,
      rows: this.rows,
      width: rect.width,
      height: rect.height,
      cellSize: this.CELL
    });
  }

  roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    const d = max - min;
    if (d !== 0) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h, s, l];
  }

  hue2rgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  }

  hslToRgb(h, s, l) {
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = this.hue2rgb(p, q, h + 1/3);
      g = this.hue2rgb(p, q, h);
      b = this.hue2rgb(p, q, h - 1/3);
    }
    return [Math.round(r*255), Math.round(g*255), Math.round(b*255)];
  }

  drawPhosphorCell(cx, cy, r, g, b) {
    const lum = (0.299*r + 0.587*g + 0.114*b) / 255;
    const size = this.CELL * (0.32 + lum * 0.62);
    const rr = Math.min(255, 110 + lum*140) | 0;
    const gg = Math.min(255, 55 + lum*150) | 0;
    const bb = Math.min(255, lum*70) | 0;
    this.ctx.fillStyle = 'rgba(' + rr + ',' + gg + ',' + bb + ',' + (0.3 + lum*0.68).toFixed(2) + ')';
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, size/2, 0, Math.PI*2);
    this.ctx.fill();
  }

  drawColorSquare(x, y, r, g, b) {
    const pad = this.CELL * 0.08;
    const s = this.CELL - pad*2;
    this.ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
    this.roundRectPath(this.ctx, x+pad, y+pad, s, s, 2);
    this.ctx.fill();
  }

  drawNeonSquare(x, y, r, g, b) {
    const hsl = this.rgbToHsl(r, g, b);
    const s2 = Math.min(1, hsl[1]*1.7 + 0.18);
    const l2 = Math.min(0.74, hsl[2]*1.25 + 0.05);
    const rgb2 = this.hslToRgb(hsl[0], s2, l2);
    const pad = this.CELL * 0.14;
    const size = this.CELL - pad*2;
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(' + rgb2[0] + ',' + rgb2[1] + ',' + rgb2[2] + ',0.9)';
    this.ctx.shadowBlur = this.CELL * 0.9;
    this.ctx.fillStyle = 'rgb(' + rgb2[0] + ',' + rgb2[1] + ',' + rgb2[2] + ')';
    this.roundRectPath(this.ctx, x+pad, y+pad, size, size, 3);
    this.ctx.fill();
    this.ctx.restore();
  }

  drawTrailCell(x, y, r, g, b, pr, pg, pb) {
    const diff = Math.abs(r-pr) + Math.abs(g-pg) + Math.abs(b-pb);
    if (diff < 26) return;
    const intensity = Math.min(1, diff/220);
    const pad = this.CELL * 0.1;
    const size = this.CELL - pad*2;
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(' + r + ',' + g + ',' + b + ',0.9)';
    this.ctx.shadowBlur = this.CELL * 1.1 * intensity;
    this.ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (0.55 + intensity*0.45).toFixed(2) + ')';
    this.roundRectPath(this.ctx, x+pad, y+pad, size, size, 3);
    this.ctx.fill();
    this.ctx.restore();
  }

  drawGlitchCell(x, y, r, g, b, pr, pg, pb) {
    const diff = Math.abs(r-pr) + Math.abs(g-pg) + Math.abs(b-pb);
    const shift = Math.min(this.CELL*1.4, (diff/255) * this.CELL*1.4);
    const pad = this.CELL * 0.1;
    const size = this.CELL - pad*2;
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'lighter';
    this.ctx.fillStyle = 'rgba(' + r + ',18,18,0.55)';
    this.roundRectPath(this.ctx, x - shift + pad, y + pad, size, size, 2); this.ctx.fill();
    this.ctx.fillStyle = 'rgba(18,' + g + ',18,0.55)';
    this.roundRectPath(this.ctx, x + pad, y + pad, size, size, 2); this.ctx.fill();
    this.ctx.fillStyle = 'rgba(18,18,' + b + ',0.55)';
    this.roundRectPath(this.ctx, x + shift + pad, y + pad, size, size, 2); this.ctx.fill();
    this.ctx.restore();
  }

  drawGrid(sourceFn) {
    this.offCtx.clearRect(0, 0, this.cols, this.rows);
    sourceFn.call(this, this.offCtx, this.cols, this.rows);
    const data = this.offCtx.getImageData(0, 0, this.cols, this.rows).data;
    const rect = this.screenEl.getBoundingClientRect();

    if (!this.prevData || this.prevData.length !== data.length) {
      this.prevData = new Uint8ClampedArray(data);
    }

    if (this.mode === 'trail') {
      this.ctx.fillStyle = 'rgba(5,4,2,0.16)';
      this.ctx.fillRect(0, 0, rect.width, rect.height);
    } else {
      this.ctx.clearRect(0, 0, rect.width, rect.height);
    }

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const i = (y * this.cols + x) * 4;
        const r = data[i], g = data[i+1], b = data[i+2];
        const cx = x * this.CELL, cy = y * this.CELL;

        if (this.mode === 'phosphor') {
          this.drawPhosphorCell(cx + this.CELL/2, cy + this.CELL/2, r, g, b);
        } else if (this.mode === 'color') {
          this.drawColorSquare(cx, cy, r, g, b);
        } else if (this.mode === 'neon') {
          this.drawNeonSquare(cx, cy, r, g, b);
        } else {
          const pr = this.prevData[i], pg = this.prevData[i+1], pb = this.prevData[i+2];
          if (this.mode === 'trail') this.drawTrailCell(cx, cy, r, g, b, pr, pg, pb);
          else this.drawGlitchCell(cx, cy, r, g, b, pr, pg, pb);
        }
      }
    }

    this.prevData.set(data);
  }

  cameraSource(c, w, h) {
    c.save();
    c.translate(w, 0);
    c.scale(-1, 1);
    c.drawImage(this.video, 0, 0, w, h);
    c.restore();
  }

  testPatternSource(c, w, h) {
    const img = c.createImageData(w, h);
    const t = performance.now() / 1000;
    const cx = w/2, cy = h/2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx, dy = y - cy;
        const dist = Math.sqrt(dx*dx + dy*dy);
        const base = Math.sin(x*0.24 + t*1.1)
                   + Math.sin(y*0.2 - t*0.75)
                   + Math.sin(dist*0.24 - t*1.25);
        const r = 128 + 127*Math.sin(base*1.3);
        const g = 128 + 127*Math.sin(base*1.3 + 2.094);
        const b = 128 + 127*Math.sin(base*1.3 + 4.188);
        const idx = (y*w + x) * 4;
        img.data[idx] = Math.max(0, Math.min(255, r)) | 0;
        img.data[idx+1] = Math.max(0, Math.min(255, g)) | 0;
        img.data[idx+2] = Math.max(0, Math.min(255, b)) | 0;
        img.data[idx+3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }

  loop(now) {
    if (!this.isRunning) return;
    this.loopId = requestAnimationFrame(this.loop);
    this.frameCount++;
    const dt = now - this.lastFpsTime;
    if (dt >= 500) {
      this.onFpsUpdate(Math.round((this.frameCount * 1000) / dt));
      this.frameCount = 0;
      this.lastFpsTime = now;
    }
    if (this.usingCamera && this.video.readyState >= 2) {
      this.drawGrid(this.cameraSource);
    } else {
      this.drawGrid(this.testPatternSource);
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastFpsTime = performance.now();
    this.frameCount = 0;
    requestAnimationFrame(this.loop);
  }

  stop() {
    this.isRunning = false;
    if (this.loopId) {
      cancelAnimationFrame(this.loopId);
      this.loopId = null;
    }
  }

  async enableCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      this.video.srcObject = stream;
      await this.video.play();
      this.usingCamera = true;
      this.onCameraStatusChange(true, null);
    } catch (err) {
      this.usingCamera = false;
      this.onCameraStatusChange(false, 'Camera unavailable or permission denied — showing test pattern.');
      throw err;
    }
  }

  disableCamera() {
    this.usingCamera = false;
    this.onCameraStatusChange(false, 'Test pattern — no camera signal in use.');
    if (this.video.srcObject) {
      this.video.srcObject.getTracks().forEach(t => t.stop());
      this.video.srcObject = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this.resize);
    this.disableCamera();
  }
}
