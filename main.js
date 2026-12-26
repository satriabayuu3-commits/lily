const W = 576;
const H = 1024;
const canvas = document.querySelector("#art");
const ctx = canvas.getContext("2d", { alpha: false });
canvas.width = W;
canvas.height = H;

const sourceCanvas = document.createElement("canvas");
sourceCanvas.width = W;
sourceCanvas.height = H;
const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });

const baseCanvas = document.createElement("canvas");
baseCanvas.width = W;
baseCanvas.height = H;
const baseCtx = baseCanvas.getContext("2d");

const codeCanvas = document.createElement("canvas");
codeCanvas.width = W;
codeCanvas.height = H;
const codeCtx = codeCanvas.getContext("2d");

const butterflyCanvas = document.createElement("canvas");
butterflyCanvas.width = 120;
butterflyCanvas.height = 150;
const butterflyCtx = butterflyCanvas.getContext("2d");

const leftWingCanvas = document.createElement("canvas");
leftWingCanvas.width = 120;
leftWingCanvas.height = 150;
const leftWingCtx = leftWingCanvas.getContext("2d");

const rightWingCanvas = document.createElement("canvas");
rightWingCanvas.width = 120;
rightWingCanvas.height = 150;
const rightWingCtx = rightWingCanvas.getContext("2d");

const bodyCanvas = document.createElement("canvas");
bodyCanvas.width = 120;
bodyCanvas.height = 150;
const bodyCtx = bodyCanvas.getContext("2d");

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let seed = 4;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const lowPower = (navigator.hardwareConcurrency || 4) <= 4;
const PARTICLE_STEP = lowPower ? 12 : 10;
const FRAME_INTERVAL = lowPower ? 1000 / 24 : 1000 / 30;
const dust = Array.from({ length: lowPower ? 36 : 72 }, () => ({
  x: random() * W,
  y: random() * H,
  r: 0.35 + random() * 1.05,
  speed: 0.12 + random() * 0.42,
  phase: random() * Math.PI * 2,
  blue: random() > 0.76
}));

const FLOWERS = [
  { x: 229, y: 183, delay: 2.25 },
  { x: 339, y: 176, delay: 2.68 },
  { x: 132, y: 219, delay: 3.11 },
  { x: 422, y: 249, delay: 3.54 },
  { x: 192, y: 312, delay: 3.97 },
  { x: 326, y: 310, delay: 4.40 },
  { x: 92, y: 328, delay: 4.83 },
  { x: 463, y: 335, delay: 5.26 }
];

const FLOWER_W = 116;
const FLOWER_H = 104;
const FLOWER_RX = 58;
const FLOWER_RY = 52;
const flowerCanvases = FLOWERS.map(() => {
  const c = document.createElement("canvas");
  c.width = FLOWER_W;
  c.height = FLOWER_H;
  return c;
});
const flowerContexts = flowerCanvases.map(c => c.getContext("2d"));
const particles = [];

