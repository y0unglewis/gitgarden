# GitHem (`githem`)

> *Every commit tells a story.*
> *Một con hẻm nhỏ, một hành trình lớn.*

GitHem là dự án creative coding tái hiện hoạt động đóng góp GitHub dưới dạng một con hẻm nhỏ Nam Bộ yên bình bằng pixel art `960x540`, lấy cảm hứng từ đời sống sinh viên, quán cà phê vỉa hè và những góc phố quen thuộc.

GitHem không phải công cụ chấm điểm năng suất hay trò chơi cày cuốc. Mục tiêu của dự án là một góc phố tĩnh lặng, ấm áp để ngắm nhìn.

> **Lưu ý dữ liệu demo:** Phiên bản hiện tại (Phase 1.3.1) chỉ sử dụng bộ dữ liệu minh họa (demo fixtures) xác định trước. Chưa tích hợp GitHub API trực tiếp và chưa tự động đồng bộ giờ địa phương.
>
> **Tuyên bố miễn trừ trách nhiệm:** GitHem là dự án sáng tạo độc lập và không trực thuộc, không được bảo trợ hay đại diện cho HCMUTE.

## Các địa điểm trong khu phố (`960x540`)

- **Tiệm sách Komorebi (`木漏れ日`)** - Cửa hàng sách cũ phong cách Nhật bản địa hóa trong hẻm Việt Nam với gỗ tuyết tùng, mái ngói tối, biển hiệu `木漏れ日` bitmap `11x11` rõ nét, rèm *noren* xanh chàm, kệ truyện/manga ngoài trời, chuông gió *furin*, ghế gỗ đọc sách và cây xanh đổ bóng nắng (*komorebi*).
- **Tiệm Tạp Hóa (`TẠP HÓA`)** - Cửa tiệm xanh bụi với kệ hàng, giỏ nhựa treo, thùng nước ngọt, chủ tiệm, khách mua sắm và bốt điện thoại công cộng màu xanh ngọc.
- **Residence No. 17** - Nhà phố gắn biển số `17` với cửa sổ tầng trên nhìn vào phòng học của một sinh viên CNTT ẩn danh (máy tính hiển thị trình soạn code, ánh sáng màn hình dịu, bàn phím cơ, sổ tay, ly cà phê đá, tai nghe, sách lập trình và tiếng Nhật, lịch treo tường, ba lô, cây xanh). Bản build công khai mặc định dùng tranh hoàng hôn tối giản trung tính (`drawNeutralArtPoster`) để tránh rủi ro bản quyền ảnh chân dung.
- **Xe Bánh Mì (`BÁNH MÌ`)** - Xe bánh mì vỉa hè có người bán thao tác và khách đứng chờ mua.
- **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** - Quán cà phê trung tâm với quầy pha phin, barista, ghế nhựa đỏ/xanh, quạt bàn, quạt trần, đồng hồ tường, lịch bloc, bảng menu, ly *cà phê sữa đá* dán nhãn hải cẩu trắng và *trà đá*.
- **Bảng tin khu phố (`BẢNG TIN`)** - Điểm tương tác click trực tiếp trong không gian thế giới (ở mọi mức zoom/pan) hoặc mở bằng nút `Board`. Hỗ trợ quản lý focus bàn phím (focus trap), `Escape` đóng kể cả khi đang nhập liệu và cuộn an toàn trên màn hình di động `375x812`.
- **Tiệm Sửa Xe (`SỬA XE`)** - Tiệm sửa xe tường xanh bạc hà, cửa cuốn mở nửa, thợ sửa xe thao tác với cờ lê, đồ nghề và mũ bảo hiểm.
- **Hẻm 18** - Con hẻm phụ hút sâu theo phối cảnh ba phần tư với dây phơi, đèn tường và mèo mướp nghỉ ngơi.
- **Khuôn viên HCMUTE (tái hiện nghệ thuật)** - Tòa kính xanh ngọc, cột trắng, một biển `HCMUTE` duy nhất trên mặt đứng chính, cổng vòm gắn huy hiệu cách điệu, lối đi mở thấy hàng cây sân trong, chốt bảo vệ kèm barie, bảng tin trường, cột cờ và bãi xe đạp. Trang phục sinh viên lấy cảm hứng từ bảng màu xanh - trắng và không khẳng định là đồng phục chính thức.

## Kiến trúc và tính năng đã triển khai (Phase 1.3.1)

