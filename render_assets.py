from __future__ import annotations

import gc
import math
import sys
import types
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)

# The geometry and lighting in lily_bouquet.py do not need Pygame. A tiny stub
# lets this build script reuse that original renderer without opening a window.
pygame_stub = types.ModuleType("pygame")
pygame_stub.Surface = object
pygame_stub.font = types.SimpleNamespace(Font=object)
sys.modules.setdefault("pygame", pygame_stub)
sys.path.insert(0, str(ROOT))
import lily_bouquet as lb  # noqa: E402

WIDTH, HEIGHT = lb.WIDTH, lb.HEIGHT
OUT_W, OUT_H = 576, 1024
FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
FONT_SIZE = lb.CHAR_SIZE
FONT = ImageFont.truetype(FONT_PATH, FONT_SIZE)
CELL_W = round(FONT.getlength("0"))
CELL_H = max(1, round(FONT_SIZE * lb.LINE_HEIGHT))

CHARS = sorted(set("".join(token for group in lb.TOKENS for token in group)))
BLANK = CHARS.index(" ")
FLAT_TOKENS = [token for group in lb.TOKENS for token in group]
TOKEN_LEN = np.array([len(token) for token in FLAT_TOKENS])
TOKENS = np.zeros((len(FLAT_TOKENS), int(TOKEN_LEN.max())), np.int64)
for i, token in enumerate(FLAT_TOKENS):
    TOKENS[i, :len(token)] = [CHARS.index(char) for char in token]

ATLAS = np.zeros((len(CHARS), CELL_H, CELL_W), np.uint8)
for i, char in enumerate(CHARS):
    tile = Image.new("L", (CELL_W, CELL_H), 0)
    draw = ImageDraw.Draw(tile)
    bbox = draw.textbbox((0, 0), char, font=FONT)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (CELL_W - tw) // 2 - bbox[0]
    y = (CELL_H - th) // 2 - bbox[1]
    draw.text((x, y), char, font=FONT, fill=255)
    ink = np.asarray(tile, dtype=np.float32) / 255.0
    ATLAS[i] = np.rint(255 * (lb.CELL_FILL + (1 - lb.CELL_FILL) * ink)).astype(np.uint8)


def render_with_owner(self):
    yaw = math.radians(lb.TURN)
    tilt = math.radians(lb.CAMERA_TILT)
    cy, sy, cx, sx = math.cos(yaw), math.sin(yaw), math.cos(tilt), math.sin(tilt)
    view = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    turn = (view @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])).T.astype(np.float32)
    curves = self.lilies.curves()

    ids = self._select(turn)
    fly_pos = fly_nrm = None
    if self.butterfly:
        fly_pos, fly_nrm = (a @ view.T for a in self.butterfly.pose())
        ids = np.concatenate([ids, np.arange(self.bouquet, len(self.color))])
    lilies = self.lilies

    def place(part: np.ndarray):
        pos = self._gather(part, self.pos, lilies.petal_positions, lilies.stamen_positions, fly_pos, curves, turn)
        screen_x, screen_y, depth = self._project(pos)
        col = np.floor(screen_x / self.cell_w).astype(np.int64)
        row = np.floor(screen_y / self.cell_h).astype(np.int64)
        shown = np.flatnonzero((col >= 0) & (col < self.cols) & (row >= 0) & (row < self.rows))
        return part[shown], pos[shown], row[shown] * self.cols + col[shown], depth[shown]

    def light(part: np.ndarray, pos: np.ndarray):
        nrm = self._gather(part, self.nrm, lilies.petal_normals, lilies.stamen_normals, fly_nrm, curves, turn)
        return self._shade(part, pos, nrm)

    ids, pos, cell, depth = self._spread(place, ids)
    total = self.rows * self.cols
    near = np.full(total, np.inf, np.float32)
    np.minimum.at(near, cell, depth)
    front = depth <= near[cell] + 0.040
    ids, pos, cell, depth = ids[front], pos[front], cell[front], depth[front]
    shade, glint = self._spread(light, ids, pos)
    count = np.maximum(np.bincount(cell, minlength=total), 1)
    color = np.stack([np.bincount(cell, shade[:, k], minlength=total) / count for k in range(3)], axis=1)
    sparkle = np.zeros(total)
    np.maximum.at(sparkle, cell[glint > 0.2], glint[glint > 0.2])

    material = np.zeros(total, np.int64)
    owner = np.full(total, -1, np.int16)
    first = depth == near[cell]
    first_ids, first_cells = ids[first], cell[first]
    material[first_cells] = self.material[first_ids]

    petal_mask = (first_ids >= self.fixed) & (first_ids < self.petal_end)
    owner[first_cells[petal_mask]] = lilies.lily[first_ids[petal_mask] - self.fixed]
    stamen_mask = (first_ids >= self.petal_end) & (first_ids < self.bouquet)
    owner[first_cells[stamen_mask]] = (
        (first_ids[stamen_mask] - self.petal_end) // len(lilies.stamen_pos)
    ).astype(np.int16)

    material[sparkle > 0.45] = lb.DEW_M
    shape = (self.rows, self.cols)
    color = color.reshape(*shape, 3) * self._contact(near.reshape(shape))[..., None] * lb.BRIGHTNESS
    color = lb.mix(color, lb.rgb((255, 255, 255)), np.minimum(sparkle, 1.0).reshape(shape))
    material = material.reshape(shape)
    owner = owner.reshape(shape)
    self._close_gaps(near.reshape(shape), color, material)
    return np.clip(color, 0, 255), material, owner


