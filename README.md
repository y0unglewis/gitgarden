# GitHem (`githem`)

> *Every commit tells a story.*
> *Một con hẻm nhỏ, một hành trình lớn.*

GitHem là dự án creative coding tái hiện hoạt động đóng góp GitHub dưới dạng một con hẻm nhỏ Nam Bộ yên bình bằng pixel art HD **`2688x810`** (mặc định tại `/`, đồng thời giữ bản cổ điển **`960x540`** tại `/?art=legacy`), lấy cảm hứng từ đời sống sinh viên, quán cà phê vỉa hè và những góc phố quen thuộc.

GitHem không phải công cụ chấm điểm năng suất hay trò chơi cày cuốc. Mục tiêu của dự án là một góc phố tĩnh lặng, ấm áp để ngắm nhìn.

> **Lưu ý dữ liệu (Phase 2.0 - 2.1C):** Khi chưa nhập tên người dùng, GitHem hiển thị bộ dữ liệu minh họa (**Demo Data**). Khi nhập một GitHub username công khai (hoặc mở liên kết `?user=<username>`), ứng dụng gọi Cloudflare Pages Function `GET /api/github/contributions?username=<login>` để lấy dữ liệu đóng góp công khai từ GitHub GraphQL API thông qua biến môi trường `GITHUB_TOKEN` phía server. Nhánh này chưa tự động triển khai lên bản production đang chạy (`https://githem.pages.dev`).
>
> **Kiểm thử mocked E2E vs API thật:** Toàn bộ bài kiểm thử Playwright E2E chạy với `GITHEM_API_TEST_MODE=mock` trên `scripts/serve-static.ts` (vẫn đi qua handler thật `handleGitHubContributionsRequest`, nhưng upstream GraphQL là dữ liệu giả lập). Smoke test trực tiếp tới GitHub API thật trên Cloudflare Pages yêu cầu cấu hình biến môi trường `GITHUB_TOKEN` phía server.
>
> **Tuyên bố miễn trừ trách nhiệm:** GitHem là dự án sáng tạo độc lập và không trực thuộc, không được bảo trợ hay đại diện cho HCMUTE.

## Chế độ hiển thị & tương thích ngược (Phase 2.1C)

- `/` -> Khu phố **HD mặc định (`2688x810`)** với bộ dữ liệu minh họa hoặc `?user=<username>`.
- `/?user=y0unglewis` -> Khu phố HD với dữ liệu đóng góp GitHub công khai.
- `/?art=hd` -> Tương thích ngược tường minh với chế độ HD.
- `/?art=legacy` -> Giữ nguyên bản cổ điển **`960x540`** (gắn nhãn `Legacy 960`).
- **Tách biệt tải tài nguyên:** `paramsHydrated` đảm bảo mỗi phiên chỉ mount đúng một renderer và tải đúng bộ sprite của chế độ đó (**0 request chéo** giữa `/assets/hd-v1/` và `/assets/alley-v1/`).

## Các địa điểm trong khu phố HD mặc định (`2688x810`)

- **Tiệm sách Komorebi (`木漏れ日`)** - Mặt tiền gỗ Nhật, rèm *noren* tím, kệ sách ấm, ghế gỗ đọc sách và khách đeo tai nghe.
- **Tiệm Tạp Hóa (`TẠP HÓA`)** - Mái hiên sọc xanh lá, quầy hàng phong phú, rổ trái cây đỏ.
- **Residence No. 17** - Nhà trọ sinh viên 3 tầng với bàn máy tính, sách tiếng Nhật, đèn bàn sáng ấm và tranh trung tính (không logo hay thú bông hải cẩu).
- **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** - Logo hải cẩu trắng riêng của quán, 1 quầy gỗ duy nhất, cửa cuốn khi vắng, **chủ quán nữ cố định** (tư thế nghỉ tự nhiên không cầm khay khi quán đóng cửa).
- **Xe Bánh Mì (`BÁNH MÌ`)** - Xe bánh mì kính đầy ổ khi mở, hạ tông dịu khi nghỉ.
- **Tiệm Sửa Xe (`SỬA XE`)** - Mái tôn gỉ, bảng dụng cụ, lốp cũ và thợ sửa xe cúi làm việc.
- **Hẻm 18** - Cổng hẻm sâu có đèn treo, dây điện thả xuống mặt tiền, chim sẻ đậu dây (`hd_wire_bird`) và bảng thông báo cộng đồng tương tác.
- **Cổng HCMUTE (tái hiện nghệ thuật)** - Cổng trụ kem, bảng xanh `HCMUTE`, cây phượng vĩ đỏ, bốt bảo vệ, sân trường và tòa nhà kính xanh ngọc.
- **Trạm Xe Buýt (`XE BUÝT`)** - Nhà chờ Sài Gòn xanh-vàng, xe buýt thành phố (`204x86`), vạch kẻ vàng và **cô gái trạm xe buýt cố định** (chờ `06:00-17:59`, lên xe lúc chuyển giờ `18:00` rồi rời bến, không phát lại khi tải sau `18:00` hoặc đổi múi giờ).

