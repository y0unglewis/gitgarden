# GitHem — Art Direction Guide (Phase 1.2)

This document defines the visual contract for the **GitHem** `960 × 540` pixel-art neighborhood.

## 1. Branding vs. Cultural Signage

- **Official brand:** `GitHem` (no Vietnamese diacritics; identifier `githem`).
- **Authentic street signage:** Preserves proper Vietnamese diacritics and Japanese kanji where culturally authentic: `CÀ PHÊ HẺM`, `CÀ PHÊ`, `TẠP HÓA`, `SỬA XE`, `BÁNH MÌ`, `HẺM 18`, `木漏れ日` (*Komorebi*), and `HCMUTE`.
- The sidewalk café remains `CÀ PHÊ HẺM` (never renamed to `CÀ PHÊ GITHEM`).

## 2. World Resolution, Perspective & Composition

- **Logical world:** `960 × 540` pixels (`16:9` aspect ratio), `32 × 32` ground tile grid (`30 × 6 = 180` tiles, `y = 348..540`).
- **Perspective:** Three-quarter top-down view with top-left daylight, contact shadows, angled roofs, shaded side walls facing `Hẻm 18`, recessed doorways, and layered balconies.
- **Horizontal composition (`x = 0..960`):**
  - `0..118`: **Komorebi Bookshop (`木漏れ日`)** — cedar storefront, slate canopy, indigo *noren*, bookshelves, outdoor book crate, warm interior glow, leafy sidewalk tree + daytime golden dappled sunlight (`dayOnly`).
  - `118..252`: **Tiệm Tạp Hóa (`TẠP HÓA`)** — dusty-blue grocery, hanging baskets, beverage crates, vintage teal payphone booth.
  - `252..344`: **Residence No. 17** — peach-terracotta townhouse with enamel `17` plaque and recessed `54 × 42` upstairs study window (`res17_room_unlit` / `res17_room_lit`: mini code editor, keyboard, tablet, headphones, coffee cup, desk lamp, Japanese books, backpack, indoor plant, and warm framed portrait slot; no seal plush toy and no resident name label).
  - `344..536`: **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** — central coffee stall, rooftop tank/antenna, balcony laundry, wall clock, calendar, menu board, interactive neighborhood noticeboard (`x = 342`), cute white seal mascot holding *cà phê sữa đá* on secondary A-frame sign and exterior plaque.
  - `536..654`: **Tiệm Sửa Xe (`SỬA XE`)** — sage-mint repair shop with shaded side wall, rolling shutter, tools, and mechanic.
  - `654..722`: **Hẻm 18** — receding perspective side alley with distant sunlit window, laundry line, alley lamp, and sleeping tabby cat.
  - `722..960`: **HCMUTE Campus Landmark** — turquoise glass central building, white structural columns and floor slabs, readable `HCMUTE` signage, entrance arch, security booth, flagpole, landscaped planters, stone student pathway, bike parking rack, and blue-and-white HCMUTE-inspired student sprites.

## 3. Color Ramps & Asset Additions

- **HCMUTE:** Turquoise glass (`#9ce0df` → `#66c2c4` → `#3f9ea3` → `#2c7c85` → `#1f5a66`), white concrete (`#f4f7f9` → `#dde5eb` → `#bcc9d4` → `#8f9eab`), institutional navy (`#1c3d70` / `#2e5c9e`).
- **Komorebi:** Cedar wood (`#9c6d49` → `#734b2e` → `#52331f` → `#331e12`), indigo *noren* (`#486a99` → `#2b456b` → `#1a2a42`), warm paper (`#f5e7c9`), slate tile roof (`#546170` / `#39434f`).
- **Seal Mascot:** White coat (`#fbfdff` → `#e5ecf2` → `#bcc9d6`), dark snout/eyes (`#241b15`), blush (`#f0a5ab`), paired with *cà phê sữa đá*.
- **Residence No. 17 Study Room:** Unlit cool twilight slate vs warm amber desk-lamp glow (`#ffdc85`), dark code editor screen with subtle syntax colors, and gold-framed portrait placeholder (`#f7dca0`/`#e0b663` blonde hair, `#20232b` attire, `#c99b7a` warm backdrop).
- **Student Uniform Note:** Because HCMUTE does not mandate a single uniform shirt for regular daily lectures, student sprites take inspiration from the university's recognizable blue-and-white PE/event shirt palette.

## 4. Sprite Sheet Inventory (`public/assets/alley-v1/`)

1. `ground-tileset.png` (`256 × 96`) — 24 seamless `32 × 32` ground tiles.
2. `architecture-sheet.png` (`512 × 288`) — Core café townhouse, signage, awnings, closed shutter, water tank, utility pole, emissive windows, two-plane skyline.
3. `cafe-props-sheet.png` (`256 × 160`) — Counter, tables, stools, phin, drinks, thermos, fan, steam, supplies, streak decor.
4. `vehicles-sheet.png` (`256 × 128`) — Step-through motorbikes, scooters, utility bicycles.
5. `characters-sheet.png` (`256 × 96`) — Owner, seated customers, standing customer, pedestrians.
6. `details-sheet.png` (`192 × 96`) — Sleeping cat, flowerpots, calendar, lantern, bulb, trash bin.
7. `neighborhood-buildings-sheet.png` (`1024 × 480`) — Komorebi, `TẠP HÓA`, Residence No. 17 (+ lit/unlit study interiors & Komorebi night glow), `SỬA XE`, `Hẻm 18`, HCMUTE landmark (+ emissive glass bays).
8. `neighborhood-props-sheet.png` (`256 × 160`) — `Xe bánh mì` (open/closed), crates, baskets, tools, wall fan, sleeping golden dog, `H18` sign, antenna, foreground planter, vendor, mechanic, alley garland.
9. `personal-landmarks-sheet.png` (`320 × 192`) — Komorebi tree, daytime dappled sunlight, seal café sign & emblem, noticeboard, Vietnamese flagpole (2f), bike rack, public phone booth, wire bird (2f), balcony laundry (2f), wall clock, student backpack, café menu board, HCMUTE-inspired student sprites (2f each).

## 5. Lighting & UI Conventions

- **Day:** Soft morning sky bands, clouds, golden dappled sunlight beneath the Komorebi tree (`dayOnly`).
- **Night:** Cool blue-charcoal multiply grade (`#6b7fa8`) + subtle dusk tint (`rgba(22, 34, 58, 0.16)`), crescent moon/stars, emissive lit windows painted after multiply grade, warm Residence No. 17 desk glow (during active demo fixtures only), Komorebi warm interior glow, HCMUTE turquoise glass bays, and streetlamp cone.
- **Day/Night Invariance:** `lightingMode` never enters the PRNG seed; object positions remain identical across modes.
- **Creator Credit:** Compact vintage wood/paper plaque (`GitHem · Crafted by Lewis`) positioned cleanly under top-left branding; independently toggleable via **Show creator credit** (`localStorage`), automatically hidden in Focus Mode, never baked as a watermark inside the canvas.
