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
    """Paints matching weathered plaster over the stray tiny '17' plaque on Sửa Xe's left wall."""
    out = repair_img.copy()
    w, h = out.size
    d = ImageDraw.Draw(out)
    # Left wall area around x=0.05..0.14, y=0.58..0.72
    x0, x1 = int(w * 0.045), int(w * 0.14)
    y0, y1 = int(h * 0.56), int(h * 0.72)
    px = out.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Replace pale rectangular plaque & dark lettering with weathered warm-grey plaster
            if r > 155 and g > 145 and b > 130 or (r < 95 and g < 90 and b < 85 and x > x0 + 3):
                shade = ((x * 7 + y * 13) % 9) - 4
                px[x, y] = (146 + shade, 134 + shade, 126 + shade, 255)
    # Subtle vertical mortar grain
    d.line([(x0 + 4, y0 + 2), (x0 + 4, y1 - 2)], fill=(122, 110, 104, 255))
    return out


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


def make_city_bus(doors_open: bool = False) -> Image.Image:
    """
    Handcrafted 32-bit pixel-art Saigon urban bus (192x86, anchor 96,82, facing LEFT).
    Forest-teal & warm cream livery (zero #00FF00 neon) matching #2d2232 outlines.
    """
    w, h = 192, 86
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Roof AC unit
    d.rectangle([52, 6, 126, 16], fill=(216, 212, 202, 255), outline=OUTLINE)
    d.rectangle([58, 9, 120, 12], fill=(168, 166, 162, 255))
    for vx in range(62, 118, 8):
        d.line([(vx, 9), (vx, 13)], fill=(104, 106, 112, 255))

    # Main bus body shell
    d.rectangle([8, 16, 184, 72], fill=(240, 232, 212, 255), outline=OUTLINE)
    d.line([(10, 18), (182, 18)], fill=(252, 246, 232, 255))
    # Iconic Saigon lower teal-emerald & navy livery stripe
    d.rectangle([9, 48, 183, 71], fill=(38, 116, 118, 255))
    d.rectangle([9, 44, 183, 48], fill=(238, 194, 78, 255))
    d.rectangle([9, 64, 183, 71], fill=(28, 84, 90, 255))
    d.rectangle([8, 70, 184, 74], fill=(64, 62, 72, 255), outline=OUTLINE)

    # Front windshield on left edge
    d.rectangle([10, 22, 28, 43], fill=(96, 146, 168, 255), outline=OUTLINE)
    d.line([(13, 24), (24, 38)], fill=(192, 228, 242, 255), width=2)
    # Amber destination board above windshield
    d.rectangle([12, 18, 44, 22], fill=(42, 36, 46, 255))
    d.line([(16, 20), (36, 20)], fill=(252, 208, 104, 255))

    # Side passenger windows
    for wx in (34, 64, 94, 124, 152):
        if wx == 34 or wx == 124:
            continue  # Space reserved for front/mid folding passenger doors
        d.rectangle([wx, 23, wx + 24, 42], fill=(82, 128, 154, 255), outline=OUTLINE)
        d.line([(wx + 4, 25), (wx + 12, 40)], fill=(176, 214, 232, 255), width=2)
        d.line([(wx + 10, 25), (wx + 15, 34)], fill=(224, 242, 248, 255))

    # Front & middle folding passenger doors
    for dx0 in (32, 122):
        if doors_open:
            d.rectangle([dx0, 23, dx0 + 26, 69], fill=(58, 46, 42, 255), outline=OUTLINE)
            # Warm lit interior steps for boarding visibility
            d.rectangle([dx0 + 2, 25, dx0 + 24, 52], fill=(246, 208, 132, 255))
            d.rectangle([dx0 + 4, 56, dx0 + 22, 60], fill=(144, 138, 132, 255))
            d.rectangle([dx0 + 4, 62, dx0 + 22, 66], fill=(116, 110, 108, 255))
            # Folded door leaves flanking opening
            d.rectangle([dx0 - 2, 24, dx0 + 3, 68], fill=(38, 116, 118, 255), outline=OUTLINE)
            d.rectangle([dx0 + 23, 24, dx0 + 28, 68], fill=(38, 116, 118, 255), outline=OUTLINE)
        else:
            d.rectangle([dx0, 23, dx0 + 26, 69], fill=(46, 126, 128, 255), outline=OUTLINE)
            d.line([(dx0 + 13, 24), (dx0 + 13, 68)], fill=OUTLINE)
            d.rectangle([dx0 + 3, 26, dx0 + 11, 44], fill=(104, 152, 174, 255), outline=OUTLINE)
            d.rectangle([dx0 + 15, 26, dx0 + 23, 44], fill=(104, 152, 174, 255), outline=OUTLINE)

    # Headlight (left) & taillight (right)
    d.rectangle([7, 54, 12, 62], fill=(252, 238, 172, 255), outline=OUTLINE)
    d.rectangle([180, 52, 185, 62], fill=(214, 72, 66, 255), outline=OUTLINE)
    # Front bumper
    d.rectangle([6, 68, 24, 74], fill=(74, 76, 86, 255), outline=OUTLINE)
    # Subtle route number patch on side
    d.rectangle([68, 52, 92, 61], fill=(248, 240, 218, 255), outline=OUTLINE)
    d.line([(72, 56), (88, 56)], fill=(38, 116, 118, 255))

    # Rubber tires & shaded hubcaps
    for tx in (44, 146):
        d.ellipse([tx - 12, 62, tx + 12, 84], fill=(38, 34, 42, 255), outline=OUTLINE)
        d.ellipse([tx - 6, 68, tx + 6, 78], fill=(166, 168, 176, 255), outline=OUTLINE)
        d.ellipse([tx - 2, 71, tx + 2, 75], fill=(82, 84, 94, 255))

    return im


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