## Kiến trúc tích hợp GitHub trực tiếp (Phase 2.0)

- **Luồng dữ liệu:**
  `GitHub GraphQL API -> Cloudflare Pages Function (functions/api/github/contributions.ts) -> Chuẩn hóa lịch đóng góp (src/domain/github/normalize.ts) -> ActivityProfile -> Alley Scene Engine -> Canvas 2D Renderer`
- **Điểm cuối API cùng origin:** `GET /api/github/contributions?username=<login>`
  - Giữ nguyên cấu hình static export của Next.js (`output: "export"`).
  - Xác thực username theo quy tắc GitHub (1-39 ký tự chữ/số/gạch ngang đơn, không ở đầu/cuối), chuẩn hóa chữ thường cho cache key.
  - Gọi cố định `https://api.github.com/graphql` với **timeout dùng chung `8s` cho cả `fetch` lẫn đọc body JSON (`response.json()`)** (tự hủy stream chưa tiêu thụ khi quá hạn hoặc lỗi non-2xx), chỉ yêu cầu: `login`, `name`, `avatarUrl`, `contributionCalendar` (tổng đóng góp và các ngày trong năm qua), `rateLimit`.
  - Checklist kiểm thử API trực tiếp trên preview Cloudflare Pages được ủy quyền: [docs/cloudflare-preview-smoke-test.md](docs/cloudflare-preview-smoke-test.md).
  - Trạng thái phản hồi phân biệt rõ: `ok` (bao gồm cả lịch trống `isEmptyHistory: true`), `invalid_username` (400), `not_found` (404), `rate_limited` (429), `upstream_error` (502/504), `config_unavailable` (503). Không bao giờ biến dữ liệu lỗi thành `0` đóng góp, và không lộ token hay lỗi thô từ upstream.
- **Biến môi trường phía server (không bao giờ đưa xuống client):**
  - `GITHUB_TOKEN`: Personal Access Token quyền tối thiểu phía server (GitHub GraphQL API bắt buộc xác thực ngay cả với dữ liệu công khai).
- **Chính sách cache và giới hạn tần suất:**
  - Thành công (`200`): cache tươi `30 phút` (`s-maxage=1800`), lưu dự phòng stale tối đa `24 giờ` khi upstream gặp lỗi tạm thời (được gắn nhãn `Stale` rõ ràng trên UI).
  - Không tìm thấy (`404`): negative cache ngắn `5 phút` (`s-maxage=300`).
  - Lỗi tạm thời / thiếu cấu hình: `Cache-Control: no-store`.
  - Gộp request trùng lặp đang chạy (`InFlightCoalescer`) và giới hạn burst (`20` cache miss/IP/phút) **trong phạm vi từng isolate**. **Giới hạn nền tảng:** `caches.default` và bộ giới hạn trong bộ nhớ chỉ áp dụng cục bộ theo từng datacenter/isolate của Cloudflare, không phải rate limiting hay cache đồng bộ toàn cầu.
- **Giới hạn dữ liệu GitHub công khai:**
  - Chỉ phản ánh **contributions công khai** (không phải commit count, không gồm repo private, không có thời lượng code hay timestamp từng commit).
  - Giữ nguyên ngày gốc của GitHub contribution calendar; múi giờ thiết bị/người dùng chỉ dùng cho ánh sáng theo giờ và biến thể ngày (`dailyEnvSeed`).
