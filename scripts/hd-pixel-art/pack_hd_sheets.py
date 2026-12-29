#!/usr/bin/env python3
"""
Deterministic HD sprite-sheet extractor & packer for GitHem Phase 2.1A.

Reads the 4 concept-matched anime pixel-art plates (flat #00FF00 chroma-key background),
applies border-flood-fill + enclosed chroma-hole removal with green-spill suppression
(preserving inner foliage and green clothing/helmet), scales to cohesive 1440x810 2.5D
proportions, synthesizes quiet/closed variants & subtle pixel animation frames, generates
seamless Saigon terrazzo/asphalt ground tiles, and packs 5 clean PNG sheets into:
  public/assets/hd-v1/

Run:
  py scripts/hd-pixel-art/pack_hd_sheets.py
"""

from __future__ import annotations

import json
import os
from collections import deque
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

ARTIFACT_DIR = Path(r"C:\Users\LEWIS\.gemini\antigravity\brain\52245ff1-b8d8-492b-9648-a4c78b691d3a")
RAW_PLATES = {
    "sky": ARTIFACT_DIR / "skyline_and_flanks_1798551223233.jpg",
    "cafe": ARTIFACT_DIR / "cafe_facade_open_1798551224617.jpg",
    "props": ARTIFACT_DIR / "cafe_props_street_1798551223500.jpg",
    "chars": ARTIFACT_DIR / "anime_characters_v3_1798551471481.jpg",
}

OUT_DIR = Path(os.getcwd()) / "public" / "assets" / "hd-v1"
MANIFEST_PATH = Path(os.getcwd()) / "scripts" / "hd-pixel-art" / "hd-manifest.json"


def is_bright_chroma(r: int, g: int, b: int) -> bool:
    """Strict bright-neon chroma green detector that avoids eating muted/tropical foliage."""
    return g >= 165 and (g - max(r, b)) >= 68 and r <= 145 and b <= 145


def is_soft_chroma_edge(r: int, g: int, b: int) -> bool:
    """Slightly wider detector used only immediately adjacent to confirmed chroma background."""
    return g >= 135 and (g - max(r, b)) >= 45 and r <= 165 and b <= 165