lb.Scene.render = render_with_owner


def glyph_image(color: np.ndarray, material: np.ndarray, cell_mask: np.ndarray | None = None) -> Image.Image:
    rows, cols = material.shape
    light = color @ np.array([0.30, 0.59, 0.11])
    token = material * 3 + (light > 52).astype(int) + (light > 118)
    rr, cc = np.indices(material.shape)
    char = TOKENS[token, (cc + 5 * rr) % TOKEN_LEN[token]]
    char[light < 6] = BLANK

    glyphs = ATLAS[char].transpose(0, 2, 1, 3).reshape(rows * CELL_H, cols * CELL_W)
    tint = np.clip(color, 0, 255).astype(np.uint8)
    tint_image = Image.fromarray(tint, "RGB").resize((cols * CELL_W, rows * CELL_H), Image.Resampling.NEAREST)
    tint_array = np.asarray(tint_image, dtype=np.uint16)
    rgb = (glyphs[:, :, None].astype(np.uint16) * tint_array // 255).astype(np.uint8)

    if cell_mask is None:
        image = Image.new("RGB", (cols * CELL_W, rows * CELL_H), (5, 5, 5))
        image.paste(Image.fromarray(rgb, "RGB"), (0, 0))
        return image.resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)

    alpha = np.repeat(np.repeat(cell_mask.astype(np.uint8) * 255, CELL_H, axis=0), CELL_W, axis=1)
    rgba = np.dstack([rgb, alpha])
    return Image.fromarray(rgba, "RGBA").resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)


def save_webp(image: Image.Image, path: Path, quality: int = 88):
    image.save(path, "WEBP", quality=quality, method=6, exact=True)


def make_scene(with_butterfly: bool):
    lb.BUTTERFLY = with_butterfly
    lb.TURN = 81.933
    return lb.Scene(WIDTH, HEIGHT, CELL_W, CELL_H)


def render_static_layers():
    print("Building source-based bouquet layers...", flush=True)
    scene = make_scene(False)
    color, material, owner = scene.render()

    layer_masks = {
        "wrapper": (material == lb.PAPER_M) | (material == lb.RIBBON_M),
        "leaves": material == lb.LEAF_M,
        "roses": material == lb.ROSE_M,
    }
    for name, mask in layer_masks.items():
        save_webp(glyph_image(color, material, mask), OUT / (name + ".webp"), 90)

    for i in range(len(scene.lilies.origins)):
        mask = (owner == i) & np.isin(material, (lb.LILY_M, lb.STAMEN_M, lb.DEW_M))
        save_webp(glyph_image(color, material, mask), OUT / ("lily-" + str(i).zfill(2) + ".webp"), 92)

    save_webp(glyph_image(color, material), OUT / "bouquet-still.webp", 82)
    scene.pool.shutdown(wait=True)
    del scene, color, material, owner
    gc.collect()


def render_spin():
    print("Rendering 3D bouquet rotation...", flush=True)
    scene = make_scene(False)
    frames = []
    base = 81.933
    frame_count = 48
    for i in range(frame_count):
        lb.TURN = base + 360.0 * i / frame_count
        color, material, _ = scene.render()
        frames.append(glyph_image(color, material).convert("RGB"))
        if (i + 1) % 12 == 0:
            print(f"  spin {i + 1}/{frame_count}", flush=True)
    scene.pool.shutdown(wait=True)
    frames[0].save(
        OUT / "bouquet-spin.webp", "WEBP", save_all=True, append_images=frames[1:],
        duration=125, loop=0, quality=72, method=0
    )
    del scene, frames
    gc.collect()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "static"
    if mode == "static":
        render_static_layers()
    elif mode == "spin":
        render_spin()
    else:
        raise SystemExit("Usage: python render_assets.py [static|spin]")


if __name__ == "__main__":
    main()
