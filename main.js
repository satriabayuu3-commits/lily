const W = 576;
const H = 1024;
const canvas = document.querySelector("#art");
const ctx = canvas.getContext("2d", { alpha: false });
canvas.width = W;
canvas.height = H;

const target = document.createElement("canvas");
target.width = W;
target.height = H;
const targetCtx = target.getContext("2d", { willReadFrequently: true });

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

const particles = [];
const dust = Array.from({ length: 260 }, () => ({
  x: random() * W,
  y: random() * H,
  r: 0.35 + random() * 1.15,
  speed: 0.12 + random() * 0.42,
  phase: random() * Math.PI * 2,
  blue: random() > 0.76
}));

function prepareParticles() {
  const pixels = targetCtx.getImageData(0, 0, W, H).data;
  for (let y = 2; y < H; y += 6) {
    for (let x = 0; x < W; x += 6) {
      const i = (y * W + x) * 4;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const light = 0.30 * r + 0.59 * g + 0.11 * b;
      if (light < 34) continue;

      const angle = random() * Math.PI * 2;
      const distance = 90 + random() * 270;
      const delay = y > 720 ? 4.55 : y > 315 ? 0.25 : 1.65;
      const duration = y > 720 ? 2.7 : y > 315 ? 4.0 : 4.8;
      let glyphs = "i;:01{}";
      if (b > r * 1.12 && b > g * 0.92) glyphs = "\\/morpho{}";
      else if (g > r * 1.08 && g > b * 0.85) glyphs = ";,leaf()";
      else if (r > 130 && b > 65) glyphs = "~;lily()";
      const glyph = glyphs[Math.floor(random() * glyphs.length)];

      particles.push({
        x, y, r, g, b, glyph,
        sx: clamp(x + Math.cos(angle) * distance, -80, W + 80),
        sy: clamp(y + Math.sin(angle) * distance * 0.72, -80, H + 80),
        delay,
        duration,
        phase: random() * Math.PI * 2,
        size: 4.5 + random() * 1.4
      });
    }
  }
}

let art;
let startedAt = 0;
let animationFrame = 0;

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

function frame(now) {
  const elapsed = (now - startedAt) / 1000;
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, H);
  drawDust(elapsed);

  if (elapsed < 8.2) {
    ctx.textBaseline = "middle";
    ctx.font = "bold 6px monospace";

    for (const p of particles) {
      const q = clamp((elapsed - p.delay) / p.duration);
      if (q <= 0) continue;
      const eased = q * q * (3 - 2 * q);
      const drift = (1 - eased) * 16;
      const x = p.sx + (p.x - p.sx) * eased
        + Math.sin(elapsed * 1.4 + p.phase) * drift;
      const y = p.sy + (p.y - p.sy) * eased
        + Math.cos(elapsed * 1.25 + p.phase) * drift;
      const alpha = 0.16 + 0.72 * q;
      ctx.font = `bold ${p.size}px monospace`;
      ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha})`;
      ctx.fillText(p.glyph, x, y);
    }

    const reveal = smooth(5.8, 8.15, elapsed);
    ctx.globalAlpha = reveal;
    ctx.drawImage(target, 0, 0);
    ctx.globalAlpha = 1;
  } else {
    ctx.drawImage(target, 0, 0);
  }

  if (elapsed < 8.35) {
    animationFrame = requestAnimationFrame(frame);
  } else {
    ctx.drawImage(target, 0, 0);
  }
}

function replay() {
  cancelAnimationFrame(animationFrame);
  startedAt = performance.now();
  animationFrame = requestAnimationFrame(frame);
}

async function loadArtwork() {
  try {
    const names = ["00", "01", "02", "03", "04", "05"];
    const chunks = await Promise.all(names.map(async name => {
      const response = await fetch(`./art-part-${name}.txt?v=2`);
      if (!response.ok) throw new Error("Artwork part could not be loaded");
      return response.text();
    }));
    const encoded = chunks.join("").trim();
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    art = new Image();
    art.onload = () => {
      targetCtx.drawImage(art, 0, 0, W, H);
      prepareParticles();
      replay();
    };
    art.onerror = () => showError();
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

loadArtwork();
