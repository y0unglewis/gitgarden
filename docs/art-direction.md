# GitHem — Art Direction Guide (Phase 1.3)

This document defines the visual contract for the **GitHem** `960 × 540` living pixel-art neighborhood.

## 1. Branding vs. Cultural Signage

- **Official brand:** `GitHem` (no Vietnamese diacritics; identifier `githem`).
- **Authentic street signage:** Preserves proper Vietnamese diacritics and Japanese kanji where culturally authentic: `CÀ PHÊ HẺM`, `CÀ PHÊ`, `TẠP HÓA`, `SỬA XE`, `BÁNH MÌ`, `HẺM 18`, `木漏れ日` (*Komorebi*), and a single prominent `HCMUTE` sign band on the university's central glass building (avoiding redundant duplicate signage on the entrance arch).
- The sidewalk café remains `CÀ PHÊ HẺM` (never renamed to `CÀ PHÊ GITHEM`).

## 2. World Resolution, Perspective & Composition

- **Logical world:** `960 × 540` pixels (`16:9` aspect ratio), `32 × 32` ground tile grid (`30 × 6 = 180` tiles, `y = 348..540`).
- **Perspective:** Three-quarter top-down view with top-left daylight, contact shadows, angled roofs, shaded side walls facing `Hẻm 18`, recessed doorways, and layered balconies.
- **Horizontal composition (`x = 0..960`):**
  - `0..118`: **Komorebi Bookshop (`木漏れ日`)** — cedar storefront, slate canopy, indigo *noren*, bookshelves, outdoor manga & novel crates, potted plants, animated *furin* wind chime, exterior wooden reading bench, bookstore owner, warm interior glow, leafy sidewalk tree + daytime golden dappled sunlight (`dayOnly`).
  - `118..252`: **Tiệm Tạp Hóa (`TẠP HÓA`)** — dusty-blue grocery, hanging baskets, beverage crates, shopkeeper, browsing shoppers, vintage teal payphone booth.
  - `252..344`: **Residence No. 17** — peach-terracotta townhouse with enamel `17` plaque and recessed `54 × 42` upstairs study window (`res17_room_unlit` / `res17_room_lit`: desktop code editor with subtle monitor glow, mechanical keyboard, notebook & stationery, headphones, iced coffee glass, desk lamp, programming & Japanese-language textbooks, wall calendar, backpack, indoor plant, and an original `14 × 17` framed pixel-art portrait of Rosé inspired by the supplied reference photograph — dark mahogany wood panel backdrop, platinum-blonde wavy hair flowing left, black strapless dress, butter-yellow handbag with gold chain on right; raw photo excluded from repo; no seal plush toy and no resident name label).
  - `344..536`: **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** — central coffee stall, rooftop tank/antenna, balcony laundry, wall clock, calendar, menu board, animated ceiling fan, iced coffee glasses with condensation & white seal label, interactive neighborhood noticeboard (`x = 342`), cute white seal mascot on secondary A-frame sign and exterior plaque.
  - `536..654`: **Tiệm Sửa Xe (`SỬA XE`)** — sage-mint repair shop with shaded side wall, rolling shutter, tools, motorbike helmet, and crouching mechanic.
  - `654..722`: **Hẻm 18** — receding perspective side alley with distant sunlit window, laundry line, alley lamp, and resting tabby cats.
  - `722..960`: **HCMUTE Campus Landmark** — turquoise glass central building with single `HCMUTE` sign band, white structural columns, entrance arch with stylized shield crest, deep open walkable gate revealing inner courtyard trees, security booth with raised barrier post, campus noticeboard, flagpole, landscaped planters, bike parking rack, and blue-and-white student sprites with backpacks, notebooks, and ID lanyards.

## 3. Color Ramps & Asset Additions

- **HCMUTE:** Turquoise glass (`#9ce0df` → `#66c2c4` → `#3f9ea3` → `#2c7c85` → `#1f5a66`), white concrete (`#f4f7f9` → `#dde5eb` → `#bcc9d4` → `#8f9eab`), institutional navy (`#1c3d70` / `#2e5c9e`).
- **Komorebi:** Cedar wood (`#9c6d49` → `#734b2e` → `#52331f` → `#331e12`), indigo *noren* (`#486a99` → `#2b456b` → `#1a2a42`), warm paper (`#f5e7c9`), slate tile roof (`#546170` / `#39434f`).
- **Seal Mascot:** White coat (`#fbfdff` → `#e5ecf2` → `#bcc9d6`), dark snout/eyes (`#241b15`), blush (`#f0a5ab`), paired with *cà phê sữa đá* & condensation gleam.
- **Residence No. 17 Study Room & Portrait:** Cool twilight slate vs warm amber desk-lamp glow (`#ffdc85`), subtle cyan monitor glow halo, and original gold-framed portrait (`#5c281c`/`#4a1f16`/`#38160f` mahogany wood, `#f9eccb`/`#eed49b`/`#d4b16e` wavy platinum-blonde hair, `#f6d5ba` fair skin, `#16151a` strapless dress, `#f2df96`/`#d49e38` butter-yellow handbag & chain).
- **Student Uniform Note:** Because HCMUTE does not mandate a single uniform shirt for regular daily lectures, student sprites take artistic inspiration from the university's recognizable blue-and-white palette and are not claimed as exact official uniforms.