def remove_chroma_background(im: Image.Image, remove_inner_holes: bool = True) -> Image.Image:
    """Removes flat #00FF00 background via border flood-fill + optional pure-chroma hole cleanup."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    mask = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    # 1. Seed border flood-fill from every edge chroma pixel
    for x in range(w):
        for y in (0, h - 1):
            r, g, b = px[x, y]
            if is_soft_chroma_edge(r, g, b) and not mask[y][x]:
                mask[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b = px[x, y]
            if is_soft_chroma_edge(r, g, b) and not mask[y][x]:
                mask[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not mask[ny][nx]:
                r, g, b = px[nx, ny]
                if is_soft_chroma_edge(r, g, b):
                    mask[ny][nx] = True
                    q.append((nx, ny))

    # 2. Remove enclosed bright-neon #00FF00 holes (e.g., inside bicycle spokes, stool legs, railings)
    if remove_inner_holes:
        for y in range(h):
            for x in range(w):
                if not mask[y][x]:
                    r, g, b = px[x, y]
                    if is_bright_chroma(r, g, b):
                        mask[y][x] = True

    # 3. Expand 1px soft spill suppression on foreground edge pixels touching background
    rgba = rgb.convert("RGBA")
    out_px = rgba.load()
    for y in range(h):
        for x in range(w):
            if mask[y][x]:
                out_px[x, y] = (0, 0, 0, 0)
                continue
            touches_bg = False
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h and mask[ny][nx]:
                    touches_bg = True
                    break
            if touches_bg:
                r, g, b = px[x, y]
                if g > max(r, b) + 18:
                    # Suppress neon green JPEG bleed along the dark-plum pixel outline
                    new_g = min(g, max(r, b) + 6)
                    if g - max(r, b) > 36 and r < 110 and b < 110:
                        out_px[x, y] = (0, 0, 0, 0)
                    else:
                        out_px[x, y] = (r, new_g, b, 255)

    return rgba


def trim_transparent(im: Image.Image, pad: int = 0) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    return im.crop((x0, y0, x1, y1))


def crop_and_clean(
    plate: Image.Image,
    box: Tuple[int, int, int, int],
    target_size: Tuple[int, int],
    remove_holes: bool = True,
) -> Image.Image:
    cropped = plate.crop(box)
    cleaned = remove_chroma_background(cropped, remove_inner_holes=remove_holes)
    trimmed = trim_transparent(cleaned, pad=0)
    # Use BOX/LANCZOS downsample into RGBA then harden alpha so edges stay crisp pixel-art
    scaled = trimmed.resize(target_size, Image.Resampling.LANCZOS)
    px = scaled.load()
    for y in range(scaled.height):
        for x in range(scaled.width):
            r, g, b, a = px[x, y]
            if a < 115:
                px[x, y] = (0, 0, 0, 0)
            else:
                px[x, y] = (r, g, b, 255)
    return scaled


def quantize_sheet(im: Image.Image, max_colors: int = 128) -> Image.Image:
    """Reduces color count while preserving crisp alpha transparency for true pixel-art feel."""
    rgba = im.convert("RGBA")
    alpha = rgba.split()[3]
    rgb = rgba.convert("RGB")
    quantized = rgb.quantize(colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = quantized.convert("RGBA")
    out_px = out.load()
    a_px = alpha.load()
    for y in range(out.height):
        for x in range(out.width):
            if a_px[x, y] < 128:
                out_px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, _ = out_px[x, y]
                out_px[x, y] = (r, g, b, 255)
    return out


def make_quiet_cafe_facade(open_facade: Image.Image) -> Image.Image:
    """Draws a weathered corrugated steel roller shutter cleanly over the open Cà Phê Hẻm doorway."""
    quiet = open_facade.copy()
    draw = ImageDraw.Draw(quiet)
    w, h = quiet.size
    # Exact doorway coordinates flush inside the left & right masonry pillars
    x0 = int(w * 0.168)
    x1 = int(w * 0.692)
    y0 = int(h * 0.706)
    y1 = int(h * 0.990)

    # Dark recessed doorframe
    draw.rectangle([x0 - 2, y0 - 2, x1 + 2, y1], fill=(56, 46, 48, 255))
    # Corrugated metal slats
    for sy in range(y0, y1, 5):
        draw.rectangle([x0, sy, x1, min(sy + 1, y1)], fill=(142, 148, 156, 255))
        draw.rectangle([x0, min(sy + 2, y1), x1, min(sy + 3, y1)], fill=(108, 114, 124, 255))
        draw.rectangle([x0, min(sy + 4, y1), x1, min(sy + 4, y1)], fill=(78, 82, 92, 255))
        if sy % 15 == 0:
            draw.line([(x0 + 2, sy + 2), (x0 + 18, sy + 2)], fill=(124, 92, 74, 255))
            draw.line([(x1 - 22, sy + 2), (x1 - 3, sy + 2)], fill=(120, 90, 72, 255))

    mid_x = (x0 + x1) // 2
    draw.rectangle([mid_x - 8, y1 - 24, mid_x + 8, y1 - 14], fill=(64, 68, 76, 255))
    draw.rectangle([mid_x - 5, y1 - 21, mid_x + 5, y1 - 17], fill=(168, 158, 134, 255))
    draw.rectangle([x0, y1 - 4, x1, y1], fill=(62, 66, 74, 255))
    return quiet


def make_closed_banhmi_cart(open_cart: Image.Image) -> Image.Image:
    """Muted, resting state for quiet mornings using a cool shade tint over the upper glass case."""
    closed = open_cart.copy()
    w, h = closed.size
    px = closed.load()
    for y in range(int(h * 0.24), int(h * 0.56)):
        for x in range(int(w * 0.14), int(w * 0.88)):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Soft cool dusk-slate tint suggesting closed/unlit glass display without breaking perspective
            nr = int(r * 0.56 + 34)
            ng = int(g * 0.58 + 38)
            nb = int(b * 0.66 + 48)
            px[x, y] = (min(255, nr), min(255, ng), min(255, nb), a)
    return closed


def strip_tiny_specks(im: Image.Image, min_component: int = 16) -> Image.Image:
    """Removes stray floating 1-15px chroma-edge dust islands from foliage sprites."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] == 0:
                continue
            q = deque([(x, y)])
            seen[y][x] = True
            comp: List[Tuple[int, int]] = []
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 0:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            if len(comp) < min_component:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)
    return rgba


