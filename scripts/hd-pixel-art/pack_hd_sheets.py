#!/usr/bin/env python3
"""
Deterministic HD sprite-sheet extractor & packer for GitHem Phase 2.1B.

Reads the 9 concept-matched anime pixel-art plates (4 Phase 2.1A.1 + 5 Phase 2.1B,
flat #00FF00 chroma-key background) from GITHEM_HD_PLATES_DIR (outside the repo),
applies border flood-fill + chroma-hole removal + green-spill suppression, removes
stray specks, synthesizes deterministic resident & wardrobe animations, crafts
matching #2d2232-outlined Saigon bus shelter / city bus / bus-bay pixel art, and
packs 8 modular RGBA 8-bit PNG sheets into:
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

DEFAULT_ARTIFACT_DIR = r"C:\Users\LEWIS\.gemini\antigravity\brain\52245ff1-b8d8-492b-9648-a4c78b691d3a"
ARTIFACT_DIR = Path(os.environ.get("GITHEM_HD_PLATES_DIR", DEFAULT_ARTIFACT_DIR))
REQUIRED_PLATES = {
    "sky": "skyline_and_flanks_1798551223233.jpg",
    "cafe": "cafe_facade_open_1798551224617.jpg",
    "props": "cafe_props_street_1798551223500.jpg",
    "chars": "anime_characters_v3_1798551471481.jpg",
    "left_bldg": "saigon_buildings_plate_01_1798556383833.jpg",
    "right_bldg": "vietnam_street_assets_plate_01_1798556377750.jpg",
    "residents": "vn_cafe_bus_sprites_sheet_1798556379284.jpg",
    "wardrobe": "vietnamese_walking_sprites_sheet_1798556375361.jpg",
    "lifestyle": "vietnamese_street_vignettes_sheet_1798556375975.jpg",
    "bus_stop": "saigon_bus_shelter_and_bus_plate_1798560343417.jpg",
}
RAW_PLATES = {k: ARTIFACT_DIR / fname for k, fname in REQUIRED_PLATES.items()}

OUT_DIR = Path(os.getcwd()) / "public" / "assets" / "hd-v1"
MANIFEST_PATH = Path(os.getcwd()) / "scripts" / "hd-pixel-art" / "hd-manifest.json"
OUTLINE = (45, 34, 50, 255)  # #2d2232 selective dark-plum outline


def is_bright_chroma(r: int, g: int, b: int) -> bool:
    """Strict bright-neon chroma green detector that avoids eating muted/tropical foliage."""
    return g >= 165 and (g - max(r, b)) >= 68 and r <= 145 and b <= 145


def is_soft_chroma_edge(r: int, g: int, b: int) -> bool:
    """Slightly wider detector used only immediately adjacent to confirmed chroma background."""
    return g >= 135 and (g - max(r, b)) >= 45 and r <= 165 and b <= 165


def remove_chroma_background(im: Image.Image, remove_inner_holes: bool = True) -> Image.Image:
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    mask = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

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

    if remove_inner_holes:
        for y in range(h):
            for x in range(w):
                if not mask[y][x]:
                    r, g, b = px[x, y]
                    if is_bright_chroma(r, g, b):
                        mask[y][x] = True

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
    return im.crop((
        max(0, bbox[0] - pad),
        max(0, bbox[1] - pad),
        min(im.width, bbox[2] + pad),
        min(im.height, bbox[3] + pad),
    ))


def crop_and_clean(
    plate: Image.Image,
    box: Tuple[int, int, int, int],
    target_size: Tuple[int, int],
    remove_holes: bool = True,
) -> Image.Image:
    cropped = plate.crop(box)
    cleaned = remove_chroma_background(cropped, remove_inner_holes=remove_holes)
    trimmed = trim_transparent(cleaned, pad=0)
    scaled = trimmed.resize(target_size, Image.Resampling.LANCZOS)
    px = scaled.load()
    for y in range(scaled.height):
        for x in range(scaled.width):
            r, g, b, a = px[x, y]
            px[x, y] = (0, 0, 0, 0) if a < 115 else (r, g, b, 255)
    return scaled


def strip_tiny_specks(im: Image.Image, min_component: int = 16) -> Image.Image:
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


def quantize_sheet(im: Image.Image, max_colors: int = 128) -> Image.Image:
    rgba = im.convert("RGBA")
    alpha = rgba.split()[3]
    quantized = rgba.convert("RGB").quantize(
        colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
    )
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


# ---------------- Deterministic cleanup helpers ----------------

def clean_repair_stray_plaque(repair_img: Image.Image) -> Image.Image:
    """Clones genuine weathered concrete from directly above the stray slanted 'NHÀ TRỌ 17' plaque on Sửa Xe's left side wall."""
    out = repair_img.copy()
    w, h = out.size
    src = repair_img.copy()
    spx = src.load()
    px = out.load()

    # Exact measured slanted quad on 324x454 sprite (scaled proportionally if size ever changes)
    # Note: remove the old plaque border cleanly without feathering dark frame pixels back in
    x0 = int(round(w * 0.030))  # ~10
    x1 = int(round(w * 0.125))  # ~40
    top_l = int(round(h * 0.634))  # ~288
    top_r = int(round(h * 0.652))  # ~296
    bot_l = int(round(h * 0.752))  # ~341
    bot_r = int(round(h * 0.772))  # ~350
    src_shift_y = int(round(h * 0.130))  # ~59px upward onto clean plaster on the same wall

    for x in range(x0, x1 + 1):
        tx = (x - x0) / float(max(1, x1 - x0))
        y_top = int(round(top_l * (1.0 - tx) + top_r * tx))
        y_bot = int(round(bot_l * (1.0 - tx) + bot_r * tx))
        for y in range(y_top, y_bot + 1):
            if not (0 <= x < w and 0 <= y < h):
                continue
            _, _, _, a = spx[x, y]
            if a == 0:
                continue
            sy = max(0, y - src_shift_y)
            sr, sg, sb, sa = spx[x, sy]
            if sa == 0:
                continue
            # Slight vertical weathering shade toward the lower wall
            damp = int(round(((y - y_top) / float(max(1, y_bot - y_top))) * 8))
            nr = max(40, min(225, sr - damp))
            ng = max(40, min(225, sg - damp))
            nb = max(40, min(225, sb - damp))
            px[x, y] = (nr, ng, nb, 255)
    return out