## 4. Sprite Sheet Inventory (`public/assets/alley-v1/`)

1. `ground-tileset.png` (`256 × 96`) — 24 seamless `32 × 32` ground tiles.
2. `architecture-sheet.png` (`512 × 288`) — Core café townhouse, signage, awnings, closed shutter, water tank, utility pole, emissive windows, two-plane skyline.
3. `cafe-props-sheet.png` (`256 × 160`) — Counter, tables, stools, phin, drinks, thermos, fan, steam, supplies, streak decor.
4. `vehicles-sheet.png` (`256 × 128`) — Step-through motorbikes, scooters, utility bicycles.
5. `characters-sheet.png` (`256 × 96`) — Legacy static café owner, seated customers, standing customer, pedestrians.
6. `details-sheet.png` (`192 × 96`) — Sleeping cat, flowerpots, calendar, lantern, bulb, trash bin.
7. `neighborhood-buildings-sheet.png` (`1024 × 480`) — Komorebi, `TẠP HÓA`, Residence No. 17 (+ lit/unlit study interiors with Rosé pixel portrait & Komorebi night glow), `SỬA XE`, `Hẻm 18`, HCMUTE landmark (+ emissive glass bays).
8. `neighborhood-props-sheet.png` (`256 × 160`) — `Xe bánh mì` (open/closed), crates, baskets, tools, wall fan, sleeping golden dog, `H18` sign, antenna, foreground planter, vendor, mechanic, alley garland.
9. `personal-landmarks-sheet.png` (`320 × 224`) — Komorebi tree, dappled sunlight, wooden bench, wind chime (2f), ceiling fan (2f), upgraded seal café sign & emblem, noticeboard, HCMUTE flagpole (2f), campus noticeboard, bike rack, public phone booth, wire bird (2f), balcony laundry (2f), wall clock, student backpack, café menu board, recycling bin, motorbike helmet, newspaper stack, delivery box, utility meter, iced tea glass, seal-label iced milk coffee, student sprites (2f each).
10. `living-actors-sheet.png` (`512 × 320`) — 4-frame walking NPC cycles (HCMUTE students, pedestrians, grocery shopper with bag, coffee customer), 2-frame storefront action/idle sprites (students, barista pouring, bánh mì vendor, grocery owner, bookstore owner holding book), seated coffee drinker, bench reader, crouching mechanic with wrench, and 2-frame directional road traffic riders (maroon motorbike, mint scooter, delivery rider with cargo box, cyclist).
11. `animals-sheet.png` (`256 × 128`) — Independent cats (walk/sit/sleep/stretch 2f), golden dog (walk/sit/lie 2f), birds (perch/fly 2f), and tumbling falling leaf particles (2f).

## 5. Lighting, Simulation & UI Conventions

- **Day:** Soft morning sky bands, clouds, golden dappled sunlight beneath the Komorebi tree (`dayOnly`).
- **Night:** Cool blue-charcoal multiply grade (`#6b7fa8`) + subtle dusk tint (`rgba(22, 34, 58, 0.16)`), crescent moon/stars, emissive lit windows painted after multiply grade, warm Residence No. 17 desk glow (during active demo fixtures only), Komorebi warm interior glow, HCMUTE turquoise glass bays, and streetlamp cone.
- **Day/Night Invariance:** `lightingMode` never enters the PRNG seed; object positions and simulation placement remain identical across modes.
- **Depth Sorting:** Static props, parked vehicles, dynamic NPCs, road traffic, cats, and dogs merge into the single `ySorted` pass so walkers occlude accurately behind and in front of street furniture; birds and falling leaves draw in `overhead`.
- **Creator Credit:** Compact vintage wood/paper plaque (`GitHem · Crafted by Lewis`) positioned cleanly under top-left branding; independently toggleable via **Show creator credit** (`localStorage`), automatically hidden in Focus Mode, never baked as a watermark inside the canvas.
