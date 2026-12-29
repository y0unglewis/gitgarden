# GitHem (`githem`)

> *Every commit tells a story.*  
> *Một con hẻm nhỏ, một hành trình lớn.*

GitHem is an original creative-coding project that imagines GitHub developer contribution activity as a peaceful, nostalgic Southern Vietnamese neighborhood alley (*hẻm*) inspired by everyday university life, coffee stalls, and small creative memories.

Unlike competitive productivity trackers or farming games, GitHem is a quiet artistic visualizer focused on warmth, atmosphere, and personal storytelling.

## Phase 1.2 Neighborhood Landmarks

Across the expanded `960 × 540` pixel-art street, seven distinct locations come together with authentic cultural Vietnamese signage:

- **Komorebi Bookshop (`木漏れ日`)** — A small Japanese-inspired secondhand bookshop tucked beside the grocery, featuring cedar wood siding, a dark slate canopy roof, readable `木漏れ日` signage, split indigo *noren* curtain, outdoor bookcases, paper lantern, warm evening interior glow, and a leafy sidewalk tree casting dappled daytime sunlight (*komorebi*).
- **Tiệm Tạp Hóa (`TẠP HÓA`)** — Dusty-blue neighborhood grocery brimming with stocked shelves, hanging plastic baskets, AC condenser, beverage crates, and a vintage teal public telephone booth beside it.
- **Residence No. 17** — Weathered peach-terracotta townhouse with plaque `17` and a recessed panoramic upstairs study window revealing a quiet study room (computer displaying a mini code editor, keyboard, tablet, headphones, coffee cup, desk lamp, Japanese study books, backpack, indoor plant, and a warm framed portrait slot). Displays unlit and lit states driven by the demo lighting/activity infrastructure — without claiming live coding detection.
- **Xe Bánh Mì (`BÁNH MÌ`)** — Stainless-and-glass Vietnamese baguette cart with striped canopy, vendor, and tarp-covered resting state.
- **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** — Central sidewalk coffee stall with wooden counter, phin dripper, *cà phê sữa đá*, iced tea jug, floral thermos, red and blue plastic stools, rotating electric fan, wall clock, *lịch bloc* calendar, menu board, and an original cute white seal mascot holding iced milk coffee on the secondary A-frame sign and exterior plaque.
- **Neighborhood Noticeboard (`BẢNG TIN`)** — Interactive community noticeboard placed beside Residence No. 17 and *Cà Phê Hẻm*. Click it in the world (at any zoom or pan level) or use the `Board` button to view the GitHem intro, creator credit (`Lewis` → `https://github.com/y0unglewis`), optional configured portfolio link, and a short editable message persisted locally.
- **Tiệm Sửa Xe (`SỬA XE`)** — Sage-mint motorbike repair shop with shaded side wall, half-raised rolling shutter, mechanic, spare tires, and red toolbox.
- **Hẻm 18** — Three-quarter perspective receding side alley with tapering brick walls, distant sunlit window, laundry line, alley lamp, and sleeping tabby cat.
- **HCMUTE Campus Landmark** — Original pixel-art tribute to the central building and main entrance of Ho Chi Minh City University of Technology and Education: turquoise reflective glass facade, crisp white architectural columns and floor slabs, readable `HCMUTE` signage, entrance arch, security booth, flagpole, landscaped planters, student pathway, bicycle parking rack, and HCMUTE-inspired blue-and-white student sprites (with future movement waypoints pre-registered).

## Implemented Features

- **Fullscreen-first experience** (`100dvh × 100vw`) with warm archival floating HUD, collapsible Activity Summary and Demo Scenarios panels, **Info & Settings** popover, **Noticeboard** dialog, **Focus Mode** (`F` / `Esc`), and browser Fullscreen API toggle with graceful fallback notice.
- **Independent Creator Credit plaque:** Compact pixel-styled `GitHem · Crafted by Lewis` sign linked to `https://github.com/y0unglewis`. Toggleable via **Show creator credit** (default ON, persisted in `localStorage`), hidden automatically in Focus Mode.
- **Independent camera system** (`src/renderer/camera.ts`): Fit, zoom in/out (preferring integer stops such as `2×` on `1920 × 1080`), drag-to-pan, wheel zoom, reset, strict world-bounds clamping, aspect-ratio preservation, world-space interactive hit testing, and preserved camera position across fixture/lighting switches.
- **Nine lossless PNG sprite sheets** (`public/assets/alley-v1/`) generated deterministically via pure Node.js tooling (`scripts/pixel-art/`).
- **Six deterministic demo fixtures** (`no-activity`, `low-activity`, `medium-activity`, `high-activity`, `long-streak`, `unavailable`), explicitly labeled as **Demo Data** and reporting *Recent Contributions* rather than commit counts.
- **Manual Day/Night preview controls** (identical geometry across modes) plus static-layer caching (`WorldRenderCache`), visibility-aware discrete-frame animation, and `prefers-reduced-motion` support.
- **Future compatibility:** Architecture keeps `src/engine/` pure and server-PNG-ready, reserves campus/shop/street `waypoints` for future NPC movement, and stays compatible with Cloudflare Pages static hosting + separate Functions.

### Deferred / Not Yet Implemented

Live GitHub API integration, authentication, database storage, public PNG/README image endpoints, automatic device-local/timezone lighting sync (Phase 1.4), full pedestrian/student scheduling (Phase 1.3), weather simulation, persistent progression, native mobile widgets, and production deployment.

## Technology Stack

Next.js (App Router), React, TypeScript (`strict` + `noUncheckedIndexedAccess`), Tailwind CSS, HTML5 Canvas 2D, lossless indexed/RGBA PNG sprite sheets, Zod, Vitest, Playwright, and pnpm.

## Local Usage & Verification

```bash
pnpm install
pnpm run assets:build   # Regenerate all 9 PNG sprite sheets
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