def soften_vertical_foliage_edges(im: Image.Image, edge_w: int = 16) -> Image.Image:
    """Carves organic scalloped leaf silhouettes along hard vertical crop borders of HCMUTE canopy."""
    out = im.copy()
    w, h = out.size
    px = out.load()

    def is_foliage(r: int, g: int, b: int) -> bool:
        return (g > r + 4 and g > b + 4 and g < 210) or (r > 135 and g < 115 and b < 95)

    for y in range(int(h * 0.62)):
        # Deterministic organic wave combining two frequencies (zero random noise)
        wave_l = int(6 + 5 * ((y * 17) % 11) / 10.0) if (y // 6) % 2 == 0 else int(3 + 4 * ((y * 7) % 5) / 4.0)
        wave_r = int(5 + 6 * ((y * 13) % 11) / 10.0) if (y // 5) % 2 == 0 else int(2 + 5 * ((y * 19) % 7) / 6.0)
        # Sculpt left border canopy
        cut_l = min(edge_w, wave_l)
        if y < int(h * 0.56):
            for x in range(cut_l):
                r, g, b, a = px[x, y]
                if a > 0 and is_foliage(r, g, b):
                    px[x, y] = (0, 0, 0, 0)
            if cut_l < w and px[cut_l, y][3] > 0 and is_foliage(*px[cut_l, y][:3]):
                px[cut_l, y] = OUTLINE
        # Sculpt right border canopy (red flamboyant & green branches)
        cut_r = min(edge_w, wave_r)
        for dx in range(cut_r):
            rx = w - 1 - dx
            r, g, b, a = px[rx, y]
            if a > 0 and is_foliage(r, g, b):
                px[rx, y] = (0, 0, 0, 0)
        edge_rx = w - 1 - cut_r
        if edge_rx >= 0 and px[edge_rx, y][3] > 0 and is_foliage(*px[edge_rx, y][:3]):
            px[edge_rx, y] = OUTLINE
    return strip_tiny_specks(out, 18)


def make_mint_scooter(scooter: Image.Image) -> Image.Image:
    """Muted sage-mint/cream palette remap of parked scooter for visual variety."""
    out = scooter.copy()
    w, h = out.size
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Remap warm cream body panels -> cool nostalgic Saigon sage-mint
            if r > 165 and g > 148 and b > 120 and (r - b) > 14:
                lum = int(r * 0.299 + g * 0.587 + b * 0.114)
                px[x, y] = (
                    max(60, min(230, int(lum * 0.78))),
                    max(75, min(236, int(lum * 0.96 + 10))),
                    max(70, min(228, int(lum * 0.88 + 6))),
                    a,
                )
    return out


def make_wire_bird_frames() -> List[Image.Image]:
    """2-frame perched Saigon sparrow silhouette (14x12) for overhead utility wires."""
    def draw_bird(head_dx: int, head_dy: int) -> Image.Image:
        im = Image.new("RGBA", (14, 12), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        # Tiny dark feet clutching wire
        d.line([(5, 9), (5, 11)], fill=OUTLINE)
        d.line([(8, 9), (8, 11)], fill=OUTLINE)
        # Body
        d.ellipse([3, 4, 10, 9], fill=(92, 82, 92, 255), outline=OUTLINE)
        d.line([(5, 7), (8, 7)], fill=(166, 152, 146, 255))
        # Tail
        d.line([(2, 6), (0, 5)], fill=OUTLINE)
        d.line([(3, 7), (1, 6)], fill=(68, 58, 68, 255))
        # Head & beak
        hx, hy = 8 + head_dx, 2 + head_dy
        d.ellipse([hx, hy, hx + 4, hy + 4], fill=(102, 88, 92, 255), outline=OUTLINE)
        d.point((hx + 2, hy + 2), fill=(240, 232, 218, 255))
        d.point((hx + 4, hy + 2), fill=(214, 174, 96, 255))
        return im

    return [draw_bird(0, 0), draw_bird(0, 1)]


def make_fg_railing() -> Image.Image:
    """Weathered Saigon dark-iron roadside pedestrian guardrail (160x54, anchor 0,54)."""
    w, h = 160, 54
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    iron = (62, 66, 78, 255)
    iron_hi = (118, 126, 142, 255)
    iron_sh = (38, 40, 50, 255)

    # Vertical posts every 80px
    for px_x in (0, 78, 156):
        d.rectangle([px_x, 4, px_x + 5, 53], fill=iron, outline=OUTLINE)
        d.line([(px_x + 1, 6), (px_x + 1, 52)], fill=iron_hi)
        d.rectangle([px_x - 1, 2, px_x + 6, 6], fill=iron_hi, outline=OUTLINE)

    # Twin horizontal bars with warm/cool specular edge
    for ry in (10, 28):
        d.rectangle([0, ry, w - 1, ry + 5], fill=iron, outline=OUTLINE)
        d.line([(0, ry + 1), (w - 1, ry + 1)], fill=iron_hi)
        d.line([(0, ry + 4), (w - 1, ry + 4)], fill=iron_sh)

    # Vertical balusters spaced cleanly between posts
    for bx in range(16, 152, 16):
        if abs(bx - 78) < 6:
            continue
        d.rectangle([bx, 15, bx + 2, 28], fill=iron_sh, outline=OUTLINE)
        d.line([(bx + 1, 16), (bx + 1, 27)], fill=iron_hi)
        d.rectangle([bx, 33, bx + 2, 53], fill=iron_sh, outline=OUTLINE)
        d.line([(bx + 1, 34), (bx + 1, 52)], fill=iron_hi)

    # Subtle weathered rust speckles on lower bolts
    for rx, ry in ((24, 30), (96, 12), (134, 31)):
        d.point((rx, ry), fill=(116, 78, 62, 255))
    return im


def make_headlight_cone() -> Image.Image:
    """Opaque RGB-on-black warm pixel-stepped headlight beam (96x44, anchor 96,22 facing LEFT).
    Drawn with globalCompositeOperation = 'screen' so black adds zero light while surviving
    128-color quantization and hard alpha binarization cleanly."""
    w, h = 96, 44
    im = Image.new("RGBA", (w, h), (0, 0, 0, 255))
    px = im.load()
    for x in range(w):
        t = x / float(w - 1)  # 0 = far fade tip (left), 1 = lamp origin (right)
        half_span = 4.0 + (1.0 - t) * 18.0
        cy = h / 2.0
        for y in range(h):
            dy = abs(y - cy)
            if dy > half_span:
                continue
            edge = 1.0 - (dy / half_span) ** 1.5
            strength = max(0.0, min(1.0, (t ** 1.35) * edge))
            if strength < 0.03:
                continue
            # Quantized 32-bit warm amber step feel (8 steps)
            step = int(strength * 8.0 + 0.5) / 8.0
            r = int(round(255 * step))
            g = int(round(218 * step))
            b = int(round(138 * step))
            px[x, y] = (r, g, b, 255)
    return im


def remap_blue_cardigan_to_cream(im: Image.Image) -> Image.Image:
    """Remaps Bus-Stop Girl walking pose dusty-blue cardigan -> warm cream cardigan matching seated poses."""
    out = im.copy()
    w, h = out.size
    px = out.load()
    for y in range(int(h * 0.28), int(h * 0.62)):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Target cool slate/dusty-blue upper garment pixels only (skip dark navy skirt & white tee)
            if b > r + 14 and b >= 95 and g >= 80 and r < 185 and y < int(h * 0.57):
                lum = int(r * 0.299 + g * 0.587 + b * 0.114)
                nr = min(244, int(lum * 1.18 + 42))
                ng = min(230, int(lum * 1.06 + 34))
                nb = min(206, int(lum * 0.90 + 26))
                px[x, y] = (nr, ng, nb, a)
    # Lighten grey sneakers softly to clean off-white matching seated poses
    for y in range(int(h * 0.88), h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if 105 <= r <= 185 and abs(r - g) < 18 and abs(g - b) < 20:
                px[x, y] = (min(242, r + 52), min(238, g + 50), min(232, b + 48), a)
    return out


def lighten_owner_sneakers(im: Image.Image) -> Image.Image:
    out = im.copy()
    w, h = out.size
    px = out.load()
    for y in range(int(h * 0.88), h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if 110 <= r <= 180 and abs(r - g) < 16 and abs(g - b) < 18:
                px[x, y] = (min(244, r + 50), min(240, g + 48), min(234, b + 46), a)
    return out


# ---------------- Handcrafted pixel-art architecture & vehicle builders ----------------

def make_quiet_cafe_facade(open_facade: Image.Image) -> Image.Image:
    quiet = open_facade.copy()
    draw = ImageDraw.Draw(quiet)
    w, h = quiet.size
    x0, x1 = int(w * 0.168), int(w * 0.692)
    y0, y1 = int(h * 0.706), int(h * 0.990)
    draw.rectangle([x0 - 2, y0 - 2, x1 + 2, y1], fill=(56, 46, 48, 255))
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
    closed = open_cart.copy()
    w, h = closed.size
    px = closed.load()
    for y in range(int(h * 0.24), int(h * 0.56)):
        for x in range(int(w * 0.14), int(w * 0.88)):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            px[x, y] = (
                min(255, int(r * 0.56 + 34)),
                min(255, int(g * 0.58 + 38)),
                min(255, int(b * 0.66 + 48)),
                a,
            )
    return closed


def make_bus_shelter() -> Image.Image:
    """
    Handcrafted 32-bit pixel-art Saigon bus shelter (224x168, anchor bottom-center 112,166).
    Matches #2d2232 dark-plum selective outlines, curved blue-and-yellow metal canopy,
    clear glazed back panel, waiting bench, yellow route board, XE BUÝT pole sign & bin.
    """
    w, h = 224, 168
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Tall XE BUÝT pole sign on the right (x=194..216)
    d.rectangle([201, 20, 207, 162], fill=(62, 92, 138, 255), outline=OUTLINE)
    d.line([(203, 22), (203, 160)], fill=(104, 144, 192, 255))
    # Sign circle/head
    d.rectangle([189, 8, 219, 40], fill=(38, 86, 152, 255), outline=OUTLINE)
    d.rectangle([191, 10, 217, 38], outline=(238, 202, 86, 255))
    # Mini bus icon inside sign
    d.rectangle([196, 15, 212, 29], fill=(246, 238, 220, 255), outline=OUTLINE)
    d.rectangle([198, 17, 210, 23], fill=(92, 158, 198, 255))
    d.rectangle([198, 26, 200, 28], fill=OUTLINE)
    d.rectangle([208, 26, 210, 28], fill=OUTLINE)
    # Yellow lower band
    d.rectangle([192, 31, 216, 37], fill=(238, 196, 78, 255))
    d.line([(195, 34), (213, 34)], fill=OUTLINE)

    # Glazed back panel behind shelter posts
    d.rectangle([18, 62, 166, 146], fill=(176, 206, 218, 185), outline=OUTLINE)
    d.rectangle([20, 64, 164, 144], outline=(112, 142, 160, 255))
    # Diagonal cool glass reflection bands
    for offset in (0, 26, 62, 108):
        d.line([(28 + offset, 66), (18 + offset, 118)], fill=(224, 240, 246, 165), width=2)
    # Divider mullions
    for mx in (68, 118):
        d.rectangle([mx, 62, mx + 3, 146], fill=(74, 92, 116, 255), outline=OUTLINE)

    # Yellow route-information board mounted inside right bay
    d.rectangle([126, 74, 159, 118], fill=(240, 204, 102, 255), outline=OUTLINE)
    d.rectangle([128, 76, 157, 83], fill=(38, 86, 152, 255))
    d.line([(131, 79), (153, 79)], fill=(248, 240, 216, 255))
    d.rectangle([130, 86, 155, 114], fill=(248, 242, 224, 255), outline=(146, 126, 86, 255))
    # Tiny colored bus route lines
    d.line([(133, 91), (151, 91)], fill=(198, 72, 66, 255))
    d.line([(133, 96), (149, 96)], fill=(48, 118, 174, 255))
    d.line([(133, 101), (152, 101)], fill=(72, 142, 92, 255))
    d.line([(133, 106), (147, 106)], fill=(214, 146, 56, 255))
    d.point((135, 111), fill=OUTLINE)
    d.point((141, 111), fill=OUTLINE)
    d.point((147, 111), fill=OUTLINE)

    # Left-side & right-side sturdy painted steel shelter posts + base flanges
    for px_x in (14, 166):
        d.rectangle([px_x, 58, px_x + 7, 160], fill=(70, 96, 134, 255), outline=OUTLINE)
        d.line([(px_x + 2, 60), (px_x + 2, 158)], fill=(116, 150, 192, 255))
        d.rectangle([px_x - 3, 158, px_x + 10, 164], fill=(96, 98, 108, 255), outline=OUTLINE)

    # Weathered Saigon waiting bench (wooden slats on steel frame)
    d.rectangle([28, 130, 152, 138], fill=(166, 118, 78, 255), outline=OUTLINE)
    d.line([(30, 132), (150, 132)], fill=(198, 150, 102, 255))
    d.line([(30, 135), (150, 135)], fill=(128, 86, 56, 255))
    d.rectangle([28, 138, 152, 143], fill=(134, 90, 58, 255), outline=OUTLINE)
    for lx in (38, 90, 142):
        d.rectangle([lx, 143, lx + 4, 160], fill=(64, 72, 86, 255), outline=OUTLINE)
        d.rectangle([lx - 1, 158, lx + 5, 161], fill=OUTLINE)
    # Backrest bar
    d.rectangle([28, 118, 152, 124], fill=(154, 106, 68, 255), outline=OUTLINE)
    d.line([(30, 120), (150, 120)], fill=(186, 138, 92, 255))

    # Small weathered green/slate street trash bin beside right shelter post
    d.rectangle([176, 130, 196, 160], fill=(68, 118, 104, 255), outline=OUTLINE)
    d.rectangle([174, 126, 198, 132], fill=(82, 136, 120, 255), outline=OUTLINE)
    d.rectangle([179, 137, 193, 143], fill=(50, 86, 76, 255))
    d.line([(178, 134), (178, 158)], fill=(96, 154, 136, 255))
    d.rectangle([178, 160, 194, 163], fill=OUTLINE)

    # Overhead warm light fixture tucked under roof
    d.rectangle([76, 58, 112, 65], fill=(84, 88, 98, 255), outline=OUTLINE)
    d.rectangle([80, 61, 108, 64], fill=(252, 232, 166, 255))

    # Curved blue-and-yellow Saigon metal canopy roof (layered bevels + rust specks)
    d.polygon([(6, 60), (18, 36), (168, 36), (182, 60)], fill=(38, 86, 152, 255), outline=OUTLINE)
    d.polygon([(12, 54), (20, 38), (166, 38), (176, 54)], fill=(58, 116, 186, 255))
    d.line([(20, 40), (164, 40)], fill=(116, 168, 224, 255), width=2)
    # Yellow Saigon fascia trim band
    d.rectangle([4, 52, 184, 60], fill=(238, 194, 78, 255), outline=OUTLINE)
    d.line([(6, 54), (182, 54)], fill=(252, 226, 132, 255))
    d.line([(6, 58), (182, 58)], fill=(186, 142, 46, 255))
    # Corrugated vertical seam ticks
    for rx in range(24, 168, 18):
        d.line([(rx, 39), (rx - 3, 51)], fill=(42, 74, 128, 255))
    # Tiny weathered rust ticks
    for rx, ry in ((34, 48), (112, 46), (154, 50), (74, 57)):
        d.point((rx, ry), fill=(128, 88, 68, 255))
        d.point((rx + 1, ry), fill=(108, 74, 58, 255))

    # Subtle bottom contact lip on shelter label plate
    d.rectangle([62, 42, 126, 51], fill=(248, 240, 218, 255), outline=OUTLINE)
    for tx in range(68, 120, 6):
        d.rectangle([tx, 45, tx + 3, 48], fill=(38, 86, 152, 255))

    return im


def make_city_bus_open_from_closed(closed: Image.Image) -> Image.Image:
    """Opens front & middle passenger doors on the AI city bus sprite while preserving exact hull & wheels."""
    out = closed.copy()
    d = ImageDraw.Draw(out)
    # Exact measured front (x=18..37) and middle (x=108..127) door openings on 204x86 sprite
    for dx0, dx1 in ((18, 37), (108, 127)):
        y0, y1 = 23, 71
        # Dark recessed doorway interior
        d.rectangle([dx0, y0, dx1, y1], fill=(56, 46, 44, 255), outline=OUTLINE)
        # Warm lit cabin interior upper zone
        d.rectangle([dx0 + 2, y0 + 2, dx1 - 2, y0 + 26], fill=(244, 206, 134, 255))
        d.line([(dx0 + 2, y0 + 18), (dx1 - 2, y0 + 18)], fill=(214, 168, 102, 255))
        # Recessed bus entry handrail & boarding steps
        d.line([(dx0 + 6, y0 + 6), (dx0 + 6, y1 - 8)], fill=(196, 198, 204, 255))
        d.rectangle([dx0 + 2, y1 - 15, dx1 - 2, y1 - 11], fill=(142, 138, 134, 255))
        d.rectangle([dx0 + 2, y1 - 9, dx1 - 2, y1 - 5], fill=(108, 104, 106, 255))
        d.rectangle([dx0 + 2, y1 - 3, dx1 - 2, y1 - 1], fill=(76, 72, 78, 255))
        # Folded door leaves flanking the open portal
        d.rectangle([dx0 - 1, y0 + 1, dx0 + 2, y1 - 1], fill=(46, 118, 106, 255), outline=OUTLINE)
        d.rectangle([dx1 - 2, y0 + 1, dx1 + 1, y1 - 1], fill=(46, 118, 106, 255), outline=OUTLINE)
    return out


def make_bus_bay_marking() -> Image.Image:
    """Weathered yellow Saigon curbside bus-stop bay road marking (280x62)."""
    w, h = 280, 62
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    yel = (232, 194, 88, 210)
    # Outer yellow bay box along upper curb side
    d.rectangle([8, 4, 272, 8], fill=yel)
    d.rectangle([8, 52, 272, 56], fill=yel)
    d.rectangle([8, 4, 14, 56], fill=yel)
    d.rectangle([266, 4, 272, 56], fill=yel)
    # Subtle diagonal zigzag stripes
    for x in range(28, 252, 36):
        d.line([(x, 8), (x + 18, 52)], fill=(232, 194, 88, 165), width=3)
    return im


# ---------------- Articulated pixel animation helpers ----------------

def make_bob_frame(im: Image.Image, dy: int = -1, dx: int = 0) -> Image.Image:
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (dx, dy))
    return out


def make_breathe_frame(im: Image.Image) -> Image.Image:
    w, h = im.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    split = h // 2
    out.paste(im.crop((0, split, w, h)), (0, split))
    out.paste(im.crop((0, 0, w, split)), (0, max(0, split - split - 1)))
    return out


def _apply_blink(
    im: Image.Image,
    eye_rects: List[Tuple[int, int, int, int]],
    skin_sample_xy: Tuple[int, int],
    lid_y: int,
) -> Image.Image:
    out = im.copy()
    px = out.load()
    sx, sy = skin_sample_xy
    if 0 <= sx < im.width and 0 <= sy < im.height:
        sr, sg, sb, sa = im.getpixel((sx, sy))
        skin = (sr, sg, sb, 255) if sa > 0 else (234, 198, 172, 255)
    else:
        skin = (234, 198, 172, 255)
    lash = (78, 52, 46, 255)
    for x0, y0, x1, y1 in eye_rects:
        for y in range(max(0, y0), min(im.height, y1 + 1)):
            for x in range(max(0, x0), min(im.width, x1 + 1)):
                if px[x, y][3] == 0:
                    continue
                px[x, y] = lash if y == lid_y else skin
    return out


def _paste_region(dst: Image.Image, src: Image.Image, box: Tuple[int, int, int, int], dx: int, dy: int) -> None:
    x0, y0, x1, y1 = box
    s_px = src.load()
    d_px = dst.load()
    w, h = dst.size
    for y in range(max(0, y0), min(src.height, y1)):
        for x in range(max(0, x0), min(src.width, x1)):
            p = s_px[x, y]
            if p[3] == 0:
                continue
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h:
                d_px[nx, ny] = p


def _clear_region(im: Image.Image, box: Tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = box
    px = im.load()
    for y in range(max(0, y0), min(im.height, y1)):
        for x in range(max(0, x0), min(im.width, x1)):
            px[x, y] = (0, 0, 0, 0)


def _find_leg_split_x(im: Image.Image, hip_y: int) -> int:
    w, h = im.size
    px = im.load()
    best_x = w // 2
    best_count = 10**9
    for x in range(int(w * 0.28), int(w * 0.72)):
        cnt = sum(1 for y in range(int(h * 0.74), h - 6) if px[x, y][3] > 0)
        if cnt < best_count:
            best_count = cnt
            best_x = x
    return best_x


def _compose_walk_passing(base: Image.Image, hip_y: int, shift_x: int = 2, upper_dy: int = -1) -> Image.Image:
    w, h = base.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    split_x = _find_leg_split_x(base, hip_y)
    left_leg = base.crop((0, hip_y + 1, split_x, h))
    right_leg = base.crop((split_x, hip_y + 1, w, h))
    out.alpha_composite(left_leg, (min(w - 1, shift_x), hip_y + 1))
    out.alpha_composite(right_leg, (max(0, split_x - shift_x), hip_y + 1))
    pelvis = base.crop((0, hip_y - 2, w, hip_y + 4))
    out.alpha_composite(pelvis, (0, hip_y - 2))
    if upper_dy < 0:
        out.alpha_composite(base.crop((0, -upper_dy, w, hip_y + 2 - upper_dy)), (0, 0))
    else:
        out.alpha_composite(base.crop((0, 0, w, hip_y + 2)), (0, upper_dy))
    return out


def _compose_walk_opposite(base_a: Image.Image, base_b: Optional[Image.Image], hip_y: int) -> Image.Image:
    w, h = base_a.size
    src_upper = base_b if base_b is not None else base_a
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    legs = base_a.crop((0, hip_y + 1, w, h)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    hip_mask = [x for x in range(w) if any(src_upper.getpixel((x, y))[3] > 0 for y in range(max(0, hip_y - 6), hip_y))]
    leg_mask = [x for x in range(w) if any(legs.getpixel((x, y))[3] > 0 for y in range(0, min(6, legs.height)))]
    dx = 0
    if hip_mask and leg_mask:
        dx = max(-4, min(4, int(round((min(hip_mask) + max(hip_mask)) / 2 - (min(leg_mask) + max(leg_mask)) / 2))))
    out.alpha_composite(legs, (dx, hip_y + 1))
    out.alpha_composite(src_upper.crop((0, hip_y - 2, w, hip_y + 5)), (0, hip_y - 2))
    out.alpha_composite(src_upper.crop((0, 0, w, hip_y + 2)), (0, 0))
    return out


def make_walk_cycle_4(base_a: Image.Image, base_b: Optional[Image.Image] = None, hip_y_ratio: float = 0.65) -> List[Image.Image]:
    hip_y = int(base_a.height * hip_y_ratio)
    f0 = base_a.copy()
    f1 = _compose_walk_passing(base_a, hip_y, shift_x=2, upper_dy=-1)
    f2 = _compose_walk_opposite(base_a, base_b, hip_y)
    f3 = _compose_walk_passing(f2, hip_y, shift_x=2, upper_dy=-1)
    return [f0, f1, f2, f3]


def _make_shift_upper(base: Image.Image, dy: int = -1, split_ratio: float = 0.56) -> Image.Image:
    w, h = base.size
    split = int(h * split_ratio)
    out = base.copy()
    if dy < 0:
        out.alpha_composite(base.crop((0, -dy, w, split - dy)), (0, 0))
    else:
        out.alpha_composite(base.crop((0, 0, w, split)), (0, dy))
    return out


def _make_head_tilt(base: Image.Image, dx: int) -> Image.Image:
    w, h = base.size
    head_h = int(h * 0.28)
    out = base.copy()
    _clear_region(out, (0, 0, w, head_h - 1))
    _paste_region(out, base, (0, 0, w, head_h), dx, 0)
    out.alpha_composite(base.crop((0, head_h - 2, w, h)), (0, head_h - 2))
    return out


def make_owner_pour_4(base: Image.Image) -> List[Image.Image]:
    """Female café owner pouring Vietnamese coffee (kettle tilt + coffee stream + steam)."""
    w, h = base.size
    f1 = _make_shift_upper(base, dy=-1, split_ratio=0.45)
    d1 = ImageDraw.Draw(f1)
    for sy in range(int(h * 0.34), int(h * 0.45)):
        d1.point((int(w * 0.62), sy), fill=(96, 48, 28, 255))
        d1.point((int(w * 0.62) + 1, sy), fill=(172, 114, 72, 255) if sy % 2 == 0 else (78, 36, 22, 255))

    f2 = _make_shift_upper(base, dy=-1, split_ratio=0.52)
    d2 = ImageDraw.Draw(f2)
    for sy in range(int(h * 0.35), int(h * 0.46)):
        d2.point((int(w * 0.62), sy), fill=(92, 46, 26, 255))
        d2.point((int(w * 0.62) + 1, sy), fill=(166, 108, 66, 255))
    for ox, oy in ((0, -2), (2, -5), (-1, -8)):
        d2.point((int(w * 0.64) + ox, int(h * 0.34) + oy), fill=(252, 246, 232, 200))

    f3 = _make_head_tilt(base, 1)
    d3 = ImageDraw.Draw(f3)
    d3.point((int(w * 0.64), int(h * 0.31)), fill=(252, 246, 232, 180))
    return [base.copy(), f1, f2, f3]


def make_owner_serve_4(base: Image.Image) -> List[Image.Image]:
    """Female café owner holding iced coffee tray with gentle sway & arm lift."""
    w, h = base.size
    tray_box = (0, int(h * 0.32), int(w * 0.62), int(h * 0.56))
    f1 = base.copy()
    _clear_region(f1, (0, int(h * 0.32), int(w * 0.35), int(h * 0.56)))
    _paste_region(f1, base, tray_box, 0, -2)
    f2 = _make_head_tilt(_make_shift_upper(base, -1, 0.48), 1)
    f3 = base.copy()
    _paste_region(f3, base, tray_box, 1, -1)
    return [base.copy(), f1, f2, f3]


def make_owner_resting_base(owner_serve_raw: Image.Image, owner_walk_raw: Image.Image) -> Image.Image:
    """Combines owner_walk_raw's relaxed tray-free upper body with owner_serve_raw's standing-still legs & shorts."""
    h = owner_serve_raw.height
    out = Image.new("RGBA", (48, h), (0, 0, 0, 0))
    # Pure standing lower body (shorts & straight legs) from serve, cropped clear of tray (x=18..44)
    lower = owner_serve_raw.crop((18, 46, 44, h))
    out.alpha_composite(lower, (11, 46))
    # Relaxed upper body (head, hair, striped shirt, hanging arms) from walk shifted +3 for exact waist alignment
    upper = owner_walk_raw.crop((0, 0, owner_walk_raw.width, 58)).copy()
    u_px = upper.load()
    for y in range(46, 58):
        for x in range(10, 31):
            u_px[x, y] = (0, 0, 0, 0)
        for x in range(31, upper.width):
            r, g, b, a = u_px[x, y]
            if a > 0 and y >= 50 and r < 185 and g < 170 and b < 140 and (r - b) < 42:
                u_px[x, y] = (0, 0, 0, 0)
    out.alpha_composite(upper, (3, 0))
    return out


def make_owner_idle_4(base: Image.Image) -> List[Image.Image]:
    """Female café owner standing idle: breath, subtle head glance, relaxed sway."""
    f1 = _make_shift_upper(base, dy=-1, split_ratio=0.52)
    f2 = _make_head_tilt(base, 1)
    f3 = _make_head_tilt(base, -1)
    return [base.copy(), f1, f2, f3]


def make_bus_girl_seated_4(base: Image.Image, shift_x: int = 1) -> List[Image.Image]:
    """Bus-stop girl seated checking phone or reading book (subtle breath, glance, page/hand nudge)."""
    w, h = base.size
    f1 = _make_shift_upper(base, dy=-1, split_ratio=0.52)
    f2 = _make_head_tilt(base, shift_x)
    # Subtle hand/book/phone nudge in mid-right torso (keep skirt lap intact with zero slit)
    f3 = base.copy()
    hand_box = (int(w * 0.44), int(h * 0.34), w, int(h * 0.55))
    _paste_region(f3, base, hand_box, 0, -2)
    f3.alpha_composite(base.crop((0, int(h * 0.54), w, h)), (0, int(h * 0.54)))
    return [base.copy(), f1, f2, f3]


def make_customer_drink_4(base: Image.Image) -> List[Image.Image]:
    glass_box = (31, 24, 48, 46)
    stool_y = 56
    shirt_fill = (242, 236, 224, 255)

    def make_frame(lift_dy: int, blink: bool) -> Image.Image:
        out = base.copy()
        if lift_dy != 0:
            d_bg = ImageDraw.Draw(out)
            for y in range(44 + lift_dy, 46):
                for x in range(32, 46):
                    if base.getpixel((x, y))[3] > 0:
                        d_bg.point((x, y), fill=(0, 0, 0, 0))
            for y in range(38 + lift_dy, 44):
                if base.getpixel((31, y))[3] > 0:
                    d_bg.point((31, y), fill=shirt_fill)
            _paste_region(out, base, glass_box, -1 if lift_dy <= -4 else 0, lift_dy)
        if blink:
            out = _apply_blink(out, [(25, 14, 26, 15), (30, 14, 31, 15)], (27, 16), lid_y=15)
        out.paste(base.crop((0, stool_y, base.width, base.height)), (0, stool_y))
        return out

    return [base.copy(), make_frame(-2, False), make_frame(-4, True), make_frame(-1, False)]


def make_customer_chat_4(base: Image.Image) -> List[Image.Image]:
    hand_box = (0, 26, 17, 42)
    stool_y = 56

    def make_frame(hand_dy: int, blink: bool) -> Image.Image:
        out = base.copy()
        if hand_dy != 0:
            _clear_region(out, (0, 26, 14, 41))
            _paste_region(out, base, hand_box, 0, hand_dy)
        if blink:
            out = _apply_blink(out, [(20, 14, 22, 15), (26, 14, 28, 15)], (23, 17), lid_y=15)
        out.paste(base.crop((0, stool_y, base.width, base.height)), (0, stool_y))
        return out

    return [base.copy(), make_frame(-2, False), make_frame(-1, True), make_frame(1, False)]


def make_idle_girl_4(base: Image.Image) -> List[Image.Image]:
    w, h = base.size

    def sway_hair(im: Image.Image, dx: int) -> Image.Image:
        out = im.copy()
        _clear_region(out, (0, 24, 14, 38))
        _paste_region(out, im, (0, 22, 16, 40), dx, 0)
        out.alpha_composite(im.crop((14, 0, w, h)), (14, 0))
        return out

    return [
        base.copy(),
        make_breathe_frame(sway_hair(base, 1)),
        _apply_blink(base, [(18, 11, 20, 13), (24, 11, 26, 13)], (21, 15), lid_y=13),
        sway_hair(base, -1),
    ]


def make_cat_walk_4(base: Image.Image) -> List[Image.Image]:
    w, h = base.size
    paw_y = 28

    def frame(front_dx: int, back_dx: int, tail_dx: int) -> Image.Image:
        out = base.copy()
        _clear_region(out, (28, 0, w, 18))
        _paste_region(out, base, (28, 0, w, 18), tail_dx, 0)
        _clear_region(out, (0, paw_y, w, h))
        _paste_region(out, base, (0, paw_y, w // 2, h), front_dx, 0)
        _paste_region(out, base, (w // 2, paw_y, w, h), back_dx, 0)
        return out

    return [base.copy(), frame(1, -1, 1), frame(0, 0, 2), frame(-1, 1, -1)]


def make_rider_wheel_spin_4(
    base: Image.Image,
    wheels: List[Tuple[int, int, int, int]],
    clockwise: bool = True,
) -> List[Image.Image]:
    """
    Generates 4 articulated wheel-rotation frames while keeping 100% of the rider,
    chassis, mirrors, lamps, and silhouette completely stationary (zero bobbing/shifting).

    Each wheel tuple is (cx, cy, r_in, r_out):
    - Pixels inside r_in (metallic hub/spokes) rotate angularly in 90-degree increments.
    - Pixels in (r_in, r_out] (rubber tread highlights) shift subtler dark/mid bands.
    - Strictly masks updates to existing opaque wheel pixels inside r_out so chassis paint
      and transparency are never overwritten.
    """
    import math

    w, h = base.size
    frames: List[Image.Image] = [base.copy()]
    base_px = base.load()
    direction = 1 if clockwise else -1

    for f_idx in range(1, 4):
        out = base.copy()
        out_px = out.load()
        angle_offset = direction * f_idx * (math.pi / 4.0)

        for cx, cy, r_in, r_out in wheels:
            y0 = max(0, cy - r_out)
            y1 = min(h, cy + r_out + 1)
            x0 = max(0, cx - r_out)
            x1 = min(w, cx + r_out + 1)

            for y in range(y0, y1):
                dy = y - cy
                for x in range(x0, x1):
                    r, g, b, a = base_px[x, y]
                    if a < 200:
                        continue
                    dx = x - cx
                    dist = math.hypot(dx, dy)
                    if dist > r_out or dist < 1.5:
                        continue
                    # Preserve light body panels that occasionally overlap the upper fender arc
                    luma = (r * 3 + g * 4 + b) // 8
                    if luma > 188:
                        continue

                    theta = math.atan2(dy, dx) + angle_offset
                    if dist <= r_in:
                        # Metallic rim spoke shimmer (4 balanced spokes)
                        spoke = abs(math.sin(theta * 2.0))
                        delta = 26 if spoke > 0.78 else (-14 if spoke < 0.25 else 0)
                    else:
                        # Subtle tire tread tick rotation
                        tread = math.sin(theta * 4.0)
                        delta = 10 if tread > 0.65 else (-8 if tread < -0.65 else 0)

                    if delta != 0:
                        out_px[x, y] = (
                            max(18, min(232, r + delta)),
                            max(18, min(232, g + delta)),
                            max(18, min(232, b + delta)),
                            a,
                        )
        frames.append(out)
    return frames


def make_lifestyle_2(base: Image.Image, dy_upper: int = -1, split_ratio: float = 0.45) -> List[Image.Image]:
    return [base.copy(), _make_shift_upper(base, dy=dy_upper, split_ratio=split_ratio)]


def make_coffee_steam_frames() -> List[Image.Image]:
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


def make_pipe_wisp_frames() -> List[Image.Image]:
    """Subtle, restrained tiny pixel wisps (16x24) for traditional bamboo water pipe."""
    frames: List[Image.Image] = []
    for pts in (
        [(8, 18, 2), (9, 13, 1)],
        [(7, 15, 2), (10, 10, 1)],
        [(9, 12, 1), (8, 7, 1)],
    ):
        im = Image.new("RGBA", (16, 24), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for idx, (cx, cy, r) in enumerate(pts):
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(236, 234, 242, max(45, 120 - idx * 35)))
        frames.append(im)
    return frames


def make_falling_leaf_frames() -> List[Image.Image]:
    f0 = Image.new("RGBA", (12, 8), (0, 0, 0, 0))
    d0 = ImageDraw.Draw(f0)
    d0.polygon([(2, 4), (6, 1), (10, 4), (6, 7)], fill=(226, 76, 146, 255))
    d0.point((5, 3), fill=(252, 168, 204, 255))
    f1 = Image.new("RGBA", (12, 8), (0, 0, 0, 0))
    d1 = ImageDraw.Draw(f1)
    d1.polygon([(3, 2), (9, 3), (8, 7), (2, 6)], fill=(214, 62, 132, 255))
    d1.point((5, 3), fill=(248, 152, 192, 255))
    return [f0, f1]


def make_sidewalk_tile() -> Image.Image:
    """Seamless 192x96 (6x3 slabs) Saigon pink-ochre terrazzo sidewalk with subtle weathering & hairline cracks."""
    w, h = 192, 96
    im = Image.new("RGBA", (w, h), (212, 178, 164, 255))
    d = ImageDraw.Draw(im)
    tile = 32
    for row in range(3):
        damp = 8 if row == 0 else (2 if row == 1 else 0)
        for col in range(6):
            x0, y0 = col * tile, row * tile
            x1, y1 = x0 + tile - 1, y0 + tile - 1
            shade = ((row * 5 + col * 7) % 4) * 3 - 3
            base = (210 + shade - damp, 172 + shade // 2 - damp, 160 + shade // 2 - damp // 2, 255)
            inner = (224 + shade // 2 - damp, 188 + shade // 2 - damp, 176 - damp // 2, 255)
            grout = (140 - damp, 110 - damp, 106 - damp // 2, 255)
            hi = (238 - damp, 204 - damp, 192 - damp // 2, 255)
            d.rectangle([x0, y0, x1, y1], fill=base, outline=grout)
            d.line([(x0 + 1, y0 + 1), (x1 - 2, y0 + 1)], fill=hi)
            d.line([(x0 + 1, y0 + 1), (x0 + 1, y1 - 2)], fill=hi)
            d.rectangle([x0 + 7, y0 + 7, x1 - 7, y1 - 7], outline=(168 - damp, 134 - damp, 126 - damp // 2, 255))
            d.rectangle([x0 + 8, y0 + 8, x1 - 8, y1 - 8], fill=inner)
            for ox, oy in ((x0 + 2, y0 + 2), (x1 - 4, y0 + 2), (x0 + 2, y1 - 4), (x1 - 4, y1 - 4)):
                d.rectangle([ox, oy, ox + 2, oy + 2], fill=(184 - damp, 146 - damp, 138 - damp // 2, 255))
            # Occasional delicate hairline slab crack (curated, not random noise)
            if (row == 1 and col == 2) or (row == 2 and col == 5):
                d.line([(x0 + 4, y0 + 10), (x0 + 11, y0 + 14), (x0 + 16, y0 + 22)], fill=(138, 108, 106, 255))
            # Subtle mossy corner tint near wall seam
            if row == 0 and col in (0, 3):
                d.rectangle([x0 + 1, y0 + 1, x0 + 6, y0 + 3], fill=(152, 144, 126, 255))
    return im


def make_curb_strip() -> Image.Image:
    im = Image.new("RGBA", (96, 22), (168, 148, 138, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 95, 5], fill=(208, 186, 174, 255))
    d.line([(0, 0), (95, 0)], fill=(230, 210, 198, 255))
    d.rectangle([0, 6, 95, 18], fill=(138, 120, 118, 255))
    d.rectangle([0, 19, 95, 21], fill=(76, 66, 72, 255))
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
    """Seamless 320x128 weathered Saigon asphalt road with soft tire tracks, subtle repair patch & crisp dashes."""
    w, h = 320, 128
    im = Image.new("RGBA", (w, h), (102, 100, 112, 255))
    d = ImageDraw.Draw(im)
    # Soft curb gutter shadow apron
    d.rectangle([0, 0, w - 1, 5], fill=(74, 72, 86, 255))
    d.rectangle([0, 6, w - 1, 13], fill=(88, 86, 100, 255))
    d.rectangle([0, 14, w - 1, 20], fill=(96, 94, 106, 255))
    # Subtle worn tire track bands
    d.rectangle([0, 32, w - 1, 52], fill=(95, 93, 105, 255))
    d.rectangle([0, 80, w - 1, 102], fill=(95, 93, 105, 255))
    # Lower foreground edge darkening for smooth depth transition
    d.rectangle([0, 116, w - 1, 127], fill=(90, 88, 102, 255))
    # Faint asphalt repair patch seam (subtle real-world storytelling, zero loud noise)
    d.rectangle([176, 86, 246, 112], fill=(90, 88, 100, 255), outline=(78, 76, 90, 255))
    # Crisp subtle dashed white lane divider across center (every 160px repeats seamlessly)
    for ox in (0, 160):
        d.rectangle([ox + 18, 61, ox + 78, 66], fill=(216, 212, 210, 255))
        d.rectangle([ox + 18, 66, ox + 78, 67], fill=(162, 158, 164, 255))
        d.rectangle([ox + 118, 61, ox + 159, 66], fill=(216, 212, 210, 255))
        d.rectangle([ox + 118, 66, ox + 159, 67], fill=(162, 158, 164, 255))
    # Sparse subtle aggregate sheen highlights
    for sx, sy in ((42, 28), (118, 44), (206, 26), (284, 92), (76, 104), (154, 88)):
        d.rectangle([sx, sy, sx + 3, sy], fill=(116, 114, 126, 255))
    return im


def save_lossless_indexed_png(rgba_img: Image.Image, out_path: Path) -> None:
    """Encodes bit-exact 8-bit indexed palette PNG (index 0 transparent) when <= 254 opaque colors.
    Falls back to RGBA PNG if palette exceeds 254 unique colors, and verifies 100% pixel parity."""
    rgba = rgba_img.convert("RGBA")
    colors = rgba.getcolors(maxcolors=512)
    if colors and len([c for c in colors if c[1][3] > 0]) <= 254:
        opaque_colors = [c[1] for c in colors if c[1][3] > 0]
        pal = [0, 0, 0]  # Index 0 reserved for transparent
        cmap: Dict[Tuple[int, int, int, int], int] = {}
        for idx, col in enumerate(opaque_colors, start=1):
            pal.extend((col[0], col[1], col[2]))
            cmap[col] = idx
        pal.extend([0] * (768 - len(pal)))

        pal_img = Image.new("P", rgba.size, 0)
        pal_img.putpalette(pal)
        src_data = rgba.get_flattened_data() if hasattr(rgba, "get_flattened_data") else rgba.getdata()
        pal_img.putdata([0 if px[3] == 0 else cmap[px] for px in src_data])
        pal_img.save(out_path, format="PNG", optimize=True, compress_level=9, transparency=0)

        # Bit-exact parity check against source RGBA
        verify = Image.open(out_path).convert("RGBA")
        v_data = verify.get_flattened_data() if hasattr(verify, "get_flattened_data") else verify.getdata()
        s_data = rgba.get_flattened_data() if hasattr(rgba, "get_flattened_data") else rgba.getdata()
        for a, b in zip(s_data, v_data):
            if (a[3] == 0 and b[3] == 0):
                continue
            if a != b:
                raise ValueError(f"Lossless indexed PNG parity check failed for {out_path.name}: {a} != {b}")
        return

    rgba.save(out_path, format="PNG", optimize=True)


def pack_row(
    sprites: List[Tuple[str, List[Image.Image], int, int, Optional[int], Optional[Dict]]],
    sheet_id: str,
    file_name: str,
    max_colors: int = 128,
    pad: int = 4,
    max_row_w: int = 1500,
) -> Tuple[Image.Image, Dict]:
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
    save_lossless_indexed_png(quantized, out_path)
    size_bytes = out_path.stat().st_size

    return quantized, {
        "sheet": {
            "id": sheet_id,
            "url": f"/assets/hd-v1/{file_name}",
            "fileName": file_name,
            "width": quantized.width,
            "height": quantized.height,
            "bytes": size_bytes,
        },
        "sprites": manifest_sprites,
    }


def main() -> None:
    missing = [f"{k}: {p}" for k, p in RAW_PLATES.items() if not p.exists()]
    if missing:
        raise FileNotFoundError(
            "Missing required HD raw source plates. Set GITHEM_HD_PLATES_DIR to the folder containing:\n"
            + "\n".join(f"  - {REQUIRED_PLATES[k]} (expected {RAW_PLATES[k]})" for k in REQUIRED_PLATES)
        )
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    raw = {k: Image.open(p).convert("RGB") for k, p in RAW_PLATES.items()}

    all_sheets: Dict[str, Dict] = {}
    all_sprites: Dict[str, Dict] = {}
    total_bytes = 0

    # 1. Skyline strip (mirrored seamlessly across 2688px world by renderer)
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

    # 2. Cà Phê Hẻm flagship facade & single cropped counter occlusion mask
    cafe_open = crop_and_clean(raw["cafe"], (214, 58, 836, 952), (376, 548), remove_holes=True)
    cafe_quiet = make_quiet_cafe_facade(cafe_open)
    cafe_counter_front = cafe_open.crop((80, 470, 226, 524))
    _, res = pack_row(
        [
            ("hd_cafe_facade_open", [cafe_open], 188, 548, None, None),
            ("hd_cafe_facade_quiet", [cafe_quiet], 188, 548, None, None),
            ("hd_cafe_counter_front", [cafe_counter_front], 73, 54, None, None),
        ],
        "hdCafeArch",
        "hd-cafe-arch-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdCafeArch"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 3. Left Neighborhood Landmarks: Komorebi, Tạp Hóa, Residence No. 17
    bldg_komorebi = strip_tiny_specks(crop_and_clean(raw["left_bldg"], (48, 106, 466, 727), (326, 488)), 18)
    bldg_grocery = strip_tiny_specks(crop_and_clean(raw["left_bldg"], (484, 106, 859, 706), (294, 476)), 18)
    bldg_residence17 = strip_tiny_specks(crop_and_clean(raw["left_bldg"], (892, 51, 1283, 713), (316, 542)), 18)
    _, res = pack_row(
        [
            ("hd_bldg_komorebi", [bldg_komorebi], 163, 488, None, None),
            ("hd_bldg_grocery", [bldg_grocery], 147, 476, None, None),
            ("hd_bldg_residence17", [bldg_residence17], 158, 542, None, None),
        ],
        "hdLeftArch",
        "hd-left-arch-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdLeftArch"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 4. Right Neighborhood Landmarks: Sửa Xe, Hẻm 18, Noticeboard, HCMUTE, Bus Shelter, City Bus
    bldg_repair = clean_repair_stray_plaque(
        strip_tiny_specks(crop_and_clean(raw["right_bldg"], (20, 140, 412, 684), (324, 454)), 18)
    )
    bldg_hem18 = strip_tiny_specks(crop_and_clean(raw["right_bldg"], (421, 290, 667, 662), (232, 360)), 18)
    noticeboard = crop_and_clean(raw["right_bldg"], (665, 482, 817, 658), (76, 90))
    bldg_hcmute = soften_vertical_foliage_edges(
        strip_tiny_specks(crop_and_clean(raw["right_bldg"], (829, 142, 1324, 652), (490, 506)), 18),
        edge_w=16,
    )
    bus_shelter = strip_tiny_specks(crop_and_clean(raw["bus_stop"], (50, 205, 605, 561), (238, 150)), 16)
    bus_closed = strip_tiny_specks(crop_and_clean(raw["bus_stop"], (635, 274, 1299, 561), (204, 86)), 16)
    bus_open = make_city_bus_open_from_closed(bus_closed)
    _, res = pack_row(
        [
            ("hd_bldg_repair", [bldg_repair], 162, 454, None, None),
            ("hd_bldg_hem18", [bldg_hem18], 116, 360, None, None),
            ("hd_prop_noticeboard", [noticeboard], 38, 88, None, {"w": 64, "h": 14, "offsetX": -32, "offsetY": -12}),
            ("hd_bldg_hcmute", [bldg_hcmute], 245, 506, None, None),
            ("hd_bldg_bus_shelter", [bus_shelter], 119, 148, None, {"w": 204, "h": 24, "offsetX": -102, "offsetY": -22}),
            ("hd_city_bus_closed", make_rider_wheel_spin_4(bus_closed, [(55, 72, 7, 12), (148, 72, 7, 12)], clockwise=False), 102, 82, 95, None),
            ("hd_city_bus_open", [bus_open], 102, 82, None, None),
        ],
        "hdRightArch",
        "hd-right-arch-sheet.png",
        max_colors=128,
        max_row_w=1120,
    )
    all_sheets["hdRightArch"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 5. Modular Street Props & Animals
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
    cat_frames = make_cat_walk_4(cat0)
    cat_bench0 = crop_and_clean(raw["lifestyle"], (742, 527, 947, 650), (46, 27))
    dog_shaded0 = crop_and_clean(raw["lifestyle"], (991, 532, 1261, 660), (64, 29))
    _, res = pack_row(
        [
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
            ("hd_parked_scooter_mint", [make_mint_scooter(scooter)], 47, 65, None, {"w": 82, "h": 16, "offsetX": -41, "offsetY": -14}),
            ("hd_parked_bicycle", [bicycle], 49, 61, None, {"w": 84, "h": 14, "offsetX": -42, "offsetY": -12}),
            ("hd_sleeping_dog", [dog0, dog1], 28, 22, 1100, None),
            ("hd_calico_cat", cat_frames, 21, 38, 220, None),
            ("hd_cat_bench", make_lifestyle_2(cat_bench0, -1, 0.55), 23, 25, 1150, None),
            ("hd_dog_shaded", make_lifestyle_2(dog_shaded0, -1, 0.55), 32, 27, 1250, None),
            ("hd_coffee_steam", make_coffee_steam_frames(), 12, 38, 320, None),
            ("hd_pipe_wisp", make_pipe_wisp_frames(), 8, 22, 460, None),
            ("hd_wire_bird", make_wire_bird_frames(), 7, 11, 950, None),
        ],
        "hdProps",
        "hd-props-sheet.png",
        max_colors=128,
        max_row_w=1024,
    )
    all_sheets["hdProps"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 6. Permanent Residents (Female Café Owner + Bus-Stop Girl) + Seated Customers + Base Riders
    owner_pour_raw = crop_and_clean(raw["residents"], (210, 26, 371, 371), (44, 94)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    owner_serve_raw = crop_and_clean(raw["residents"], (572, 26, 739, 371), (46, 94))
    owner_walk_raw = lighten_owner_sneakers(crop_and_clean(raw["residents"], (966, 25, 1123, 370), (42, 94)))
    bus_phone_raw = crop_and_clean(raw["residents"], (215, 420, 389, 736), (48, 88))
    bus_read_raw = crop_and_clean(raw["residents"], (588, 420, 749, 737), (44, 88))
    bus_walk_raw = remap_blue_cardigan_to_cream(crop_and_clean(raw["residents"], (975, 395, 1116, 737), (38, 94)))

    cust_student0 = crop_and_clean(raw["chars"], (774, 42, 904, 252), (50, 84))
    cust_hoodie0 = crop_and_clean(raw["chars"], (1106, 40, 1246, 252), (54, 84))
    student_girl0 = crop_and_clean(raw["chars"], (124, 264, 214, 506), (34, 96))
    student_walk_a = crop_and_clean(raw["chars"], (450, 262, 566, 504), (44, 96))
    student_walk_b = crop_and_clean(raw["chars"], (780, 264, 898, 504), (44, 96))
    ped_walk_0 = crop_and_clean(raw["chars"], (1122, 260, 1238, 504), (44, 96))
    rider_scooter0 = crop_and_clean(raw["chars"], (50, 518, 284, 752), (96, 96))
    rider_delivery0 = crop_and_clean(raw["chars"], (390, 516, 620, 752), (96, 98))

    owner_rest_raw = make_owner_resting_base(owner_serve_raw, owner_walk_raw)
    _, res = pack_row(
        [
            ("hd_owner_pour", make_owner_pour_4(owner_pour_raw), 22, 92, 300, None),
            ("hd_owner_wipe", make_owner_serve_4(owner_serve_raw), 23, 92, 340, None),
            ("hd_owner_serve", make_owner_serve_4(owner_serve_raw), 23, 92, 360, None),
            ("hd_owner_idle", make_owner_idle_4(owner_rest_raw), owner_rest_raw.width // 2, 92, 520, None),
            ("hd_owner_walk", make_walk_cycle_4(owner_walk_raw, None, 0.60), 21, 92, 180, None),
            ("hd_bus_girl_phone", make_bus_girl_seated_4(bus_phone_raw, 1), 24, 62, 580, None),
            ("hd_bus_girl_read", make_bus_girl_seated_4(bus_read_raw, -1), 22, 62, 620, None),
            ("hd_bus_girl_walk", make_walk_cycle_4(bus_walk_raw, None, 0.64), 19, 92, 180, None),
            ("hd_customer_student_sit", make_customer_drink_4(cust_student0), 25, 82, 480, None),
            ("hd_customer_hoodie_sit", make_customer_chat_4(cust_hoodie0), 27, 82, 520, None),
            ("hd_student_girl_idle", make_idle_girl_4(student_girl0), 17, 94, 620, None),
            ("hd_student_boy_walk", make_walk_cycle_4(student_walk_a, student_walk_b, 0.65), 22, 94, 170, None),
            ("hd_pedestrian_walk", make_walk_cycle_4(ped_walk_0, None, 0.67), 22, 94, 170, None),
            ("hd_rider_scooter", make_rider_wheel_spin_4(rider_scooter0, [(18, 83, 6, 10), (84, 82, 6, 10)], clockwise=True), 48, 93, 90, None),
            ("hd_rider_delivery", make_rider_wheel_spin_4(rider_delivery0, [(19, 83, 7, 11), (82, 80, 7, 11)], clockwise=True), 48, 95, 90, None),
        ],
        "hdCharacters",
        "hd-characters-sheet.png",
        max_colors=128,
        max_row_w=1080,
    )
    all_sheets["hdCharacters"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 7. Diverse Student/Local Wardrobes + Lifestyle Vignettes
    w_blue_polo = crop_and_clean(raw["wardrobe"], (95, 23, 244, 366), (40, 94))
    w_windbreaker = crop_and_clean(raw["wardrobe"], (429, 32, 580, 366), (40, 92))
    w_hoodie = crop_and_clean(raw["wardrobe"], (760, 19, 925, 366), (44, 96))
    w_tshirt_skirt = crop_and_clean(raw["wardrobe"], (1107, 36, 1249, 366), (38, 90))
    w_varsity = crop_and_clean(raw["wardrobe"], (95, 413, 244, 744), (40, 92))
    w_white_shirt = crop_and_clean(raw["wardrobe"], (432, 402, 580, 744), (40, 94))
    w_market_adult = crop_and_clean(raw["wardrobe"], (748, 412, 919, 744), (46, 92))
    w_casual_man = crop_and_clean(raw["wardrobe"], (1102, 400, 1255, 744), (40, 94))

    life_chess = crop_and_clean(raw["lifestyle"], (89, 78, 551, 375), (128, 82))
    life_tea = crop_and_clean(raw["lifestyle"], (664, 60, 873, 381), (56, 86))
    life_pipe = crop_and_clean(raw["lifestyle"], (1006, 54, 1208, 381), (54, 88))
    life_mech = crop_and_clean(raw["lifestyle"], (83, 418, 415, 710), (92, 80))
    life_reader = crop_and_clean(raw["lifestyle"], (472, 384, 693, 722), (58, 90))

    _, res = pack_row(
        [
            ("hd_wardrobe_blue_polo", make_walk_cycle_4(w_blue_polo, None, 0.64), 20, 92, 175, None),
            ("hd_wardrobe_windbreaker", make_walk_cycle_4(w_windbreaker, None, 0.64), 20, 90, 175, None),
            ("hd_wardrobe_hoodie", make_walk_cycle_4(w_hoodie, None, 0.64), 22, 94, 180, None),
            ("hd_wardrobe_tshirt_skirt", make_walk_cycle_4(w_tshirt_skirt, None, 0.66), 19, 88, 170, None),
            ("hd_wardrobe_varsity", make_walk_cycle_4(w_varsity, None, 0.65), 20, 90, 175, None),
            ("hd_wardrobe_white_shirt", make_walk_cycle_4(w_white_shirt, None, 0.64), 20, 92, 175, None),
            ("hd_wardrobe_market_adult", make_walk_cycle_4(w_market_adult, None, 0.74), 23, 90, 190, None),
            ("hd_wardrobe_casual_man", make_walk_cycle_4(w_casual_man, None, 0.64), 20, 92, 185, None),
            ("hd_lifestyle_chess_pair", make_lifestyle_2(life_chess, -1, 0.42), 64, 80, 950, {"w": 112, "h": 20, "offsetX": -56, "offsetY": -18}),
            ("hd_lifestyle_tea_newspaper", make_lifestyle_2(life_tea, -1, 0.45), 28, 84, 1100, {"w": 46, "h": 16, "offsetX": -23, "offsetY": -14}),
            ("hd_lifestyle_dieu_cay", make_lifestyle_2(life_pipe, -1, 0.45), 27, 86, 1200, {"w": 44, "h": 16, "offsetX": -22, "offsetY": -14}),
            ("hd_lifestyle_mechanic", make_lifestyle_2(life_mech, -1, 0.50), 46, 78, 720, {"w": 76, "h": 18, "offsetX": -38, "offsetY": -16}),
            ("hd_lifestyle_komorebi_reader", make_lifestyle_2(life_reader, -1, 0.48), 29, 66, 980, None),
        ],
        "hdWardrobe",
        "hd-wardrobe-sheet.png",
        max_colors=128,
        max_row_w=1080,
    )
    all_sheets["hdWardrobe"] = res["sheet"]
    all_sprites.update(res["sprites"])
    total_bytes += res["sheet"]["bytes"]

    # 8. Seamless Ground Tiles, Bus Bay Marking & Foreground Foliage
    fg_flowers = strip_tiny_specks(crop_and_clean(raw["chars"], (702, 568, 984, 734), (208, 116)), 20)
    fg_leaves = strip_tiny_specks(crop_and_clean(raw["chars"], (1056, 536, 1304, 734), (176, 138)), 20)
    _, res = pack_row(
        [
            ("hd_sidewalk_tile", [make_sidewalk_tile()], 0, 0, None, None),
            ("hd_curb_strip", [make_curb_strip()], 0, 0, None, None),
            ("hd_drain_grate", [make_drain_grate()], 22, 9, None, None),
            ("hd_road_tile", [make_road_tile()], 0, 0, None, None),
            ("hd_bus_bay_marking", [make_bus_bay_marking()], 0, 0, None, None),
            ("hd_fg_flowers", [fg_flowers], 104, 116, None, None),
            ("hd_fg_leaves", [fg_leaves], 88, 138, None, None),
            ("hd_fg_railing", [make_fg_railing()], 0, 54, None, None),
            ("hd_headlight_cone", [make_headlight_cone()], 96, 22, None, None),
            ("hd_fallen_leaf", make_falling_leaf_frames(), 6, 4, 420, None),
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
        "worldWidth": 2688,
        "worldHeight": 810,
        "totalBytes": total_bytes,
        "sheets": all_sheets,
        "sprites": all_sprites,
    }
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print("Packed GitHem Phase 2.1B HD sprite sheets:\n")
    for s in all_sheets.values():
        print(
            f"  [OK] {s['fileName']:<28} {s['width']:>4}x{s['height']:<4}px  "
            f"{s['bytes']:>7,} bytes ({s['bytes']/1024:.1f} KB)"
        )
    print(f"\nTotal HD bundle: {total_bytes:,} bytes ({total_bytes/1024:.1f} KB)")
    print(f"Manifest written to: {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