- **Kiến trúc tĩnh sẵn sàng cho Cloudflare Pages (`output: "export"`):** Build sinh trực tiếp thư mục `out/` kèm `public/_headers` (headers bảo mật và CSP). Font chữ được đóng gói cục bộ qua `@fontsource` (không phụ thuộc mạng Google Fonts lúc build hay runtime).
- **Hệ thống mô phỏng sinh động (`src/engine/simulation/`):**
  - Tách biệt dữ liệu mô phỏng thuần TypeScript khỏi Canvas/React.
  - NPC di chuyển strictly trên vỉa hè (`y <= 432`), không đi xuống lòng đường xe chạy (`y = 482` hướng tây, `y = 504` hướng đông).
  - Kiểm soát khoảng cách và tốc độ giữa các xe cùng làn (không vượt đè hay xuyên qua nhau).
  - Bước thời gian cố định có giới hạn (`FIXED_STEP_MS = 20ms`, tối đa 5 bước mỗi khung hình), giữ trạng thái liên tục khi đổi Day/Night.
  - NPC đứng chờ/mua sắm/đứng yên dùng frame `0` (không đi bộ tại chỗ).
  - Chim có cơ chế giữ chỗ đậu riêng biệt (không đậu trùng điểm).
  - Mèo, chó vàng và chim luôn sống động kể cả ở kịch bản không có đóng góp (`no-activity`).
- **Tải tài nguyên và chẩn đoán an toàn:** Trạng thái `loading` / `ready` / `error` rõ ràng, không báo `ready` giả khi lỗi ảnh PNG, hỗ trợ nút `Retry`, giới hạn `window.__GITHEM_DEBUG__` chỉ cho môi trường không phải production, listener `wheel` dạng `{ passive: false }` không gây cảnh báo console.
- **Khả năng truy cập và di động:** Bỏ `maximumScale: 1` để giữ zoom trình duyệt, hỗ trợ chụm hai ngón pinch-to-zoom, tăng kích thước vùng chạm trên mobile, đóng panel `Scenarios`/`Summary`/`Info`/`Noticeboard` bằng `Escape`, giữ toàn bộ 7 địa điểm không bị cắt ở `1280x800` và không hở khoảng trống dọc ở `768x1024`.
- **Kiểm thử và CI:** Vitest unit tests (bao gồm kiểm thử chống đột biến M1/M2 và mô phỏng 120 giây trên cả 6 kịch bản), Playwright E2E chạy trực tiếp trên bản static export `out/` qua `scripts/serve-static.mjs`, và GitHub Actions workflow (`.github/workflows/ci.yml`).

## Quyết định kỹ thuật và lộ trình

- **Quyết định kỹ thuật:** Native Canvas 2D + `WorldRenderCache` lưu nền tĩnh; font chữ tự lưu trữ SIL OFL-1.1; seed biến thể hàng ngày tách biệt bố cục cố định (`src/engine/seed.ts`); ảnh snapshot visual regression chỉ chụp `<canvas>` để giảm sai lệch font giữa các hệ điều hành.
- **Chưa triển khai / trì hoãn:** GitHub API trực tiếp, xác thực, cơ sở dữ liệu, trang nhật ký lịch sử đầy đủ, tự động chuyển ánh sáng theo múi giờ (Phase 1.4), thời tiết, lễ hội, âm thanh, widget di động, xuất ảnh PNG/README và triển khai công khai.

## Quản lý bản quyền, font và tài sản

- **Font chữ (đã xác định giấy phép):**
  - `@fontsource/be-vietnam-pro` (SIL OFL-1.1)
  - `@fontsource/newsreader` (SIL OFL-1.1)
  - `@fontsource/jetbrains-mono` (SIL OFL-1.1)
- **Tài sản hình ảnh:**
  - 11 sprite sheet PNG gốc (`public/assets/alley-v1/`, tổng `36,886 bytes` / `36.02 KB`) do dự án tự sinh bằng mã nguồn TypeScript (`scripts/pixel-art/`).
  - **Hạng mục bản quyền chưa giải quyết:** Bản pixel art chân dung Rosé (`drawRosePortrait` trong `scripts/pixel-art/neighborhood-buildings-sheet.ts`) được chuyển thể từ ảnh tham chiếu do chủ sở hữu cung cấp và chưa có xác nhận quyền phân phối công khai.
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
pnpm run test:e2e       # Kiểm thử Playwright trực tiếp trên out/ qua scripts/serve-static.mjs
```

## Ghi nhận

- Ý tưởng tiền thân: [GitGarden](https://github.com/y0unglewis/gitgarden)
- Tác giả: [Lewis](https://github.com/y0unglewis)