- **Quy tắc ánh xạ hoạt động -> khu phố (`DEFAULT_ACTIVITY_THRESHOLDS`):**

| Tier | Đóng góp 14 ngày gần nhất | Chuỗi hiện tại >= 14 ngày | Cà Phê Hẻm & Ghế | Xe đỗ lề | Khách NPC & SV HCMUTE | Giao thông | Residence 17 (Dusk/Night) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `quiet` | `0` | Không | Đóng cửa, ghế xếp gọn | 1 xe đạp | 2 khách dạo, 0 SV (thú cưng vẫn hoạt động) | 1 | Tắt đèn |
| `low` | `1-12` | +1 khách, đèn/hoa chuỗi | 2 cụm bàn, 1-2 khách ngồi | 2 xe | 4 khách (`5` nếu streak >= 14d), 1 SV | 1 | Sáng đèn |
| `medium` | `13-35` | +1 khách, đèn/hoa chuỗi | 3 cụm bàn, 3-4 khách ngồi | 4 xe | 7 khách (`8` nếu streak >= 14d), 2 SV | 2 | Sáng đèn |
| `high` | `36+` (bão hòa) | Đèn/hoa chuỗi | 5 cụm bàn, tối đa 7 khách ngồi | 6 xe | 10 khách (`11` nếu streak >= 14d), 3 SV | 3 | Sáng đèn |
| `unavailable` | `null` | Không | Quán mở hờ, 2 bàn trống | 1 xe đạp | 5 khách, 2 SV (trạng thái chờ trung tính) | 2 | Tắt đèn |

- **Chế độ Demo vs Live:** Không có `?user=` -> hiển thị nhãn `Demo Data` và nút `Scenarios`. Khi tải dữ liệu GitHub thật -> ẩn `Demo Data` và `Scenarios`, hiện `@username`, các chỉ số đóng góp thực tế (`14d Contribs`, `Past Year`, `Streak`, `Best`), thời gian cập nhật, nút `Copy Link`, `Refresh` và nút `Demo` để quay lại. Khi gặp lỗi tạm thời (mạng, 429, 502, JSON lỗi), banner hiển thị nút `Retry` trực tiếp ngay cạnh thông báo lỗi.
- **Ghi nhận tác giả:** Badge nhỏ gọn `GitHem - Crafted by Lewis (@y0unglewis)` ở góc trái trên (ẩn được trong `Info -> Settings` và tự ẩn ở Focus Mode), cùng liên kết GitHub trong `InfoPanel` và `NoticeboardPanel`.

## Kiến trúc nền tảng đã triển khai (Phase 1.4 - 2.0)

- **Ánh sáng tự động theo giờ địa phương (`src/domain/time/local-time.ts`):**
  - Module thuần TypeScript dùng native `Intl.DateTimeFormat`, hỗ trợ múi giờ thiết bị mặc định, múi giờ IANA tùy chọn, đồng hồ có thể chèn cho kiểm thử, xử lý DST, múi giờ lệch nửa giờ (`+05:30`) và phần tư giờ (`+05:45`).
  - 4 giai đoạn ánh sáng nghệ thuật (không phải tính toán thiên văn): `Dawn` (`05:00-06:59`), `Day` (`07:00-16:59`), `Dusk` (`17:00-18:59`), `Night` (`19:00-04:59`).
  - Đã bỏ nút đổi Day/Night thủ công khỏi giao diện người dùng bình thường; thay bằng huy hiệu giờ và giai đoạn ánh sáng chỉ đọc (ví dụ `17h · Dusk`) trên thanh HUD trên cùng để không gợi ý sai là đồng hồ cập nhật từng phút, kèm mục **Local Hour & Timezone** trong panel `Info` (lưu cục bộ, fallback an toàn khi `localStorage` lỗi hoặc múi giờ không hợp lệ).
  - Tự lên lịch đúng mốc đổi giờ tiếp theo bằng `setTimeout` (không polling liên tục mỗi giây/phút), đồng thời cập nhật lại khi tab hiển thị trở lại (`visibilitychange`) hoặc cửa sổ lấy lại focus (`focus`).
  - Chuyển giai đoạn ánh sáng giữ nguyên trạng thái mô phỏng NPC, giao thông, thú cưng, `elapsedMs`, seed ngày, camera, zoom và Focus Mode.
