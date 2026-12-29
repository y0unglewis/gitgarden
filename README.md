# GitHem (`githem`)

> *Every commit tells a story.*  
> *Một con hẻm nhỏ, một hành trình lớn.*

GitHem is an original creative-coding project that imagines GitHub developer contribution activity as a peaceful, nostalgic Southern Vietnamese neighborhood alley (*hẻm*) inspired by everyday university life, coffee stalls, and small creative memories.

Unlike competitive productivity trackers or farming games, GitHem is a quiet artistic visualizer focused on warmth, atmosphere, and personal storytelling.

## Phase 1.3 Living Neighborhood & Landmarks

Across the expanded `960 × 540` pixel-art street, seven distinct locations come together as a quiet, living neighborhood with authentic cultural Vietnamese signage:

- **Komorebi Bookshop (`木漏れ日`)** — A small Japanese-inspired secondhand bookshop tucked beside the grocery, featuring cedar wood siding, a dark slate canopy roof, readable `木漏れ日` signage, split indigo *noren* curtain, outdoor manga & novel crates, animated *furin* wind chime, wooden exterior reading bench with occasional readers, bookstore owner with idle animation, paper lantern, warm evening interior glow, and a leafy sidewalk tree casting dappled daytime sunlight (*komorebi*).
- **Tiệm Tạp Hóa (`TẠP HÓA`)** — Dusty-blue neighborhood grocery brimming with stocked shelves, hanging plastic baskets, AC condenser, beverage crates, shopkeeper, browsing shoppers who leave with shopping bags, and a vintage teal public telephone booth beside it.
- **Residence No. 17** — Weathered peach-terracotta townhouse with plaque `17` and a recessed panoramic upstairs study window revealing an unnamed IT student's quiet room (desktop computer with code editor & subtle monitor glow, mechanical keyboard, notebook & stationery, headphones, iced coffee glass, desk lamp, programming & Japanese-language textbooks, wall calendar, backpack, indoor plant, and an original pixel-art portrait of Rosé rendered from the owner's supplied reference image — the raw photograph is not committed to the repository). Displays unlit and lit states driven by the demo lighting/activity infrastructure, with no seal decor and no claim of live coding detection.
- **Xe Bánh Mì (`BÁNH MÌ`)** — Stainless-and-glass Vietnamese baguette cart with striped canopy, animated vendor preparation, small customer queues, and tarp-covered resting state.
- **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** — Central sidewalk coffee stall with wooden counter, phin dripper, barista pouring animation, *cà phê sữa đá* with subtle condensation and white seal cup label, iced tea glasses (*trà đá*), floral thermos, red and blue plastic stools, rotating electric & ceiling fans, wall clock, *lịch bloc* calendar, menu board, and an upgraded cute white seal mascot on the A-frame sign and exterior plaque.
- **Neighborhood Noticeboard (`BẢNG TIN`)** — Interactive community noticeboard placed beside Residence No. 17 and *Cà Phê Hẻm*. Click it in the world (at any zoom or pan level) or use the `Board` button to view the GitHem intro, creator credit (`Lewis` → `https://github.com/y0unglewis`), optional configured portfolio link, and a short editable message persisted locally. Canceled pointer gestures do not trigger clicks, `Escape` closes the dialog even while editing the textarea, and the dialog stays scrollable and bounded on small mobile viewports.
- **Tiệm Sửa Xe (`SỬA XE`)** — Sage-mint motorbike repair shop with shaded side wall, half-raised rolling shutter, crouching mechanic working with wrench, spare tires, motorbike helmet, and red toolbox.
- **Hẻm 18** — Three-quarter perspective receding side alley with tapering brick walls, distant sunlit window, laundry line, alley lamp, and resting tabby cats.
- **HCMUTE Campus Landmark** — Original artistic pixel-art tribute inspired by the central building and entrance of Ho Chi Minh City University of Technology and Education: turquoise reflective glass facade, crisp white structural columns, a single prominent `HCMUTE` sign band on the main building, monumental entrance arch with stylized shield crest, deep open walkable gate revealing inner courtyard trees, security booth with barrier arm, campus noticeboard, flagpole, landscaped planters, bicycle parking rack, and blue-and-white student sprites with backpacks, notebooks, and ID lanyards walking in and out of campus.

## Implemented Features

- **Fullscreen-first experience** (`100dvh × 100vw`) with warm archival floating HUD, collapsible Activity Summary and Demo Scenarios panels, **Info & Settings** popover, **Noticeboard** dialog, **Focus Mode** (`F` / `Esc`), and browser Fullscreen API toggle with graceful fallback notice.
- **Data-driven NPC, traffic & animal simulation** (`src/engine/simulation/`):
  - Dedicated sidewalk corridors, crosswalks, storefront interaction slots, and exclusive occupancy reservations so NPCs walk purposefully to seats, queues, benches, shops, and the HCMUTE gate without overlapping or walking through walls.
  - Directional road traffic lanes (`west`/`east`) with offscreen spawn/despawn margins, lane headway checks, motorbikes, delivery riders, and cyclists.
  - Independent neighborhood **cats** (walking, sitting, sleeping, stretching), **golden dog** (walking, sitting, lying), **birds** (perching on wires/rooftops, occasional arched flights), and gentle **falling leaves** — remaining alive even when contribution activity is zero.
- **Deterministic daily variation seeds** (`src/engine/seed.ts`): separates fixed landmark layout (invariant), daily environmental variation (`username + calendarDate + sceneVersion`), and NPC population scheduling.
- **Independent Creator Credit plaque:** Compact pixel-styled `GitHem · Crafted by Lewis` sign linked to `https://github.com/y0unglewis`. Toggleable via **Show creator credit** (default ON, persisted in `localStorage`), hidden automatically in Focus Mode.
- **Independent camera system** (`src/renderer/camera.ts`): Fit, zoom in/out, drag-to-pan, wheel zoom, reset, strict world-bounds clamping, aspect-ratio preservation, world-space interactive hit testing, and preserved camera position across fixture/lighting switches.
- **Eleven lossless PNG sprite sheets** (`public/assets/alley-v1/`) totaling `36.12 KB`, generated deterministically via pure Node.js tooling (`scripts/pixel-art/`).
- **Six deterministic demo fixtures** (`no-activity`, `low-activity`, `medium-activity`, `high-activity`, `long-streak`, `unavailable`), explicitly labeled as **Demo Data** and reporting *Recent Contributions* rather than commit counts (`unavailable` renders a normal neutral neighborhood distinct from zero activity).
- **Controllable delta-time simulation clock** (`src/renderer/animation-loop.ts`): clamped delta time after tab suspension, hidden-tab pause, `prefers-reduced-motion` static frame freeze, zero React state updates per animation frame, and `?freezeClock=1` deterministic snapshot mode.

### Deferred / Not Yet Implemented

Live GitHub API integration, authentication, database storage, complete historical diary UI, public PNG/README image endpoints, automatic hourly device-local/timezone lighting sync (Phase 1.4), weather API, holiday event engine, environmental audio, native mobile widgets, and production deployment.

## Technology Stack

Next.js (App Router), React, TypeScript (`strict` + `noUncheckedIndexedAccess`), Tailwind CSS, HTML5 Canvas 2D, lossless indexed/RGBA PNG sprite sheets, Zod, Vitest, Playwright, and pnpm.

## Local Usage & Verification

```bash
pnpm install
pnpm run assets:build   # Regenerate all 11 PNG sprite sheets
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
- Creator: [Lewis](https://github.com/y0unglewis)