def make_rider_cruise_2(base: Image.Image) -> List[Image.Image]:
    w, h = base.size
    wheel_y = h - 18
    f1 = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    f1.alpha_composite(base.crop((0, wheel_y, w, h)), (0, wheel_y))
    f1.alpha_composite(base.crop((0, 1, w, wheel_y + 1)), (0, 0))
    d = ImageDraw.Draw(f1)
    d.point((18, h - 10), fill=(224, 226, 232, 255))
    d.point((w - 18, h - 10), fill=(224, 226, 232, 255))
    return [base.copy(), f1]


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
    size = 96
    im = Image.new("RGBA", (size, size), (212, 178, 164, 255))
    d = ImageDraw.Draw(im)
    tile = 32
    for row in range(3):
        for col in range(3):
            x0, y0 = col * tile, row * tile
            x1, y1 = x0 + tile - 1, y0 + tile - 1
            shade = ((row * 3 + col * 5) % 3) * 4
            base = (210 + shade, 172 + shade // 2, 160 + shade // 2, 255)
            inner = (224 + shade // 2, 188 + shade // 2, 176, 255)
            grout = (144, 114, 110, 255)
            hi = (238, 204, 192, 255)
            d.rectangle([x0, y0, x1, y1], fill=base, outline=grout)
            d.line([(x0 + 1, y0 + 1), (x1 - 2, y0 + 1)], fill=hi)
            d.line([(x0 + 1, y0 + 1), (x0 + 1, y1 - 2)], fill=hi)
            d.rectangle([x0 + 7, y0 + 7, x1 - 7, y1 - 7], outline=(172, 138, 130, 255))
            d.rectangle([x0 + 8, y0 + 8, x1 - 8, y1 - 8], fill=inner)
            for ox, oy in ((x0 + 2, y0 + 2), (x1 - 4, y0 + 2), (x0 + 2, y1 - 4), (x1 - 4, y1 - 4)):
                d.rectangle([ox, oy, ox + 2, oy + 2], fill=(186, 148, 140, 255))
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
    w, h = 160, 128
    im = Image.new("RGBA", (w, h), (104, 102, 114, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w - 1, 6], fill=(84, 82, 94, 255))
    d.rectangle([0, 7, w - 1, 14], fill=(96, 94, 108, 255))
    d.rectangle([0, 34, w - 1, 52], fill=(98, 96, 108, 255))
    d.rectangle([0, 82, w - 1, 100], fill=(98, 96, 108, 255))
    for sx, sy in (
        (14, 22), (48, 30), (96, 18), (132, 42), (24, 96), (72, 110),
        (118, 92), (144, 108), (64, 46), (112, 74), (36, 72), (148, 28),
    ):
        d.rectangle([sx, sy, sx + 2, sy], fill=(120, 118, 130, 255))
        d.point((sx + 1, sy + 1), fill=(86, 84, 96, 255))
    d.line([(20, 18), (32, 22), (42, 20)], fill=(72, 70, 82, 255))
    d.line([(106, 106), (118, 102), (128, 105)], fill=(72, 70, 82, 255))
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
    bldg_hcmute = strip_tiny_specks(crop_and_clean(raw["right_bldg"], (829, 142, 1324, 652), (490, 506)), 18)
    bus_shelter = make_bus_shelter()
    bus_closed = make_city_bus(doors_open=False)
    bus_open = make_city_bus(doors_open=True)
    _, res = pack_row(
        [
            ("hd_bldg_repair", [bldg_repair], 162, 454, None, None),
            ("hd_bldg_hem18", [bldg_hem18], 116, 360, None, None),
            ("hd_prop_noticeboard", [noticeboard], 38, 88, None, {"w": 64, "h": 14, "offsetX": -32, "offsetY": -12}),
            ("hd_bldg_hcmute", [bldg_hcmute], 245, 506, None, None),
            ("hd_bldg_bus_shelter", [bus_shelter], 112, 166, None, {"w": 196, "h": 24, "offsetX": -98, "offsetY": -22}),
            ("hd_city_bus_closed", [bus_closed], 96, 82, None, None),
            ("hd_city_bus_open", [bus_open], 96, 82, None, None),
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
            ("hd_parked_bicycle", [bicycle], 49, 61, None, {"w": 84, "h": 14, "offsetX": -42, "offsetY": -12}),
            ("hd_sleeping_dog", [dog0, dog1], 28, 22, 1100, None),
            ("hd_calico_cat", cat_frames, 21, 38, 220, None),
            ("hd_cat_bench", make_lifestyle_2(cat_bench0, -1, 0.55), 23, 25, 1150, None),
            ("hd_dog_shaded", make_lifestyle_2(dog_shaded0, -1, 0.55), 32, 27, 1250, None),
            ("hd_coffee_steam", make_coffee_steam_frames(), 12, 38, 320, None),
            ("hd_pipe_wisp", make_pipe_wisp_frames(), 8, 22, 460, None),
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

    _, res = pack_row(
        [
            ("hd_owner_pour", make_owner_pour_4(owner_pour_raw), 22, 92, 300, None),
            ("hd_owner_wipe", make_owner_serve_4(owner_serve_raw), 23, 92, 340, None),
            ("hd_owner_serve", make_owner_serve_4(owner_serve_raw), 23, 92, 360, None),
            ("hd_owner_idle", make_owner_idle_4(owner_serve_raw), 23, 92, 520, None),
            ("hd_owner_walk", make_walk_cycle_4(owner_walk_raw, None, 0.60), 21, 92, 180, None),
            ("hd_bus_girl_phone", make_bus_girl_seated_4(bus_phone_raw, 1), 24, 62, 580, None),
            ("hd_bus_girl_read", make_bus_girl_seated_4(bus_read_raw, -1), 22, 62, 620, None),
            ("hd_bus_girl_walk", make_walk_cycle_4(bus_walk_raw, None, 0.64), 19, 92, 180, None),
            ("hd_customer_student_sit", make_customer_drink_4(cust_student0), 25, 82, 480, None),
            ("hd_customer_hoodie_sit", make_customer_chat_4(cust_hoodie0), 27, 82, 520, None),
            ("hd_student_girl_idle", make_idle_girl_4(student_girl0), 17, 94, 620, None),
            ("hd_student_boy_walk", make_walk_cycle_4(student_walk_a, student_walk_b, 0.65), 22, 94, 170, None),
            ("hd_pedestrian_walk", make_walk_cycle_4(ped_walk_0, None, 0.67), 22, 94, 170, None),
            ("hd_rider_scooter", make_rider_cruise_2(rider_scooter0), 48, 93, 160, None),
            ("hd_rider_delivery", make_rider_cruise_2(rider_delivery0), 48, 95, 160, None),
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