def make_bob_frame(im: Image.Image, dy: int = -1, dx: int = 0) -> Image.Image:
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (dx, dy))
    return out


def make_breathe_frame(im: Image.Image) -> Image.Image:
    """Gentle 1px upper-body vertical expansion for idle/sleeping breathing."""
    w, h = im.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    split = h // 2
    top = im.crop((0, 0, w, split))
    bot = im.crop((0, split, w, h))
    out.paste(bot, (0, split))
    out.paste(top, (0, max(0, split - top.height - 1)))
    return out


def make_coffee_steam_frames() -> List[Image.Image]:
    """4 crisp pixel-art rising steam wisps (24x40 each)."""
    frames: List[Image.Image] = []
    patterns = [
        [(10, 34, 3), (12, 28, 3), (11, 22, 2), (13, 16, 2)],
        [(11, 31, 3), (10, 25, 3), (13, 19, 2), (12, 12, 2)],
        [(12, 29, 3), (11, 23, 3), (10, 17, 2), (12, 9, 2)],
        [(10, 33, 2), (13, 26, 3), (11, 20, 2), (14, 13, 1)],
    ]
    for pts in patterns:
        im = Image.new("RGBA", (24, 40), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for idx, (cx, cy, r) in enumerate(pts):
            alpha = max(65, 190 - idx * 38)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(252, 245, 232, alpha))
        frames.append(im)
    return frames


def make_falling_leaf_frames() -> List[Image.Image]:
    frames: List[Image.Image] = []
    f0 = Image.new("RGBA", (12, 8), (0, 0, 0, 0))
    d0 = ImageDraw.Draw(f0)
    # Bougainvillea magenta petal cluster
    d0.polygon([(2, 4), (6, 1), (10, 4), (6, 7)], fill=(226, 76, 146, 255))
    d0.point((5, 3), fill=(252, 168, 204, 255))
    f1 = Image.new("RGBA", (12, 8), (0, 0, 0, 0))
    d1 = ImageDraw.Draw(f1)
    d1.polygon([(3, 2), (9, 3), (8, 7), (2, 6)], fill=(214, 62, 132, 255))
    d1.point((5, 3), fill=(248, 152, 192, 255))
    frames.extend([f0, f1])
    return frames


