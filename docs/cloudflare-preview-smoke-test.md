# Cloudflare Pages Preview - Live GitHub API Smoke-Test Checklist

Tài liệu này dùng để kiểm thử thực tế (live smoke test) endpoint `GET /api/github/contributions?username=<login>` trên một môi trường **Cloudflare Pages Preview được ủy quyền** sau khi chủ sở hữu phê duyệt triển khai.

> **Quan trọng:** Toàn bộ bài kiểm thử Playwright E2E cục bộ và trên CI chạy với `GITHEM_API_TEST_MODE=mock` (`scripts/serve-static.ts`). Không được tuyên bố đã xác minh GitHub API thật dựa trên kết quả mocked E2E.

## 1. Điều kiện tiên quyết

- [ ] Chỉ chạy trên Preview URL được chủ sở hữu cho phép (không tự triển khai hoặc ghi đè production `https://githem.pages.dev`).
- [ ] Biến môi trường secret `GITHUB_TOKEN` (fine-grained hoặc classic PAT quyền đọc công khai tối thiểu) đã được cấu hình trong **Cloudflare Pages -> Settings -> Environment variables (Preview)**.
- [ ] Không bao giờ ghi `GITHUB_TOKEN` vào mã nguồn, `.env` được commit, ảnh chụp màn hình, log CI, hoặc báo cáo.
- [ ] Ghi nhận rõ URL preview, commit SHA được triển khai, thời điểm kiểm thử và người thực hiện.

## 2. Kiểm tra phản hồi API trực tiếp (`curl` hoặc PowerShell)

Thay `<PREVIEW_URL>` bằng URL preview được cấp:

- [ ] **Thành công lần đầu (`200 OK`, cache miss):**
  `GET <PREVIEW_URL>/api/github/contributions?username=y0unglewis`
  - Status `200`, `Content-Type: application/json; charset=utf-8`, `X-Content-Type-Options: nosniff`.
  - Header `X-GitHem-Cache: MISS` và `Cache-Control: public, max-age=300, s-maxage=1800`.
  - Body có `status: "ok"`, `profile.username`, `profile.recentContributionCount`, `profile.totalContributions`, `profile.isEmptyHistory`, `cache.fetchedAt`.
  - Body không chứa token hay chuỗi `Bearer`.
- [ ] **Cache hit không phân biệt hoa/thường (`200 OK`):**
  `GET <PREVIEW_URL>/api/github/contributions?username=Y0ungLewis`
  - Trong vòng 30 phút ở cùng Cloudflare datacenter: `X-GitHem-Cache: HIT`, `cache.hit: true`, `cache.stale: false`.
- [ ] **Username không hợp lệ (`400 Bad Request`):**
  `GET <PREVIEW_URL>/api/github/contributions?username=bad--name`
  - Status `400`, `status: "invalid_username"`, `Cache-Control: no-store`.
- [ ] **Người dùng không tồn tại (`404 Not Found` + negative cache):**
  `GET <PREVIEW_URL>/api/github/contributions?username=githem-definitely-missing-user-99999`
  - Lần 1: status `404`, `status: "not_found"`, `X-GitHem-Cache: MISS`, `Cache-Control: public, max-age=60, s-maxage=300`.
  - Lần 2 (trong vòng 5 phút ở cùng datacenter): `X-GitHem-Cache: HIT`.
- [ ] **Method không được phép (`405 Method Not Allowed`):**
  `POST <PREVIEW_URL>/api/github/contributions?username=y0unglewis`
  - Status `405`, header `Allow: GET`, `Cache-Control: no-store`.
- [ ] **Trạng thái thiếu token (chỉ kiểm tra trên preview chưa cấu hình `GITHUB_TOKEN`, nếu có):**
  - Status `503`, `status: "config_unavailable"`, `Cache-Control: no-store`, không trả lỗi thô hay stack trace.

## 3. Kiểm tra giao diện trình duyệt trên Preview thật

- [ ] Mở `<PREVIEW_URL>/`: mặc định hiển thị khu phố **HD (`2688x810`)** với nhãn `Demo Data` và nút `Scenarios`.
- [ ] Nhập `y0unglewis` và nhấn Enter:
  - Chuyển sang dữ liệu live thật (`@y0unglewis`), ẩn `Demo Data` và `Scenarios`.
  - Hiển thị các chỉ số thực (`14d Contribs`, `Past Year`, `Streak`, `Best`), thời điểm cập nhật, `Copy Link`, `Refresh` và `Demo`.
  - URL cập nhật thành `?user=y0unglewis` và có thể chia sẻ trực tiếp.
- [ ] Tải lại trực tiếp `<PREVIEW_URL>/?user=y0unglewis`: hiển thị đúng người dùng live.
- [ ] Chuyển nhanh giữa 2 username hợp lệ khác nhau: kết quả cuối cùng khớp username nhập sau cùng (request cũ bị hủy/bỏ qua).
- [ ] Nhập username có `0` đóng góp công khai (nếu có tài khoản thử nghiệm): hiển thị trạng thái lịch trống hợp lệ (`isEmptyHistory: true`), không biến thành lỗi hay demo.
- [ ] Mở `<PREVIEW_URL>/?art=legacy`: hiển thị bản cổ điển `960x540` kèm huy hiệu `Legacy 960`.
- [ ] Nút `Retry` hoạt động đúng khi ngắt mạng tạm thời (DevTools Offline -> submit -> bật lại Online -> nhấn `Retry`).

## 4. Kiểm tra bảo mật & headers

- [ ] Kiểm tra DevTools -> Network & Sources: không tìm thấy `GITHUB_TOKEN`, `ghp_`, `github_pat_` trong JS bundle, HTML hoặc response API.
- [ ] Kiểm tra response headers của `/` và `/assets/hd-v1/*`:
  - Có `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`.
  - `/assets/hd-v1/*` và `/assets/alley-v1/*` dùng `Cache-Control: public, max-age=3600, must-revalidate`.
  - `/_next/static/*` dùng `Cache-Control: public, max-age=31536000, immutable`.
- [ ] Kiểm tra response lỗi (`400`, `404`, `429`, `502`, `503`, `504`): không lộ chi tiết nội bộ hoặc lỗi thô từ GitHub GraphQL.

## 5. Giới hạn nền tảng đã biết

- `IsolateRateGuard` (`20` cache miss/IP/phút) và `InFlightCoalescer` chỉ lưu trong bộ nhớ của **từng Cloudflare isolate** riêng lẻ; không đồng bộ toàn cầu giữa nhiều isolate hay datacenter.
- `caches.default` chỉ lưu cache cục bộ trong phạm vi **từng Cloudflare edge datacenter** (PoP). Vì vậy một lượt gọi từ khu vực địa lý khác vẫn có thể là `MISS` và gọi upstream GitHub GraphQL API.
- Timeout phía server (`8s`) áp dụng chung cho cả quá trình kết nối `fetch` lẫn đọc body JSON (`response.json()`), đồng thời hủy stream chưa đọc khi quá hạn hoặc nhận status không phải `2xx`.
