const W = 576;
const H = 1024;
const canvas = document.querySelector("#art");
const ctx = canvas.getContext("2d", { alpha: false });
canvas.width = W;
canvas.height = H;

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

const lowPower = (navigator.hardwareConcurrency || 4) <= 4;
const FRAME_INTERVAL = lowPower ? 1000 / 24 : 1000 / 30;
let startedAt = 0;
let lastFrame = 0;
let animationFrame = 0;
let assetsReady = false;
let spinRequested = false;
let spinReady = false;
let spinImage = null;

const image = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const lilyCenters = [
  { x: 360, y: 322 }, { x: 230, y: 313 }, { x: 276, y: 361 },
  { x: 435, y: 425 }, { x: 373, y: 366 }, { x: 237, y: 358 },
  { x: 144, y: 402 }, { x: 188, y: 470 }, { x: 357, y: 480 }
];

let layers;
const codeLines = [
  "01  import numpy as np",
  "02  from pygame import Surface",
  "03  def arrange_bouquet():",
  "04      lilies, roses = arrange()",
  "05  class Lilies:",
  "06      def curves(self):",
  "07          return open_petals()",
  "08  render_ascii(bouquet)",
  "09  # made with love"
];

let seed = 4;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const dust = Array.from({ length: lowPower ? 34 : 58 }, () => ({
  x: random() * W,
  y: random() * H,
  radius: 0.35 + random() * 0.8,
  speed: 0.15 + random() * 0.45,
  phase: random() * Math.PI * 2,
  blue: random() > 0.78
}));

const particles = Array.from({ length: lowPower ? 70 : 110 }, () => {
  const x = 70 + random() * 430;
  const y = 220 + random() * 500;
  const angle = random() * Math.PI * 2;
  const distance = 80 + random() * 220;
  return {
    x, y,
    sx: clamp(x + Math.cos(angle) * distance, -40, W + 40),
    sy: clamp(y + Math.sin(angle) * distance, -40, H + 40),
    delay: random() * 1.5,
    duration: 2.7 + random() * 1.5,
    phase: random() * Math.PI * 2,
    glyph: [";", "{", "}", "0", "1", "~", "/", "*", "l"][Math.floor(random() * 9)],
    color: random() > 0.5 ? "rgba(245,150,190,.55)" : "rgba(120,175,235,.48)"
  };
});

async function loadAssets() {
  try {
    const names = ["wrapper", "leaves", "roses"];
    for (let i = 0; i < 9; i++) names.push("lily-" + String(i).padStart(2, "0"));
    const loaded = await Promise.all(names.map(name => image("./assets/" + name + ".webp")));
    layers = Object.fromEntries(names.map((name, i) => [name, loaded[i]]));
    assetsReady = true;
    replay();
  } catch (error) {
    showError();
  }
}

function startSpinLoad() {
  if (spinRequested) return;
  spinRequested = true;
  spinImage = new Image();
  spinImage.onload = () => { spinReady = true; };
  spinImage.onerror = () => { spinReady = false; };
  spinImage.src = "./assets/bouquet-spin.webp";
}

