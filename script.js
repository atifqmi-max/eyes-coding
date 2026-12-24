// ASCII Eyes — the video, rebuilt from scattered characters.
// No title, no buttons: characters fly in, form the eyes, then blink
// and move with the video. Click / tap to scatter and rebuild.
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const video = document.getElementById('sourceVideo');
const sample = document.createElement('canvas');
const sctx = sample.getContext('2d', { willReadFrequently: true });

// The eyes band inside the portrait video (black bars above/below are cut).
const CROP = { x: 0, y: 0.315, w: 1, h: 0.35 };
const CHARS = ' .·:;+*x%#@';
let W = 0, H = 0, cols = 0, rows = 0, cellW = 0, cellH = 0, offX = 0, offY = 0;
let particles = [];
let startTime = performance.now();
const pointer = { x: -9999, y: -9999 };

function build() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Fill the screen width; eyes band keeps its shape, centred vertically.
  cols = Math.max(90, Math.min(190, Math.round(W / 7.5)));
  cellW = W / cols;
  cellH = cellW * 1.55;
  rows = Math.round(cols * (CROP.h * 1280) / (CROP.w * 720) / 1.55);
  const gridH = rows * cellH;
  if (gridH > H) { const s = H / gridH; cellW *= s; cellH *= s; }
  offX = (W - cols * cellW) / 2;
  offY = (H - rows * cellH) / 2;
  sample.width = cols; sample.height = rows;
  particles = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    particles.push({
      tx: offX + c * cellW + cellW / 2, ty: offY + r * cellH + cellH / 2,
      x: Math.random() * W, y: Math.random() * H,
      vx: 0, vy: 0, delay: Math.random() * 900, dark: 0, ch: ' '
    });
  }
  startTime = performance.now();
}

function scatter() {
  for (const p of particles) {
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * Math.max(W, H) * 0.55;
    p.vx += Math.cos(a) * d * 0.045; p.vy += Math.sin(a) * d * 0.045;
    p.delay = Math.random() * 500;
  }
  startTime = performance.now();
}

function sampleVideo() {
  if (video.readyState < 2 || !video.videoWidth) return;
  const vw = video.videoWidth, vh = video.videoHeight;
  sctx.drawImage(video, CROP.x * vw, CROP.y * vh, CROP.w * vw, CROP.h * vh, 0, 0, cols, rows);
  const data = sctx.getImageData(0, 0, cols, rows).data;
  for (let i = 0; i < particles.length; i++) {
    const j = i * 4;
    const lum = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
    let dark = (255 - lum) / 255;
    dark = Math.max(0, (dark - 0.14) / 0.86);       // skin stays faint, eyes/brows strong
    dark = Math.pow(dark, 0.8);
    const p = particles[i];
    p.dark += (dark - p.dark) * 0.55;               // smooth blink/move
    p.ch = CHARS[Math.min(CHARS.length - 1, Math.floor(p.dark * CHARS.length))];
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  sampleVideo();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';              // soft trails while flying
  ctx.fillRect(0, 0, W, H);
  ctx.font = `700 ${Math.max(7, cellH * 0.92)}px "Courier New", monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const t = now - startTime;
  for (const p of particles) {
    if (p.dark < 0.035 && t > p.delay + 1600) continue;
    if (t > p.delay) {
      p.vx += (p.tx - p.x) * 0.045; p.vy += (p.ty - p.y) * 0.045;
    }
    const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
    if (d2 < 8100 && d2 > 1) { const d = Math.sqrt(d2); p.vx += dx / d * 1.6; p.vy += dy / d * 1.6; }
    p.vx *= 0.86; p.vy *= 0.86; p.x += p.vx; p.y += p.vy;
    const a = 0.12 + p.dark * 0.88;
    ctx.fillStyle = `rgba(255,250,240,${a.toFixed(3)})`;
    ctx.fillText(p.ch === ' ' ? '·' : p.ch, p.x, p.y);
  }
}

video.play().catch(() => {
  const go = () => video.play().catch(() => {});
  window.addEventListener('pointerdown', go, { once: true });
});
window.addEventListener('resize', build);
window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; });
window.addEventListener('pointerleave', () => { pointer.x = -9999; });
canvas.addEventListener('click', scatter);
build();
requestAnimationFrame(frame);