def make_sidewalk_tile() -> Image.Image:
    """Seamless 96x96 Saigon pink-ochre patterned terrazzo sidewalk tile matching concept art."""
    size = 96
    im = Image.new("RGBA", (size, size), (212, 178, 164, 255))
    d = ImageDraw.Draw(im)
    tile = 32
    for row in range(3):
        for col in range(3):
            x0, y0 = col * tile, row * tile
            x1, y1 = x0 + tile - 1, y0 + tile - 1
            # Slight warm variation per tile without noisy checkerboarding
            shade = ((row * 3 + col * 5) % 3) * 4
            base = (210 + shade, 172 + shade // 2, 160 + shade // 2, 255)
            inner = (224 + shade // 2, 188 + shade // 2, 176, 255)
            grout = (144, 114, 110, 255)
            hi = (238, 204, 192, 255)
            d.rectangle([x0, y0, x1, y1], fill=base)
            # Outer mortar seam
            d.rectangle([x0, y0, x1, y1], outline=grout)
            # Top-left warm bevel highlight
            d.line([(x0 + 1, y0 + 1), (x1 - 2, y0 + 1)], fill=hi)
            d.line([(x0 + 1, y0 + 1), (x0 + 1, y1 - 2)], fill=hi)
            # Subtle Saigon square inner groove
            d.rectangle([x0 + 7, y0 + 7, x1 - 7, y1 - 7], outline=(172, 138, 130, 255))
            d.rectangle([x0 + 8, y0 + 8, x1 - 8, y1 - 8], fill=inner)
            # Inner diagonal corner ticks
            for ox, oy in ((x0 + 2, y0 + 2), (x1 - 4, y0 + 2), (x0 + 2, y1 - 4), (x1 - 4, y1 - 4)):
                d.rectangle([ox, oy, ox + 2, oy + 2], fill=(186, 148, 140, 255))
    return im


def make_curb_strip() -> Image.Image:
    im = Image.new("RGBA", (96, 22), (168, 148, 138, 255))
    d = ImageDraw.Draw(im)
    # Top sunlit lip
    d.rectangle([0, 0, 95, 5], fill=(208, 186, 174, 255))
    d.line([(0, 0), (95, 0)], fill=(230, 210, 198, 255))
    # Front bevel face
    d.rectangle([0, 6, 95, 18], fill=(138, 120, 118, 255))
    # Dark gutter shadow strip
    d.rectangle([0, 19, 95, 21], fill=(76, 66, 72, 255))
    # Segment joints
    for x in (0, 32, 64):
        d.line([(x, 0), (x, 21)], fill=(96, 82, 84, 255))
    return im


def make_drain_grate() -> Image.Image:
    im = Image.new("RGBA", (44, 18), (62, 58, 66, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 43, 17], outline=(40, 38, 46, 255))
    for x in range(4, 40, 6):
        d.rectangle([x, 3, x + 3, 14], fill=(28, 26, 34, 255))
        d.line([(x + 3, 3), (x + 3, 14)], fill=(96, 90, 98, 255))
    return im


def make_road_tile() -> Image.Image:
    """Seamless 160x128 weathered Saigon asphalt road with subtle horizontal sheen & dashed lane line."""
    w, h = 160, 128
    im = Image.new("RGBA", (w, h), (104, 102, 114, 255))
    d = ImageDraw.Draw(im)
    # Soft gutter edge darkening
    d.rectangle([0, 0, w - 1, 6], fill=(84, 82, 94, 255))
    d.rectangle([0, 7, w - 1, 14], fill=(96, 94, 108, 255))
    # Subtle worn tire track bands
    d.rectangle([0, 34, w - 1, 52], fill=(98, 96, 108, 255))
    d.rectangle([0, 82, w - 1, 100], fill=(98, 96, 108, 255))
    # Subtle weathered aggregate specks (intentional sparse clusters, zero heavy noise)
    specks = [
        (14, 22), (48, 30), (96, 18), (132, 42), (24, 96), (72, 110),
        (118, 92), (144, 108), (64, 46), (112, 74), (36, 72), (148, 28),
    ]
    for sx, sy in specks:
        d.rectangle([sx, sy, sx + 2, sy], fill=(120, 118, 130, 255))
        d.point((sx + 1, sy + 1), fill=(86, 84, 96, 255))
    # Hairline asphalt crack cluster
    d.line([(20, 18), (32, 22), (42, 20)], fill=(72, 70, 82, 255))
    d.line([(106, 106), (118, 102), (128, 105)], fill=(72, 70, 82, 255))
    # Crisp dashed white lane divider across center
    d.rectangle([18, 62, 78, 67], fill=(218, 214, 212, 255))
    d.rectangle([18, 67, 78, 68], fill=(168, 164, 168, 255))
    d.rectangle([118, 62, 159, 67], fill=(218, 214, 212, 255))
    return im


def pack_row(
    sprites: List[Tuple[str, List[Image.Image], int, int, Optional[int], Optional[Dict]]],
    sheet_id: str,
    file_name: str,
    max_colors: int = 128,
    pad: int = 4,
    max_row_w: int = 1500,
) -> Tuple[Image.Image, Dict]:
    """Shelf-packs named sprites (single-frame or horizontal frame strip) into one PNG sheet."""
    x = pad
    y = pad
    row_h = 0
    placements = []
    canvas_w = pad

    for name, frames, anchor_x, anchor_y, frame_ms, footprint in sprites:
        fw, fh = frames[0].size
        strip_w = fw * len(frames)
        if x > pad and x + strip_w + pad > max_row_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placements.append((name, frames, x, y, fw, fh, anchor_x, anchor_y, frame_ms, footprint))
        x += strip_w + pad
        canvas_w = max(canvas_w, x)
        row_h = max(row_h, fh)

    canvas_h = y + row_h + pad
    sheet = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    manifest_sprites: Dict[str, Dict] = {}

    for name, frames, px_x, px_y, fw, fh, ax, ay, frame_ms, footprint in placements:
        for i, fr in enumerate(frames):
            sheet.paste(fr, (px_x + i * fw, px_y))
        entry: Dict = {
            "id": name,
            "sheet": sheet_id,
            "x": px_x,
            "y": px_y,
            "w": fw,
            "h": fh,
            "anchorX": ax,
            "anchorY": ay,
        }
        if len(frames) > 1 and frame_ms is not None:
            entry["animation"] = {
                "frames": len(frames),
                "frameDurationMs": frame_ms,
                "frameStrideX": fw,
                "frameStrideY": 0,
            }
        if footprint is not None:
            entry["footprint"] = footprint
        manifest_sprites[name] = entry

    quantized = quantize_sheet(sheet, max_colors=max_colors)
    out_path = OUT_DIR / file_name
    quantized.save(out_path, format="PNG", optimize=True)
    size_bytes = out_path.stat().st_size

    sheet_meta = {
        "id": sheet_id,
        "url": f"/assets/hd-v1/{file_name}",
        "fileName": file_name,
        "width": quantized.width,
        "height": quantized.height,
        "bytes": size_bytes,
    }
    return quantized, {"sheet": sheet_meta, "sprites": manifest_sprites}


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    raw = {k: Image.open(p).convert("RGB") for k, p in RAW_PLATES.items()}

    all_sheets: Dict[str, Dict] = {}
    all_sprites: Dict[str, Dict] = {}
    total_bytes = 0

    # 1. Skyline & Flanking Townhouses
    skyline_strip = crop_and_clean(raw["sky"], (0, 82, 1344, 256), (1440, 172), remove_holes=True)
    flank_left = crop_and_clean(raw["sky"], (298, 304, 562, 748), (242, 428), remove_holes=True)
    flank_right = crop_and_clean(raw["sky"], (784, 286, 1048, 744), (240, 442), remove_holes=True)

    _, res = pack_row(
        [
            ("hd_skyline_strip", [skyline_strip], 0, 172, None, None),
            ("hd_flank_left", [flank_left], 121, 428, None, None),
            ("hd_flank_right", [flank_right], 120, 442, None, None),
        ],
        "hdSkyline",
        "hd-skyline-sheet.png",
        max_colors=128,
        max_row_w=1500,
    )
    all_sheets["hdSkyline"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 2. Flagship Cà Phê Hẻm Architecture (Open & Quiet shuttered states)
    cafe_open = crop_and_clean(raw["cafe"], (214, 58, 836, 952), (376, 548), remove_holes=True)
    cafe_quiet = make_quiet_cafe_facade(cafe_open)

    _, res = pack_row(
        [
            ("hd_cafe_facade_open", [cafe_open], 188, 548, None, None),
            ("hd_cafe_facade_quiet", [cafe_quiet], 188, 548, None, None),
        ],
        "hdCafeArch",
        "hd-cafe-arch-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdCafeArch"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 3. Modular Café & Street Props
    counter = crop_and_clean(raw["props"], (50, 34, 364, 316), (92, 82))
    chalkboard = crop_and_clean(raw["props"], (442, 50, 622, 286), (52, 70))
    steel_table = crop_and_clean(raw["props"], (710, 46, 966, 286), (72, 66))
    banhmi_open = crop_and_clean(raw["props"], (1054, 18, 1262, 314), (72, 106))
    banhmi_closed = make_closed_banhmi_cart(banhmi_open)
    stool_red = crop_and_clean(raw["props"], (66, 356, 200, 498), (30, 32))
    stool_blue = crop_and_clean(raw["props"], (208, 356, 346, 498), (30, 32))
    stool_stack = crop_and_clean(raw["props"], (418, 310, 558, 512), (38, 58))
    fan0 = crop_and_clean(raw["props"], (640, 300, 772, 512), (38, 64))
    fan1 = make_bob_frame(fan0, dy=0, dx=1)
    pole = crop_and_clean(raw["props"], (816, 290, 958, 738), (94, 256))
    plant = strip_tiny_specks(crop_and_clean(raw["props"], (1058, 338, 1282, 586), (62, 70)), 14)
    scooter = crop_and_clean(raw["props"], (56, 518, 358, 738), (94, 67))
    bicycle = crop_and_clean(raw["props"], (430, 530, 744, 738), (98, 63))
    dog0 = crop_and_clean(raw["props"], (960, 644, 1152, 736), (56, 24))
    dog1 = make_breathe_frame(dog0)
    cat0 = crop_and_clean(raw["props"], (1166, 606, 1300, 734), (42, 40))
    cat1 = make_bob_frame(cat0, dy=-1, dx=0)
    steam_frames = make_coffee_steam_frames()

    _, res = pack_row(
        [
            ("hd_cafe_counter", [counter], 46, 80, None, {"w": 84, "h": 18, "offsetX": -42, "offsetY": -16}),
            ("hd_chalkboard_menu", [chalkboard], 26, 68, None, {"w": 36, "h": 12, "offsetX": -18, "offsetY": -10}),
            ("hd_steel_table", [steel_table], 36, 62, None, {"w": 54, "h": 16, "offsetX": -27, "offsetY": -14}),
            ("hd_banhmi_cart_open", [banhmi_open], 36, 104, None, {"w": 58, "h": 18, "offsetX": -29, "offsetY": -16}),
            ("hd_banhmi_cart_closed", [banhmi_closed], 36, 104, None, {"w": 58, "h": 18, "offsetX": -29, "offsetY": -16}),
            ("hd_stool_red", [stool_red], 15, 30, None, None),
            ("hd_stool_blue", [stool_blue], 15, 30, None, None),
            ("hd_stool_stack", [stool_stack], 19, 56, None, {"w": 30, "h": 12, "offsetX": -15, "offsetY": -10}),
            ("hd_standing_fan", [fan0, fan1], 19, 62, 220, None),
            ("hd_utility_pole", [pole], 43, 254, None, {"w": 22, "h": 12, "offsetX": -11, "offsetY": -10}),
            ("hd_potted_plant", [plant], 31, 68, None, None),
            ("hd_parked_scooter", [scooter], 47, 65, None, {"w": 82, "h": 16, "offsetX": -41, "offsetY": -14}),
            ("hd_parked_bicycle", [bicycle], 49, 61, None, {"w": 84, "h": 14, "offsetX": -42, "offsetY": -12}),
            ("hd_sleeping_dog", [dog0, dog1], 28, 22, 1100, None),
            ("hd_calico_cat", [cat0, cat1], 21, 38, 480, None),
            ("hd_coffee_steam", steam_frames, 12, 38, 320, None),
        ],
        "hdProps",
        "hd-props-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdProps"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 4. Anime HD Characters & Riders
    barista_pour0 = crop_and_clean(raw["chars"], (106, 14, 230, 252), (46, 94))
    barista_pour1 = make_breathe_frame(barista_pour0)
    barista_wipe0 = crop_and_clean(raw["chars"], (450, 12, 560, 252), (40, 94))
    barista_wipe1 = make_breathe_frame(barista_wipe0)
    cust_student0 = crop_and_clean(raw["chars"], (774, 42, 904, 252), (50, 84))
    cust_student1 = make_breathe_frame(cust_student0)
    cust_hoodie0 = crop_and_clean(raw["chars"], (1106, 40, 1246, 252), (54, 84))
    cust_hoodie1 = make_breathe_frame(cust_hoodie0)
    student_girl0 = crop_and_clean(raw["chars"], (124, 264, 214, 506), (34, 96))
    student_girl1 = make_breathe_frame(student_girl0)
    student_walk_a = crop_and_clean(raw["chars"], (450, 262, 566, 504), (44, 96))
    student_walk_b = crop_and_clean(raw["chars"], (780, 264, 898, 504), (44, 96))
    ped_walk_0 = crop_and_clean(raw["chars"], (1122, 260, 1238, 504), (44, 96))
    ped_walk_1 = make_bob_frame(ped_walk_0, dy=-1, dx=0)
    rider_scooter0 = crop_and_clean(raw["chars"], (50, 518, 284, 752), (96, 96))
    rider_scooter1 = make_bob_frame(rider_scooter0, dy=-1, dx=0)
    rider_delivery0 = crop_and_clean(raw["chars"], (390, 516, 620, 752), (96, 98))
    rider_delivery1 = make_bob_frame(rider_delivery0, dy=-1, dx=0)

    _, res = pack_row(
        [
            ("hd_barista_pour", [barista_pour0, barista_pour1], 23, 92, 680, None),
            ("hd_barista_wipe", [barista_wipe0, barista_wipe1], 20, 92, 900, None),
            ("hd_customer_student_sit", [cust_student0, cust_student1], 25, 82, 1200, None),
            ("hd_customer_hoodie_sit", [cust_hoodie0, cust_hoodie1], 27, 82, 1100, None),
            ("hd_student_girl_idle", [student_girl0, student_girl1], 17, 94, 1300, None),
            ("hd_student_boy_walk", [student_walk_a, student_walk_b], 22, 94, 240, None),
            ("hd_pedestrian_walk", [ped_walk_0, ped_walk_1], 22, 94, 280, None),
            ("hd_rider_scooter", [rider_scooter0, rider_scooter1], 48, 93, 180, None),
            ("hd_rider_delivery", [rider_delivery0, rider_delivery1], 48, 95, 180, None),
        ],
        "hdCharacters",
        "hd-characters-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdCharacters"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 5. Seamless Ground Tiles & Foreground Tropical Foliage
    fg_flowers = strip_tiny_specks(crop_and_clean(raw["chars"], (702, 568, 984, 734), (208, 116)), 20)
    fg_leaves = strip_tiny_specks(crop_and_clean(raw["chars"], (1056, 536, 1304, 734), (176, 138)), 20)
    sidewalk = make_sidewalk_tile()
    curb = make_curb_strip()
    drain = make_drain_grate()
    road = make_road_tile()
    leaf_frames = make_falling_leaf_frames()

    _, res = pack_row(
        [
            ("hd_sidewalk_tile", [sidewalk], 0, 0, None, None),
            ("hd_curb_strip", [curb], 0, 0, None, None),
            ("hd_drain_grate", [drain], 22, 9, None, None),
            ("hd_road_tile", [road], 0, 0, None, None),
            ("hd_fg_flowers", [fg_flowers], 104, 116, None, None),
            ("hd_fg_leaves", [fg_leaves], 88, 138, None, None),
            ("hd_fallen_leaf", leaf_frames, 6, 4, 420, None),
        ],
        "hdGroundFg",
        "hd-ground-and-fg-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdGroundFg"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    manifest = {
        "worldWidth": 1440,
        "worldHeight": 810,
        "totalBytes": total_bytes,
        "sheets": all_sheets,
        "sprites": all_sprites,
    }
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print("Packed GitHem Phase 2.1A HD sprite sheets:\n")
    for s in all_sheets.values():
        print(
            f"  [OK] {s['fileName']:<28} {s['width']:>4}x{s['height']:<4}px  "
            f"{s['bytes']:>7,} bytes ({s['bytes']/1024:.1f} KB)"
        )
    print(f"\nTotal HD bundle: {total_bytes:,} bytes ({total_bytes/1024:.1f} KB)")
    print(f"Manifest written to: {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