function drawDust(time) {
  ctx.save();
  for (const p of dust) {
    const x = (p.x + Math.sin(time * p.speed + p.phase) * 13 + W) % W;
    const y = (p.y - time * (3 + p.speed * 5) + H * 2) % H;
    ctx.fillStyle = p.blue ? "rgba(95,160,255,.18)" : "rgba(225,175,195,.13)";
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(elapsed) {
  if (elapsed > 6.4) return;
  ctx.save();
  ctx.textBaseline = "middle";
  for (const p of particles) {
    const progress = clamp((elapsed - p.delay) / p.duration);
    if (progress <= 0) continue;
    const eased = progress * progress * (3 - 2 * progress);
    const drift = (1 - eased) * 12;
    const x = p.sx + (p.x - p.sx) * eased + Math.sin(elapsed * 1.3 + p.phase) * drift;
    const y = p.sy + (p.y - p.sy) * eased + Math.cos(elapsed * 1.1 + p.phase) * drift;
    ctx.globalAlpha = 0.68 * (1 - progress * 0.55);
    ctx.fillStyle = p.color;
    ctx.font = "bold 6px monospace";
    ctx.fillText(p.glyph, x, y);
  }
  ctx.restore();
}

const BOUQUET_CENTER = { x: 288, y: 380 };
const BOUQUET_SCALE = 0.78;
function applyBouquetTransform() {
  ctx.translate(BOUQUET_CENTER.x, BOUQUET_CENTER.y);
  ctx.scale(BOUQUET_SCALE, BOUQUET_SCALE);
  ctx.translate(-BOUQUET_CENTER.x, -BOUQUET_CENTER.y);
}

function drawBaseLayer(img, opacity, scaleFactor = 1) {
  if (!img || opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(BOUQUET_CENTER.x, BOUQUET_CENTER.y);
  ctx.scale(BOUQUET_SCALE * scaleFactor, BOUQUET_SCALE * scaleFactor);
  ctx.translate(-BOUQUET_CENTER.x, -BOUQUET_CENTER.y);
  ctx.drawImage(img, 0, 0, W, H);
  ctx.restore();
}

function drawLily(img, index, reveal, time) {
  if (!img || reveal <= 0) return;
  const center = lilyCenters[index];
  const gx = BOUQUET_CENTER.x + (center.x - BOUQUET_CENTER.x) * BOUQUET_SCALE;
  const gy = BOUQUET_CENTER.y + (center.y - BOUQUET_CENTER.y) * BOUQUET_SCALE;
  const bloom = 0.68 + 0.32 * reveal;
  const tilt = (1 - reveal) * Math.sin(time * 1.3 + index * 0.9) * 0.09;
  ctx.save();
  ctx.globalAlpha = reveal;
  applyBouquetTransform();
  ctx.translate(gx, gy);
  ctx.rotate(tilt);
  ctx.scale(bloom, bloom);
  ctx.translate(-gx, -gy);
  ctx.drawImage(img, 0, 0, W, H);
  ctx.restore();
}

function drawBouquet(time, elapsed) {
  const wrapper = smooth(0.25, 1.75, elapsed);
  const leaves = smooth(0.9, 3.0, elapsed);
  const roses = smooth(1.7, 4.2, elapsed);
  const spinFade = spinReady ? smooth(7.9, 8.8, elapsed) : 0;

  drawBaseLayer(layers.wrapper, wrapper * (1 - spinFade), 0.76 + 0.24 * wrapper);
  drawBaseLayer(layers.leaves, leaves * (1 - spinFade), 0.84 + 0.16 * leaves);
  drawBaseLayer(layers.roses, roses * (1 - spinFade), 0.78 + 0.22 * roses);

  for (let i = 0; i < 9; i++) {
    const delay = 2.5 + i * 0.39;
    const reveal = smooth(delay, delay + 0.78, elapsed) * (1 - spinFade);
    drawLily(layers["lily-" + String(i).padStart(2, "0")], i, reveal, time);
  }

  if (elapsed > 7.9 && !spinRequested) startSpinLoad();
  if (spinImage && spinReady && spinFade > 0) {
    ctx.save();
    ctx.globalAlpha = spinFade;
    applyBouquetTransform();
    ctx.drawImage(spinImage, 0, 0, W, H);
    ctx.restore();
  }
}

function drawWing(side, spread, flap) {
  ctx.save();
  ctx.scale(side * spread, 1);
  ctx.rotate(side * flap);

  const hind = ctx.createLinearGradient(2, 4, 36, 42);
  hind.addColorStop(0, "#a8edff");
  hind.addColorStop(0.42, "#269bea");
  hind.addColorStop(1, "#103c91");
  ctx.beginPath();
  ctx.moveTo(4, 3);
  ctx.bezierCurveTo(20, 4, 43, 17, 38, 35);
  ctx.bezierCurveTo(34, 51, 13, 43, 0, 11);
  ctx.closePath();
  ctx.fillStyle = hind;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "rgba(7,29,78,.92)";
  ctx.stroke();

  const fore = ctx.createLinearGradient(4, -42, 58, 2);
  fore.addColorStop(0, "#d9fbff");
  fore.addColorStop(0.22, "#72d9ff");
  fore.addColorStop(0.56, "#238fe9");
  fore.addColorStop(0.84, "#1552b0");
  fore.addColorStop(1, "#102c70");
  ctx.beginPath();
  ctx.moveTo(1, 1);
  ctx.bezierCurveTo(10, -20, 34, -49, 56, -39);
  ctx.bezierCurveTo(72, -31, 61, -8, 13, 9);
  ctx.bezierCurveTo(8, 7, 4, 4, 1, 1);
  ctx.closePath();
  ctx.fillStyle = fore;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(7,29,78,.95)";
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = "rgba(204,245,255,.78)";
  ctx.beginPath();
  ctx.moveTo(4, 3);
  ctx.quadraticCurveTo(25, -16, 55, -37);
  ctx.moveTo(6, 4);
  ctx.quadraticCurveTo(25, -1, 43, -13);
  ctx.moveTo(8, 7);
  ctx.quadraticCurveTo(24, 21, 35, 37);
  ctx.moveTo(4, 6);
  ctx.quadraticCurveTo(17, 9, 31, 28);
  ctx.stroke();

  ctx.fillStyle = "rgba(229,250,255,.96)";
  for (const [x, y, radius] of [[48, -33, 1.8], [57, -28, 1.4], [43, -39, 1.2], [30, 34, 1.1]]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawButterfly(time, elapsed) {
  const appear = smooth(4.0, 4.9, elapsed);
  if (appear <= 0) return;
  const flight = Math.max(0, elapsed - 4.0);
  const xAt = t => 390 + 14 * Math.sin(t * 0.38) + 4 * Math.sin(t * 1.08 + 0.8);
  const yAt = t => 286 + 9 * Math.sin(t * 0.52 + 0.7) + 3.2 * Math.sin(t * 1.24);
  const x = xAt(flight);
  const y = yAt(flight);
  const vx = xAt(flight + 0.05) - xAt(flight - 0.05);
  const vy = yAt(flight + 0.05) - yAt(flight - 0.05);
  const heading = clamp(Math.atan2(vy, vx) * 0.12, -0.14, 0.14);
  const wingBeat = Math.sin(time * 8.8);
  const spread = 0.38 + 0.62 * Math.abs(wingBeat);
  const flap = wingBeat * 0.13;

  ctx.save();
  ctx.globalAlpha = appear;
  ctx.translate(x, y + Math.sin(time * 3.1) * 1.4);
  ctx.rotate(heading);
  ctx.scale(0.64, 0.64);
  ctx.shadowColor = "rgba(47,143,255,.5)";
  ctx.shadowBlur = 8;
  drawWing(-1, spread, flap);
  drawWing(1, spread, -flap);

  ctx.shadowBlur = 2;
  ctx.fillStyle = "#10234f";
  ctx.beginPath();
  ctx.ellipse(0, 7, 2.6, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4ebeff";
  ctx.beginPath();
  ctx.ellipse(0, -5, 2.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#183a72";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1, -8);
  ctx.quadraticCurveTo(-7, -20, -12, -18);
  ctx.moveTo(1, -8);
  ctx.quadraticCurveTo(7, -20, 12, -18);
  ctx.stroke();
  ctx.restore();
}

function drawCode(elapsed) {
  const alpha = smooth(5.6, 6.8, elapsed);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(205,190,200,.72)";
  ctx.font = "bold 8px monospace";
  ctx.fillText("A flower as beautiful as she is", 72, 756);
  ctx.font = "6px monospace";
  ctx.fillStyle = "rgba(170,165,172,.64)";
  codeLines.forEach((line, i) => ctx.fillText(line, 72, 770 + i * 9));
  ctx.fillStyle = "rgba(205,190,200,.55)";
  ctx.font = "7px monospace";
  ctx.fillText("", 440, 944);
  ctx.restore();
}

function showError() {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#d6a9bd";
  ctx.font = "12px monospace";
  ctx.fillText("bouquet assets are being prepared", 34, H / 2);
  ctx.fillStyle = "#888";
  ctx.fillText("refresh in a moment", 34, H / 2 + 24);
}

function frame(now) {
  if (document.hidden || !assetsReady) return;
  if (now - lastFrame < FRAME_INTERVAL) {
    animationFrame = requestAnimationFrame(frame);
    return;
  }
  lastFrame = now;
  const elapsed = (now - startedAt) / 1000;
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, H);
  drawDust(elapsed);
  drawParticles(elapsed);
  drawBouquet(elapsed, elapsed);
  drawDust(elapsed + 0.3);
  drawButterfly(elapsed, elapsed);
  drawCode(elapsed);
  animationFrame = requestAnimationFrame(frame);
}

function replay() {
  if (!assetsReady) return;
  cancelAnimationFrame(animationFrame);
  startedAt = performance.now();
  lastFrame = 0;
  spinRequested = false;
  spinReady = false;
  spinImage = null;
  animationFrame = requestAnimationFrame(frame);
}

canvas.addEventListener("click", replay);
window.addEventListener("keydown", event => {
  if (event.key === "r" || event.key === "R" || event.code === "Space") {
    if (event.code === "Space") event.preventDefault();
    replay();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(animationFrame);
  } else if (assetsReady) {
    lastFrame = 0;
    animationFrame = requestAnimationFrame(frame);
  }
});

loadAssets();
