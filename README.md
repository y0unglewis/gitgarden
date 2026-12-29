# GitHẻm (`githem`)

> *Every commit tells a story.*  
> *Một con hẻm nhỏ, một hành trình lớn.*

GitHẻm is an original creative-coding project that imagines GitHub developer contribution activity as a living, nostalgic Southern Vietnamese neighborhood alley (*hẻm*).

Unlike competitive productivity trackers or farming games, GitHẻm is a quiet artistic visualizer focused on atmosphere, warmth, and cultural storytelling.

## Vietnamese Neighborhood Identity

Inspired by everyday neighborhood streets in Southern Vietnam during the 2000s–2010s, the expanded `960 × 540` world brings together seven visually distinct buildings and a receding side alley:

- **Residence 42** — Tall 3-story ochre townhouse with pitched terracotta roof, balcony laundry, bougainvillea vine, rooftop water tank, TV antenna, and sleeping golden dog (*chó vàng*).
- **Tiệm Tạp Hóa** — Dusty-blue neighborhood grocery with blue-white awning, stocked shelves, hanging plastic baskets, AC condenser, and stacked beverage crates.
- **Peach-Terracotta Infill Townhouse** — Narrow 2.5-story residential home with exposed brick patches and green louvered shutters.
- **Xe Bánh Mì** — Sidewalk stainless-and-glass baguette cart with striped canopy and vendor.
- **Cà Phê Hẻm** — Central sidewalk coffee stall with wooden counter, phin dripper, *cà phê sữa đá*, iced tea jug, floral thermos, red and blue plastic stools, rotating electric fan, and *lịch bloc* calendar.
- **Tiệm Sửa Xe** — Sage-mint motorbike repair shop with shaded side wall, half-raised rolling shutter, mechanic, spare tires, and red toolbox.
- **Hẻm 18** — Three-quarter perspective receding side alley with tapering brick walls, distant sunlit window, hanging clothes, alley lamp, and parked bicycle.
- **Corner & Edge Residences** — Tall butter-cream corner house with green accordion doors, sleeping tabby cat, and a soft sage-grey edge townhouse flanked by concrete utility poles.

All artwork is original pixel art with no commercial logos and no proprietary game sprites.

## Implemented in Phase 1.1

- **Fullscreen-first immersive experience:** Full-viewport pixel-art world (`100dvh × 100vw`) with compact archival floating HUD, collapsible Activity Summary and Demo Scenarios panels, Info popover, **Focus Mode** (`F` / `Esc`), and browser Fullscreen API toggle with graceful fallback notice.
- **Independent camera system** (`src/renderer/camera.ts`): Fit-world view, zoom in/out (preferring integer stops such as `2×` on `1920 × 1080`), drag-to-pan (mouse & touch), wheel zoom, camera reset, strict world-bounds clamping, aspect-ratio preservation, and camera preservation across fixture & Day/Night switches.
- **Expanded `960 × 540` world & asset pack** (`public/assets/alley-v1/`): Eight lossless PNG sprite sheets (`32 × 32` ground tile grid, `30 × 6` map) with refined intentional texture clusters replacing excessive single-pixel noise.
- **Improved Day/Night lighting** (`src/renderer/lighting.ts`): Bright daytime atmosphere with two-plane skyline and pixel clouds; calmer, higher-readability blue-charcoal night grade with crescent moon, stars, lit residential windows, shopfront spills, cart lamp, alley sconce, and twin streetlamp beams — identical geometry across modes.
- **Static layer & frame caching** (`WorldRenderCache`): Avoids redrawing static sky/ground/architecture during animation frames or camera pan/zoom; discrete-frame RAF loop pauses when hidden and respects `prefers-reduced-motion`.
- **Validated normalized activity model** (`src/domain/activity/`) with six deterministic **Demo Data** fixtures (`no-activity`, `low-activity`, `medium-activity`, `high-activity`, `long-streak`, `unavailable`), explicitly labeling *Recent Contributions* rather than commits.
- **Automated tests:** Vitest unit suite (including camera & expanded placement tests) and Playwright E2E + responsive matrix across 6 viewports (`1920×1080`, `1366×768`, `2560×1080`, `1024×768`, `768×1024`, `375×812`) plus Day/Night visual regression baselines.

### Out of Scope (Not Implemented)

Live GitHub API integration, authentication, database storage, public PNG/README image endpoints, weather simulation, persistent progression, social interactions, and playable character movement.

## Technology Stack

Next.js (App Router), React, TypeScript (`strict` + `noUncheckedIndexedAccess`), Tailwind CSS, HTML5 Canvas 2D, lossless indexed/RGBA PNG sprite sheets, Zod, Vitest, Playwright, and pnpm.

## Local Usage & Verification

```bash
pnpm install
pnpm run assets:build   # Regenerate all 8 PNG sprite sheets
pnpm run dev            # Run local development server

pnpm run lint
pnpm run typecheck
pnpm run test:unit
pnpm run build
pnpm run test:e2e
```

## Documentation & Acknowledgements

- Art direction contract: [docs/art-direction.md](docs/art-direction.md)
- Conceptual predecessor: [GitGarden](https://github.com/y0unglewis/gitgarden)