- **Biến thể ngẫu nhiên xác định theo ngày (`calendarDate`):**
  - Ngày lịch (`YYYY-MM-DD`) được suy ra theo múi giờ đã chọn; giờ hiện tại không bao giờ tham gia vào seed hàng ngày.
  - Đổi giờ trong cùng ngày giữ nguyên seed; qua nửa đêm hoặc đổi múi giờ vượt ranh giới ngày sẽ tạo biến thể ngày mới mà không dịch chuyển địa điểm cố định.
- **Củng cố trước Alpha (Pre-alpha hardening):**
  - Kiểm tra tham số preview (`fixture`, `focus`, `time`, `tz`, `freezeClock`) an toàn bằng `Object.prototype.hasOwnProperty.call` và regex ISO-8601 nghiêm ngặt trong `src/domain/preview-params.ts` (loại bỏ `constructor`, `toString`, `__proto__`).
  - Chính sách cache an toàn trong `public/_headers`: bỏ `immutable` khỏi đường dẫn sprite ổn định `/assets/alley-v1/*` (`max-age=3600, must-revalidate`) và giữ `immutable` cho `/_next/static/*`.
  - Tăng cường kiểm thử khoảng sáng làn xe (`validateTrafficLaneClearance`), chuyển động/hoạt ảnh thú cưng, sinh NPC, trả chỗ ngồi khi rời đi, và vẽ NPC đang đi bộ.
- **Kiến trúc tĩnh sẵn sàng cho Cloudflare Pages (`output: "export"`):** Build sinh trực tiếp thư mục `out/` kèm `public/_headers`. Font chữ được đóng gói cục bộ qua `@fontsource` (không phụ thuộc mạng Google Fonts lúc build hay runtime).
- **Hệ thống mô phỏng sinh động (`src/engine/simulation/`):**
  - Tách biệt dữ liệu mô phỏng thuần TypeScript khỏi Canvas/React.
  - NPC di chuyển strictly trên vỉa hè (`y <= 432`), không đi xuống lòng đường xe chạy (`y = 482` hướng tây, `y = 504` hướng đông).
  - Kiểm soát khoảng cách và tốc độ giữa các xe cùng làn (không vượt đè hay xuyên qua nhau).
  - Bước thời gian cố định có giới hạn (`FIXED_STEP_MS = 20ms`, tối đa 5 bước mỗi khung hình), giữ trạng thái liên tục khi đổi giai đoạn ánh sáng.
  - NPC đứng chờ/mua sắm/đứng yên dùng frame `0` (không đi bộ tại chỗ).
  - Chim có cơ chế giữ chỗ đậu riêng biệt (không đậu trùng điểm).
  - Mèo, chó vàng và chim luôn sống động kể cả ở kịch bản không có đóng góp (`no-activity`).
- **Tải tài nguyên và chẩn đoán an toàn:** Trạng thái `loading` / `ready` / `error` rõ ràng, không báo `ready` giả khi lỗi ảnh PNG, hỗ trợ nút `Retry`, giới hạn `window.__GITHEM_DEBUG__` chỉ cho môi trường không phải production, listener `wheel` dạng `{ passive: false }` không gây cảnh báo console.
- **Khả năng truy cập và di động:** Bỏ `maximumScale: 1` để giữ zoom trình duyệt, hỗ trợ chụm hai ngón pinch-to-zoom, tăng kích thước vùng chạm trên mobile, đóng panel `Scenarios`/`Summary`/`Info`/`Noticeboard` bằng `Escape`, giữ toàn bộ 7 địa điểm không bị cắt ở `1280x800` và không hở khoảng trống dọc ở `768x1024`.
- **Kiểm thử và CI:** Vitest unit tests (bao gồm kiểm thử chống đột biến M1/M2, khoảng sáng làn xe và mô phỏng 120 giây trên cả 6 kịch bản), Playwright E2E chạy trực tiếp trên bản static export `out/` qua `scripts/serve-static.mjs` với đồng hồ ghim cố định để không phụ thuộc múi giờ máy chạy, và GitHub Actions workflow (`.github/workflows/ci.yml`).