function buildLayers() {
  const src = sourceCtx.getImageData(0, 0, W, H);
  const base = baseCtx.createImageData(W, H);
  const code = codeCtx.createImageData(W, H);
  const butterfly = butterflyCtx.createImageData(120, 150);
  const groupData = flowerCanvases.map(() =>
    sourceCtx.createImageData(FLOWER_W, FLOWER_H)
  );

  const centers = FLOWERS.map(f => [f.x, f.y]);
  const step = PARTICLE_STEP;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = src.data[i];
      const g = src.data[i + 1];
      const b = src.data[i + 2];
      const a = src.data[i + 3];
      const brightness = Math.max(r, g, b);

      if (y >= 710 && brightness > 16) {
        code.data[i] = r;
        code.data[i + 1] = g;
        code.data[i + 2] = b;
        code.data[i + 3] = a;
      }

      if (y < 85 || y > 710 || brightness < 18) continue;

      const isBlue = x >= 360 && x < 480 && y >= 80 && y < 230 &&
        b > 70 && b > r * 1.22 && b > g * 1.03;

      if (isBlue) {
        const bi = ((y - 80) * 120 + (x - 360)) * 4;
        butterfly.data[bi] = r;
        butterfly.data[bi + 1] = g;
        butterfly.data[bi + 2] = b;
        butterfly.data[bi + 3] = a;
        continue;
      }

      const isFlowerRegion = y >= 105 && y <= 390 && x >= 25 && x <= 550;
      let nearest = -1;
      let isPetal = false;

      if (isFlowerRegion) {
        let best = Infinity;
        for (let j = 0; j < centers.length; j++) {
          const dx = (x - centers[j][0]) / FLOWER_RX;
          const dy = (y - centers[j][1]) / FLOWER_RY;
          const distance = dx * dx + dy * dy;
          if (distance < best) {
            best = distance;
            nearest = j;
          }
        }

        if (best < 1) {
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const delta = max - min;
          let hue = 0;
          if (delta > 0) {
            if (max === r) hue = 60 * (((g - b) / delta) % 6);
            else if (max === g) hue = 60 * ((b - r) / delta + 2);
            else hue = 60 * ((r - g) / delta + 4);
            if (hue < 0) hue += 360;
          }
          const saturation = max > 0 ? delta / max : 0;
          isPetal = (hue >= 270 || hue <= 42) && saturation > 0.18 && max > 45;
        }
      }

      if (isPetal && nearest >= 0) {
        const flower = FLOWERS[nearest];
        const localX = x - (flower.x - FLOWER_RX);
        const localY = y - (flower.y - FLOWER_RY);
        const groupIndex = (localY * FLOWER_W + localX) * 4;
        const gi = groupData[nearest].data;
        gi[groupIndex] = r;
        gi[groupIndex + 1] = g;
        gi[groupIndex + 2] = b;
        gi[groupIndex + 3] = a;
        base.data[i] = Math.round(r * 0.82);
        base.data[i + 1] = Math.round(g * 0.82);
        base.data[i + 2] = Math.round(b * 0.82);
      } else {
        base.data[i] = r;
        base.data[i + 1] = g;
        base.data[i + 2] = b;
      }
      base.data[i + 3] = a;
    }
  }

  baseCtx.putImageData(base, 0, 0);
  codeCtx.putImageData(code, 0, 0);
  butterflyCtx.putImageData(butterfly, 0, 0);
  butterflyCtx.save();
  butterflyCtx.strokeStyle = "rgba(105,175,255,0.92)";
  butterflyCtx.lineWidth = 2;
  butterflyCtx.lineCap = "round";
  butterflyCtx.beginPath();
  butterflyCtx.moveTo(60, 68);
  butterflyCtx.lineTo(60, 105);
  butterflyCtx.moveTo(60, 70);
  butterflyCtx.lineTo(51, 57);
  butterflyCtx.moveTo(60, 70);
  butterflyCtx.lineTo(69, 57);
  butterflyCtx.stroke();
  butterflyCtx.fillStyle = "rgba(35,85,150,0.95)";
  butterflyCtx.beginPath();
  butterflyCtx.ellipse(60, 86, 3.2, 19, 0, 0, Math.PI * 2);
  butterflyCtx.fill();
  butterflyCtx.restore();

  leftWingCtx.clearRect(0, 0, 120, 150);
  leftWingCtx.save();
  leftWingCtx.beginPath();
  leftWingCtx.rect(0, 0, 60, 150);
  leftWingCtx.clip();
  leftWingCtx.drawImage(butterflyCanvas, 0, 0);
  leftWingCtx.restore();
  leftWingCtx.clearRect(50, 0, 10, 150);

  rightWingCtx.clearRect(0, 0, 120, 150);
  rightWingCtx.save();
  rightWingCtx.beginPath();
  rightWingCtx.rect(60, 0, 60, 150);
  rightWingCtx.clip();
  rightWingCtx.drawImage(butterflyCanvas, 0, 0);
  rightWingCtx.restore();
  rightWingCtx.clearRect(60, 0, 10, 150);

  bodyCtx.clearRect(0, 0, 120, 150);
  bodyCtx.drawImage(butterflyCanvas, 50, 48, 20, 65, 50, 48, 20, 65);

  groupData.forEach((data, i) => flowerContexts[i].putImageData(data, 0, 0));

  const pixels = src.data;
  for (let y = 2; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const i = (y * W + x) * 4;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const light = 0.30 * r + 0.59 * g + 0.11 * b;
      if (light < 34 || y >= 710) continue;

      const isBlue = x >= 360 && x < 480 && y >= 80 && y < 230 &&
        b > 70 && b > r * 1.22 && b > g * 1.03;
      if (isBlue) continue;

      let best = Infinity;
      for (const f of FLOWERS) {
        const dx = (x - f.x) / 58;
        const dy = (y - f.y) / 52;
        best = Math.min(best, dx * dx + dy * dy);
      }
      if (y >= 105 && y <= 390 && x >= 25 && x <= 550 && best < 1) continue;

      const angle = random() * Math.PI * 2;
      const distance = 90 + random() * 270;
      const delay = y > 315 ? 0.35 : 0.15;
      const duration = y > 315 ? 3.8 : 4.2;
      let glyphs = "i;:01{}";
      if (b > r * 1.12 && b > g * 0.92) glyphs = "\\/morpho{}";
      else if (g > r * 1.08 && g > b * 0.85) glyphs = ";,leaf()";
      else if (r > 130 && b > 65) glyphs = "~;lily()";

      const size = random() > 0.55 ? 5 : 6;
      particles.push({
        x, y,
        sx: clamp(x + Math.cos(angle) * distance, -80, W + 80),
        sy: clamp(y + Math.sin(angle) * distance * 0.72, -80, H + 80),
        delay,
        duration,
        phase: random() * Math.PI * 2,
        glyph: glyphs[Math.floor(random() * glyphs.length)],
        color: `rgb(${r},${g},${b})`,
        font: `bold ${size}px monospace`
      });
    }
  }
}

