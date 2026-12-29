# GitHẻm — Art Direction Guide (Phase 1.1 Expanded World)

This guide defines the visual contract for the expanded **Vietnamese Alley V1 / Phase 1.1** neighborhood pixel-art pack so future assets and scenes remain cohesive.

## 1. Perspective & Spatial Depth

- **Perspective:** Three-quarter top-down view across a `960 × 540` logical world. Ground planes sit flat to the `32 × 32` grid while building facades expose angled terracotta/corrugated roofs, shaded side walls (notably `Tiệm Sửa Xe` and the butter-cream corner house framing `Hẻm 18`), recessed entrances, and layered balconies.
- **Light Direction:** Primary daylight originates from the top-left; shadows fall gently toward bottom-right with contact shadows anchored under every prop, wheel, planter, and character.
- **Vertical Composition (`960 × 540`):**
  - `y = 0..212`: Multi-band sky, crisp pixel clouds (Day) / crescent moon & stars (Night), and two-plane distant Saigon skyline (`y = 158..206`).
  - `y = 144..348`: Seven height-varied buildings (`144`–`222` roof tops) plus the receding `Hẻm 18` side alley (`x = 670..746`).
  - `y = 348..412`: Building entrances, sidewalk shops, `Xe Bánh Mì`, `Cà Phê Hẻm` seating clusters, dog, cat, crates, tools, and potted plants.
  - `y = 412..444`: Raised granite curb lip, curb face, and storm drain notches.
  - `y = 444..508`: Two-lane weathered concrete street with manholes, drainage grates, puddles, curbside parked vehicles, and foreground pedestrians.
  - `y = 508..540`: Opposite foreground curb with tropical planters framing the lower viewport edge.

## 2. World Resolution, Tiles & Camera Scaling

- **Logical World:** `960 × 540` pixels (`16:9` aspect ratio).
- **Ground Tilemap:** `32 × 32` pixels (`30` columns × `6` rows = `180` tiles from `y = 348` to `y = 540`).
- **Camera Scaling:** Nearest-neighbor rendering (`ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`). Prefers exact integer zoom (`2×` on `1920 × 1080`, centered integer zoom on `2560 × 1080`) and uses aspect-ratio-preserving fractional scaling for fit/fill on laptops, tablets, and mobile.
- **Pixel Density Rule:** Every asset draws at exact `1×` logical pixel density with zero vector blur or stretched sprites.

## 3. Texture & Color Refinement

- **Controlled Weathering:** Replaced excessive 1px random speckling on plaster walls and concrete lanes with intentional `2×2` / `4×2` mottled texture clusters (`textureClusters()`), reducing visual noise while preserving aged Saigon patina.
- **Hue-Shifted Ramps:** Warm sunlit highlights, cool slate/umber shadows, selective dark outlines (`#241914`, `#1d222b`, `#3d1414`, `#1c2b23`).
- **Neighborhood Facade Diversity:** Warm ochre (`#dcb464`), dusty grocery blue (`#8fa9bf`), peach-terracotta (`#d49d78`), café cream-ochre (`#e3bc6e`), sage-mint repair shop (`#93b5a7`), butter-cream corner (`#e3d3b1`), soft sage-grey edge (`#a3afa2`), paired with terracotta clay roof tiles (`#b55237`) and galvanized zinc (`#9ea9b0`).

## 4. Day & Night Lighting Conventions

- **Day:** Soft sunlit morning sky bands (`#8cb4c9` → `#a8c7d7` → `#c9dad8` → `#f2e5c9`) and subtle atmospheric warmth keeping all materials crisp.
- **Night (Refined Readability):** Lighter cool blue-charcoal multiply grade (`#6b7fa8`) plus subtle dusk wash (`rgba(22, 34, 58, 0.16)`) so characters, vehicles, brick patches, and shopfronts remain clearly readable without crushing dark areas. Emissive lit windows are painted after the nocturnal grade; warm café bulb, lanterns, grocery shopfront, bánh mì cart lamp, repair shop fluorescent bay, `Hẻm 18` sconce, and twin diagonal streetlamp cones use soft radial/linear `screen` blending.
- **Geometry Invariance:** `lightingMode` never enters the PRNG seed; Day and Night share 100% identical world geometry and placements.

## 5. Sprite Sheets (`public/assets/alley-v1/`)

- `ground-tileset.png` (`256 × 96`) — 24 seamless `32 × 32` ground tiles.
- `architecture-sheet.png` (`512 × 288`) — Core café townhouse, signage, awnings, closed shutter, water tank, utility pole, emissive windows, two-plane skyline.
- `cafe-props-sheet.png` (`256 × 160`) — Counter, tables, stools, stacked stools, phin, drinks, thermos, fan, steam, supplies, streak decor.
- `vehicles-sheet.png` (`256 × 128`) — Step-through motorbikes, scooters, utility bicycles.
- `characters-sheet.png` (`256 × 96`) — Owner, seated customers, standing customer, pedestrians.
- `details-sheet.png` (`192 × 96`) — Sleeping cat, flowerpots, calendar, lantern, bulb, trash bin.
- `neighborhood-buildings-sheet.png` (`1024 × 448`) — Residence 42, `TẠP HÓA`, peach infill, `SỬA XE`, receding `Hẻm 18`, corner house, edge townhouse.
- `neighborhood-props-sheet.png` (`256 × 160`) — `Xe bánh mì` (open/closed), crates, baskets, tools, wall fan, sleeping golden dog, `H18` sign, antenna, foreground planter, vendor, mechanic, alley garland.

All sheets use `snake_case` IDs, bottom-center anchors for grounded objects, zero commercial logos, and lossless PNG8/RGBA encoding validated via `validateAssetRegistry()`.

## 6. Layer & Depth Sorting Order

1. `background`: Sky bands, clouds/moon/stars, tiled two-plane `skyline_distant`.
2. `ground`: `30 × 6` tilemap + ambient wall-base contact shadow.
3. `architecture`: Buildings, receding `Hẻm 18`, tanks, antennas, signage, wall calendar, hanging baskets, wall fan, folded awning / closed shutter.
4. `ySorted`: Depth-sorted props, carts, crates, tools, vehicles, dog, cat, foreground planters, characters, and FX (`sortY` → `layerOrder` → `subOrder` → `id`).
5. `overhead`: Extended café awning, hanging bulb, lanterns, festive garlands, sagging utility wires.
6. `lighting`: Day warmth or Night multiply grade + soft light pools + crisp emissive windows painted on top.