## Quyết định kỹ thuật và lộ trình

- **Quyết định kỹ thuật:** Native Canvas 2D + `WorldRenderCache` lưu nền tĩnh; font chữ tự lưu trữ SIL OFL-1.1; seed biến thể hàng ngày tách biệt bố cục cố định (`src/engine/seed.ts`); ảnh snapshot visual regression chỉ chụp `<canvas>` với thời gian ghim cố định (`?freezeClock=1&time=...&tz=UTC`).
- **Chưa triển khai / trì hoãn:** Xác thực/GitHub OAuth, cơ sở dữ liệu người dùng, nhật ký lịch sử đầy đủ (Phase 2.2+), thời tiết, lễ hội, âm thanh, widget di động, xuất ảnh PNG/README, bảng xếp hạng/gamification, thêm `LICENSE` và triển khai production cho nhánh HD Phase 2.1C.

## Quản lý bản quyền, font và tài sản

- **Font chữ (đã xác định giấy phép):**
  - `@fontsource/be-vietnam-pro` (SIL OFL-1.1)
  - `@fontsource/newsreader` (SIL OFL-1.1)
  - `@fontsource/jetbrains-mono` (SIL OFL-1.1)
- **Tài sản hình ảnh:**
  - 8 sprite sheet HD dạng **8-bit indexed palette PNG không mất dữ liệu** (`public/assets/hd-v1/`, tổng `908,498 bytes` / `887.2 KB`, giảm `64.0%` so với bản RGBA `2,520,636 bytes` và đã kiểm chứng khớp bit-exact `100%` RGBA khi đóng gói). Tải ưu tiên khu vực quán café và chờ `img.decode()` trước khi vẽ.
  - 11 sprite sheet PNG gốc của chế độ cổ điển (`public/assets/alley-v1/`, tổng `36,886 bytes` / `36.02 KB`) do dự án tự sinh bằng mã nguồn TypeScript (`scripts/pixel-art/`).
  - **Hạng mục bản quyền chưa giải quyết:** Bản pixel art chân dung Rosé (`drawRosePortrait` trong `scripts/pixel-art/neighborhood-buildings-sheet.ts`) là tác phẩm chuyển thể pixel art từ ảnh tham chiếu do chủ sở hữu cung cấp (không phải nhân vật hư cấu) và chưa có xác nhận quyền phân phối công khai.
    - Bản build công khai mặc định **không** vẽ chân dung này và thay bằng tranh hoàng hôn tối giản trung tính (`drawNeutralArtPoster`). Chỉ bật cục bộ khi đặt `GITHEM_INCLUDE_PERSONAL_PORTRAIT=1`.
    - **Lưu ý minh bạch lịch sử Git:** Ảnh `neighborhood-buildings-sheet.png` ở commit trước đó (`3d63130` trên nhánh `feat/phase-1.2-personal-landmarks` / PR #2) vẫn có mặt trong lịch sử Git. Việc thay thế trong bản build mới không xóa bỏ lịch sử Git trước đó. Dự án không tự ý viết lại lịch sử Git.
- **Đề xuất định hướng giấy phép (chờ chủ sở hữu phê duyệt, chưa tạo tệp `LICENSE`):**
  - `MIT` cho mã nguồn gốc.
  - Điều khoản riêng cho tác phẩm pixel art gốc.
  - Giữ nguyên giấy phép gốc cho tài nguyên và thư viện bên thứ ba.

## Chạy cục bộ và kiểm thử

```bash
pnpm install --frozen-lockfile
pnpm run assets:build   # Sinh bộ 11 sprite sheet PNG (fallback trung tính công khai)
pnpm run dev            # Máy chủ phát triển cục bộ

pnpm run lint
pnpm run typecheck
pnpm run test:unit
pnpm run build          # Xuất static export ra thư mục out/
pnpm run test:e2e       # Kiểm thử Playwright trực tiếp trên out/ + API handler mock qua scripts/serve-static.ts
```

## Ghi nhận

- Ý tưởng tiền thân: [GitGarden](https://github.com/y0unglewis/gitgarden)
- Tác giả: [Lewis](https://github.com/y0unglewis)
