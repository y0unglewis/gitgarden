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

DEFAULT_ARTIFACT_DIR = r"C:\Users\LEWIS\.gemini\antigravity\brain\52245ff1-b8d8-492b-9648-a4c78b691d3a"
ARTIFACT_DIR = Path(os.environ.get("GITHEM_HD_PLATES_DIR", DEFAULT_ARTIFACT_DIR))
REQUIRED_PLATES = {
    "sky": "skyline_and_flanks_1798551223233.jpg",
    "cafe": "cafe_facade_open_1798551224617.jpg",
    "props": "cafe_props_street_1798551223500.jpg",
    "chars": "anime_characters_v3_1798551471481.jpg",
}
RAW_PLATES = {k: ARTIFACT_DIR / fname for k, fname in REQUIRED_PLATES.items()}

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


def _sample_skin_color(im: Image.Image, x0: int, y0: int, x1: int, y1: int) -> Tuple[int, int, int, int]:
    """Samples the median warm skin tone in a face region for natural blink frames."""
    samples: List[Tuple[int, int, int]] = []
    px = im.load()
    for y in range(max(0, y0), min(im.height, y1)):
        for x in range(max(0, x0), min(im.width, x1)):
            r, g, b, a = px[x, y]
            if a > 0 and r > 180 and g > 125 and b > 90 and (r - b) > 35 and (r - g) < 90:
                samples.append((r, g, b))
    if not samples:
        return (232, 194, 166, 255)
    samples.sort(key=lambda c: c[0] + c[1] + c[2])
    r, g, b = samples[len(samples) // 2]
    return (r, g, b, 255)


def _apply_blink(
    im: Image.Image,
    eye_rects: List[Tuple[int, int, int, int]],
    skin_sample_xy: Tuple[int, int],
    lid_y: int,
) -> Image.Image:
    """Draws closed eyelids strictly inside the paired eye pixel rectangles (never touches hair)."""
    out = im.copy()
    px = out.load()
    sx, sy = skin_sample_xy
    sr, sg, sb, sa = im.getpixel((sx, sy))
    skin = (sr, sg, sb, 255) if sa > 0 else (232, 194, 166, 255)
    lash = (78, 52, 46, 255)
    for x0, y0, x1, y1 in eye_rects:
        for y in range(max(0, y0), min(im.height, y1 + 1)):
            for x in range(max(0, x0), min(im.width, x1 + 1)):
                if px[x, y][3] == 0:
                    continue
                px[x, y] = lash if y == lid_y else skin
    return out


def _paste_region(dst: Image.Image, src: Image.Image, box: Tuple[int, int, int, int], dx: int, dy: int) -> None:
    """Copies non-transparent pixels from src[box] onto dst offset by (dx, dy)."""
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
    """Finds the central vertical gap between left and right legs below hip_y."""
    w, h = im.size
    px = im.load()
    cx_start = int(w * 0.28)
    cx_end = int(w * 0.72)
    best_x = w // 2
    best_count = 10**9
    for x in range(cx_start, cx_end):
        cnt = sum(1 for y in range(int(h * 0.74), h - 6) if px[x, y][3] > 0)
        if cnt < best_count:
            best_count = cnt
            best_x = x
    return best_x


def _compose_walk_passing(base: Image.Image, hip_y: int, shift_x: int = 2, upper_dy: int = -1) -> Image.Image:
    """Builds a passing stride frame: torso lifts 1px with solid overlap while shins pull under hips."""
    w, h = base.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    split_x = _find_leg_split_x(base, hip_y)

    # Pull left and right lower legs gently inward below hip_y (keep base pelvis intact to prevent waist gaps)
    left_leg = base.crop((0, hip_y + 1, split_x, h))
    right_leg = base.crop((split_x, hip_y + 1, w, h))
    out.alpha_composite(left_leg, (min(w - 1, shift_x), hip_y + 1))
    out.alpha_composite(right_leg, (max(0, split_x - shift_x), hip_y + 1))

    # Solid pelvis/thigh band covers seam completely
    pelvis = base.crop((0, hip_y - 2, w, hip_y + 4))
    out.alpha_composite(pelvis, (0, hip_y - 2))

    # Upper torso lifted by 1px with overlap down to hip_y + 2 (zero transparent horizontal line)
    if upper_dy < 0:
        upper = base.crop((0, -upper_dy, w, hip_y + 2 - upper_dy))
        out.alpha_composite(upper, (0, 0))
    else:
        upper = base.crop((0, 0, w, hip_y + 2))
        out.alpha_composite(upper, (0, upper_dy))
    return out


def _compose_walk_opposite(base_a: Image.Image, base_b: Optional[Image.Image], hip_y: int) -> Image.Image:
    """Builds opposite contact stride frame by mirroring lower legs below hip_y with solid pelvis overlap."""
    w, h = base_a.size
    src_upper = base_b if base_b is not None else base_a
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    # Mirror the lower stride around the sprite's horizontal center so leading/trailing legs swap
    legs = base_a.crop((0, hip_y + 1, w, h)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    hip_mask = [x for x in range(w) if any(src_upper.getpixel((x, y))[3] > 0 for y in range(max(0, hip_y - 6), hip_y))]
    leg_mask = [x for x in range(w) if any(legs.getpixel((x, y))[3] > 0 for y in range(0, min(6, legs.height)))]
    dx = 0
    if hip_mask and leg_mask:
        hip_cx = (min(hip_mask) + max(hip_mask)) / 2
        leg_cx = (min(leg_mask) + max(leg_mask)) / 2
        dx = max(-4, min(4, int(round(hip_cx - leg_cx))))
    out.alpha_composite(legs, (dx, hip_y + 1))

    # Keep waist/pelvis solid so zero 1px cut appears
    pelvis = src_upper.crop((0, hip_y - 2, w, hip_y + 5))
    out.alpha_composite(pelvis, (0, hip_y - 2))

    upper = src_upper.crop((0, 0, w, hip_y + 2))
    out.alpha_composite(upper, (0, 0))
    return out


def make_walk_cycle_4(base_a: Image.Image, base_b: Optional[Image.Image] = None, hip_y_ratio: float = 0.65) -> List[Image.Image]:
    """4-frame articulated walk cycle: contact A -> passing A -> opposite contact B -> passing B."""
    hip_y = int(base_a.height * hip_y_ratio)
    f0 = base_a.copy()
    f1 = _compose_walk_passing(base_a, hip_y, shift_x=2, upper_dy=-1)
    f2 = _compose_walk_opposite(base_a, base_b, hip_y)
    f3 = _compose_walk_passing(f2, hip_y, shift_x=2, upper_dy=-1)
    return [f0, f1, f2, f3]


def make_barista_pour_4(base: Image.Image) -> List[Image.Image]:
    """4-frame café owner pouring coffee: steady -> tilt & start stream -> active pour + steam -> lift."""
    w, h = base.size
    kettle_box = (18, 30, 36, 48)
    apron_fill = (116, 78, 56, 255)

    def make_frame(kettle_dx: int, kettle_dy: int, torso_dy: int, stream: bool, steam: bool) -> Image.Image:
        out = base.copy()
        if torso_dy != 0:
            if torso_dy < 0:
                upper = base.crop((0, -torso_dy, w, 30 - torso_dy))
                _clear_region(out, (0, 0, w, 30))
                out.alpha_composite(upper, (0, 0))
            else:
                upper = base.crop((0, 0, w, 30))
                _clear_region(out, (0, 0, w, 30))
                out.alpha_composite(upper, (0, torso_dy))
        if kettle_dx != 0 or kettle_dy != 0:
            # Fill behind moving kettle with warm brown apron base so zero transparent holes appear
            d_bg = ImageDraw.Draw(out)
            d_bg.rectangle([19, 32, 34, 46], fill=apron_fill)
            _paste_region(out, base, kettle_box, kettle_dx, kettle_dy)
        if stream:
            d = ImageDraw.Draw(out)
            sx = 36 + kettle_dx
            sy0 = 40 + kettle_dy
            sy1 = 51
            for sy in range(sy0, sy1):
                d.point((sx, sy), fill=(92, 46, 28, 255))
                d.point((sx + 1, sy), fill=(166, 108, 66, 255) if sy % 2 == 0 else (76, 36, 22, 255))
        if steam:
            d = ImageDraw.Draw(out)
            d.point((39, 41), fill=(252, 245, 232, 220))
            d.point((40, 39), fill=(252, 245, 232, 180))
            d.point((38, 37), fill=(252, 245, 232, 140))
        return out

    return [
        base.copy(),
        make_frame(1, 1, 0, True, False),
        make_frame(2, 2, -1, True, True),
        make_frame(1, 1, 0, False, True),
    ]


def make_barista_wipe_4(base: Image.Image) -> List[Image.Image]:
    """4-frame café owner wiping glass with horizontal cloth sweep across the apron."""
    w, h = base.size
    cloth_box = (8, 33, 24, 52)
    apron_fill = (116, 78, 56, 255)

    def make_frame(cloth_dx: int, torso_dy: int) -> Image.Image:
        out = base.copy()
        if torso_dy != 0:
            if torso_dy < 0:
                upper = base.crop((0, -torso_dy, w, 30 - torso_dy))
                _clear_region(out, (0, 0, w, 30))
                out.alpha_composite(upper, (0, 0))
            else:
                upper = base.crop((0, 0, w, 30))
                _clear_region(out, (0, 0, w, 30))
                out.alpha_composite(upper, (0, torso_dy))
        if cloth_dx != 0:
            d_bg = ImageDraw.Draw(out)
            d_bg.rectangle([10, 35, 22, 50], fill=apron_fill)
            _paste_region(out, base, cloth_box, cloth_dx, 0)
        return out

    return [
        base.copy(),
        make_frame(-2, 0),
        make_frame(2, -1),
        make_frame(-1, 0),
    ]


def make_customer_drink_4(base: Image.Image) -> List[Image.Image]:
    """4-frame seated student raising iced coffee glass while keeping red stool stationary."""
    glass_box = (31, 24, 48, 46)
    stool_y = 56
    shirt_fill = (242, 236, 224, 255)

    def make_frame(lift_dy: int, blink: bool) -> Image.Image:
        out = base.copy()
        if lift_dy != 0:
            # Clear vacated lower cuff/glass pixels softly behind the forearm
            d_bg = ImageDraw.Draw(out)
            for y in range(44 + lift_dy, 46):
                for x in range(32, 46):
                    if base.getpixel((x, y))[3] > 0:
                        d_bg.point((x, y), fill=(0, 0, 0, 0))
            # Softly patch forearm transition against white shirt edge
            for y in range(38 + lift_dy, 44):
                if base.getpixel((31, y))[3] > 0:
                    d_bg.point((31, y), fill=shirt_fill)
            _paste_region(out, base, glass_box, -1 if lift_dy <= -4 else 0, lift_dy)
        if blink:
            out = _apply_blink(out, [(25, 14, 26, 15), (30, 14, 31, 15)], (27, 16), lid_y=15)
        # Guarantee baked red stool stays 100% locked
        out.paste(base.crop((0, stool_y, base.width, base.height)), (0, stool_y))
        return out

    return [
        base.copy(),
        make_frame(-2, False),
        make_frame(-4, True),
        make_frame(-1, False),
    ]


def make_customer_chat_4(base: Image.Image) -> List[Image.Image]:
    """4-frame seated hoodie customer gesturing in conversation with blue stool stationary."""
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

    return [
        base.copy(),
        make_frame(-2, False),
        make_frame(-1, True),
        make_frame(1, False),
    ]


def make_idle_girl_4(base: Image.Image) -> List[Image.Image]:
    """4-frame standing student idle: neutral -> breath + hair sway -> eye blink -> sway."""
    w, h = base.size

    def sway_hair(im: Image.Image, dx: int) -> Image.Image:
        out = im.copy()
        hair_box = (0, 22, 16, 40)
        _clear_region(out, (0, 24, 14, 38))
        _paste_region(out, im, hair_box, dx, 0)
        # Keep head/shoulder outline solid
        out.alpha_composite(im.crop((14, 0, w, h)), (14, 0))
        return out

    f0 = base.copy()
    f1 = make_breathe_frame(sway_hair(base, 1))
    f2 = _apply_blink(base, [(18, 11, 20, 13), (24, 11, 26, 13)], (21, 15), lid_y=13)
    f3 = sway_hair(base, -1)
    return [f0, f1, f2, f3]


def make_cat_walk_4(base: Image.Image) -> List[Image.Image]:
    """4-frame calico cat walk: alternating paws and swaying tail tip without whole-sprite bob."""
    w, h = base.size
    paw_y = 28

    def frame(front_dx: int, back_dx: int, tail_dx: int) -> Image.Image:
        out = base.copy()
        # Tail sway in upper-right quadrant
        tail_box = (28, 0, w, 18)
        _clear_region(out, tail_box)
        _paste_region(out, base, tail_box, tail_dx, 0)
        # Paws alternate gently below y=28
        _clear_region(out, (0, paw_y, w, h))
        _paste_region(out, base, (0, paw_y, w // 2, h), front_dx, 0)
        _paste_region(out, base, (w // 2, paw_y, w, h), back_dx, 0)
        return out

    return [
        base.copy(),
        frame(1, -1, 1),
        frame(0, 0, 2),
        frame(-1, 1, -1),
    ]


def make_rider_cruise_2(base: Image.Image) -> List[Image.Image]:
    """2-frame motorbike cruise: wheels stay planted on road while torso vibrates 1px & spokes shimmer."""
    w, h = base.size
    wheel_y = h - 18
    f1_shifted = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    f1_shifted.alpha_composite(base.crop((0, wheel_y, w, h)), (0, wheel_y))
    f1_shifted.alpha_composite(base.crop((0, 1, w, wheel_y + 1)), (0, 0))
    d = ImageDraw.Draw(f1_shifted)
    d.point((18, h - 10), fill=(224, 226, 232, 255))
    d.point((w - 18, h - 10), fill=(224, 226, 232, 255))
    return [base.copy(), f1_shifted]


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

    # 2. Flagship Cà Phê Hẻm Architecture (Open, Quiet shuttered, & single cropped counter occlusion mask)
    cafe_open = crop_and_clean(raw["cafe"], (214, 58, 836, 952), (376, 548), remove_holes=True)
    cafe_quiet = make_quiet_cafe_facade(cafe_open)
    # Extract the exact wooden counter front from cafe_open so there is ONE unified café counter (clean wood rim)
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

    # 3. Modular Café & Street Props (duplicate standalone hd_cafe_counter removed)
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
    steam_frames = make_coffee_steam_frames()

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

    # 4. Anime HD Characters & Riders (articulated 4-frame cycles)
    barista_pour0 = crop_and_clean(raw["chars"], (106, 14, 230, 252), (46, 94))
    barista_pour_frames = make_barista_pour_4(barista_pour0)
    barista_wipe0 = crop_and_clean(raw["chars"], (450, 12, 560, 252), (40, 94))
    barista_wipe_frames = make_barista_wipe_4(barista_wipe0)
    cust_student0 = crop_and_clean(raw["chars"], (774, 42, 904, 252), (50, 84))
    cust_student_frames = make_customer_drink_4(cust_student0)
    cust_hoodie0 = crop_and_clean(raw["chars"], (1106, 40, 1246, 252), (54, 84))
    cust_hoodie_frames = make_customer_chat_4(cust_hoodie0)
    student_girl0 = crop_and_clean(raw["chars"], (124, 264, 214, 506), (34, 96))
    student_girl_frames = make_idle_girl_4(student_girl0)
    student_walk_a = crop_and_clean(raw["chars"], (450, 262, 566, 504), (44, 96))
    student_walk_b = crop_and_clean(raw["chars"], (780, 264, 898, 504), (44, 96))
    student_walk_frames = make_walk_cycle_4(student_walk_a, student_walk_b, hip_y_ratio=0.65)
    ped_walk_0 = crop_and_clean(raw["chars"], (1122, 260, 1238, 504), (44, 96))
    ped_walk_frames = make_walk_cycle_4(ped_walk_0, None, hip_y_ratio=0.67)
    rider_scooter0 = crop_and_clean(raw["chars"], (50, 518, 284, 752), (96, 96))
    rider_scooter_frames = make_rider_cruise_2(rider_scooter0)
    rider_delivery0 = crop_and_clean(raw["chars"], (390, 516, 620, 752), (96, 98))
    rider_delivery_frames = make_rider_cruise_2(rider_delivery0)

    _, res = pack_row(
        [
            ("hd_barista_pour", barista_pour_frames, 23, 92, 300, None),
            ("hd_barista_wipe", barista_wipe_frames, 20, 92, 320, None),
            ("hd_customer_student_sit", cust_student_frames, 25, 82, 480, None),
            ("hd_customer_hoodie_sit", cust_hoodie_frames, 27, 82, 520, None),
            ("hd_student_girl_idle", student_girl_frames, 17, 94, 620, None),
            ("hd_student_boy_walk", student_walk_frames, 22, 94, 170, None),
            ("hd_pedestrian_walk", ped_walk_frames, 22, 94, 170, None),
            ("hd_rider_scooter", rider_scooter_frames, 48, 93, 160, None),
            ("hd_rider_delivery", rider_delivery_frames, 48, 95, 160, None),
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