let startedAt = 0;
let animationFrame = 0;
let lastFrame = 0;

function drawDust(time) {
  for (const p of dust) {
    const x = (p.x + Math.sin(time * p.speed + p.phase) * 18 + W) % W;
    const y = (p.y - time * (3 + p.speed * 5) + H * 2) % H;
    ctx.fillStyle = p.blue
      ? "rgba(105,170,255,0.22)"
      : "rgba(205,170,190,0.16)";
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(elapsed) {
  if (elapsed > 8.2) return;

  ctx.textBaseline = "middle";
  for (const p of particles) {
    const q = clamp((elapsed - p.delay) / p.duration);
    if (q <= 0) continue;

    const eased = q * q * (3 - 2 * q);
    const drift = (1 - eased) * 13;
    const x = p.sx + (p.x - p.sx) * eased +
      Math.sin(elapsed * 1.35 + p.phase) * drift;
    const y = p.sy + (p.y - p.sy) * eased +
      Math.cos(elapsed * 1.2 + p.phase) * drift;

    ctx.globalAlpha = 0.16 + 0.72 * q;
    ctx.fillStyle = p.color;
    ctx.font = p.font;
    ctx.fillText(p.glyph, x, y);
  }
  ctx.globalAlpha = 1;
}

function drawBouquet(time, elapsed) {
  const baseReveal = smooth(0.35, 6.1, elapsed);
  const sway = Math.sin(time * 0.42);
  const angle = sway * 0.055;
  const yaw = 0.92 + 0.08 * (0.5 + 0.5 * Math.cos(time * 0.28));

  ctx.save();
  ctx.translate(288, 385);
  ctx.rotate(angle);
  ctx.scale(yaw, 1 + 0.006 * Math.sin(time * 0.55));
  ctx.translate(-288, -385);

  ctx.globalAlpha = baseReveal;
  ctx.drawImage(baseCanvas, 0, 0);

  FLOWERS.forEach((flower, i) => {
    const reveal = smooth(flower.delay, flower.delay + 0.82, elapsed);
    const pulse = elapsed > flower.delay + 0.82
      ? 0.008 * Math.sin(time * 1.35 + i * 0.8)
      : 0;
    const scale = 0.35 + 0.65 * reveal + pulse;
    const left = flower.x - FLOWER_RX;
    const top = flower.y - FLOWER_RY;

    ctx.save();
    ctx.globalAlpha = baseReveal * reveal;
    ctx.translate(flower.x, flower.y);
    ctx.rotate((1 - reveal) * Math.sin(time * 1.6 + i) * 0.12);
    ctx.scale(scale, scale);
    ctx.translate(-flower.x, -flower.y);
    ctx.shadowColor = "rgba(255,125,190,0.55)";
    ctx.shadowBlur = 10 * reveal;
    ctx.drawImage(flowerCanvases[i], left, top);
    ctx.restore();
  });

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawButterfly(time, elapsed) {
  const appear = smooth(4.0, 5.1, elapsed);
  if (appear <= 0) return;

  // A small wandering path beside the bouquet, not a circular orbit.
  const flight = Math.max(0, elapsed - 4.0);
  const xAt = t => 431 + 12 * Math.sin(t * 0.42) + 3.5 * Math.sin(t * 1.05);
  const yAt = t => 154 + 10 * Math.sin(t * 0.58 + 0.7) + 2.8 * Math.sin(t * 1.3);
  const x = xAt(flight);
  const y = yAt(flight);
  const vx = xAt(flight + 0.04) - xAt(flight - 0.04);
  const vy = yAt(flight + 0.04) - yAt(flight - 0.04);
  const heading = clamp(vx * 0.003 - vy * 0.0015, -0.10, 0.10);
  const flap = Math.sin(time * 9.8);
  const wingAngle = 0.34 * flap;
  const bob = Math.sin(time * 3.1) * 1.2;

  ctx.save();
  ctx.globalAlpha = appear;
  ctx.translate(x, y + bob);
  ctx.rotate(heading);
  ctx.scale(0.66, 0.66);
  ctx.shadowColor = "rgba(58,150,255,0.42)";
  ctx.shadowBlur = 7;

  function wing(side, angle) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(angle);

    const upper = ctx.createLinearGradient(3, -28, 43, -4);
    upper.addColorStop(0, "#b8f4ff");
    upper.addColorStop(0.32, "#37b8ff");
    upper.addColorStop(0.72, "#1768d5");
    upper.addColorStop(1, "#102b78");

    ctx.beginPath();
    ctx.moveTo(1, -3);
    ctx.bezierCurveTo(9, -18, 25, -36, 40, -30);
    ctx.bezierCurveTo(54, -24, 47, -7, 10, 6);
    ctx.bezierCurveTo(7, 3, 4, 0, 1, -3);
    ctx.closePath();
    ctx.fillStyle = upper;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "rgba(7,28,76,0.9)";
    ctx.stroke();

    const lower = ctx.createLinearGradient(2, 3, 29, 28);
    lower.addColorStop(0, "#39bfff");
    lower.addColorStop(0.62, "#1769d2");
    lower.addColorStop(1, "#10285f");
    ctx.beginPath();
    ctx.moveTo(5, 3);
    ctx.bezierCurveTo(19, 5, 33, 13, 29, 25);
    ctx.bezierCurveTo(25, 38, 10, 31, 1, 8);
    ctx.closePath();
    ctx.fillStyle = lower;
    ctx.fill();
    ctx.strokeStyle = "rgba(7,28,76,0.86)";
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(193,244,255,0.72)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4, 1);
    ctx.quadraticCurveTo(22, -12, 39, -27);
    ctx.moveTo(7, 5);
    ctx.quadraticCurveTo(18, 15, 26, 28);
    ctx.stroke();

    ctx.fillStyle = "rgba(224,250,255,0.95)";
    for (const [sx, sy, radius] of [[34,-24,1.7],[41,-19,1.25],[29,-28,1.1],[23,24,1.1]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  wing(-1, wingAngle);
  wing(1, -wingAngle);

  // Thorax, abdomen and antennae stay steady while the wings flap.
  ctx.shadowBlur = 2;
  ctx.fillStyle = "#10285c";
  ctx.beginPath();
  ctx.ellipse(0, 4, 2.8, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#55cfff";
  ctx.beginPath();
  ctx.ellipse(0, -5, 2.4, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#173b79";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1, -8);
  ctx.quadraticCurveTo(-7, -18, -11, -17);
  ctx.moveTo(1, -8);
  ctx.quadraticCurveTo(7, -18, 11, -17);
  ctx.stroke();

  ctx.restore();
  ctx.globalAlpha = 1;
}
function drawCode(elapsed) {
  ctx.globalAlpha = smooth(4.8, 6.5, elapsed);
  ctx.drawImage(codeCanvas, 0, 0);
  ctx.globalAlpha = 1;
}

function frame(now) {
  if (document.hidden) return;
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
  drawButterfly(elapsed, elapsed);
  drawCode(elapsed);

  animationFrame = requestAnimationFrame(frame);
}

function replay() {
  cancelAnimationFrame(animationFrame);
  startedAt = performance.now();
  lastFrame = 0;
  animationFrame = requestAnimationFrame(frame);
}

async function loadArtwork() {
  try {
    const names = ["00", "01", "02", "03", "04", "05"];
    const chunks = await Promise.all(names.map(async name => {
      const response = await fetch(`./art-part-${name}.txt?v=3`);
      if (!response.ok) throw new Error("Artwork part could not be loaded");
      return response.text();
    }));

    const binary = atob(chunks.join("").trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    const art = new Image();
    art.onload = () => {
      sourceCtx.drawImage(art, 0, 0, W, H);
      buildLayers();
      URL.revokeObjectURL(art.src);
      replay();
    };
    art.onerror = showError;
    art.src = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  } catch (error) {
    showError();
  }
}

function showError() {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#d6a9bd";
  ctx.font = "12px monospace";
  ctx.fillText("lily artwork could not load", 32, H / 2);
  ctx.fillStyle = "#888";
  ctx.fillText("refresh the page and try again", 32, H / 2 + 24);
}

canvas.addEventListener("click", replay);
window.addEventListener("keydown", event => {
  if (event.key === "r" || event.key === "R" || event.code === "Space") replay();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(animationFrame);
  } else {
    lastFrame = 0;
    animationFrame = requestAnimationFrame(frame);
  }
});

loadArtwork();
