# GitHem - Hướng dẫn định hướng mỹ thuật (Phase 1.4)

Tài liệu này mô tả quy ước hình ảnh, tài nguyên và bản quyền cho khu phố pixel art `960x540` của **GitHem**.

## 1. Thương hiệu và biển hiệu văn hóa

- **Thương hiệu chính thức:** `GitHem` (không dấu; mã định danh `githem`).
- **Biển hiệu văn hóa trong cảnh:** Giữ đúng dấu tiếng Việt và chữ Nhật ở các vị trí phù hợp: `CÀ PHÊ HẺM`, `CÀ PHÊ`, `TẠP HÓA`, `SỬA XE`, `BÁNH MÌ`, `HẺM 18`, `木漏れ日` (*Komorebi*), và một biển `HCMUTE` duy nhất trên mặt đứng tòa kính chính.
- **Tuyên bố độc lập:** GitHem là dự án sáng tạo độc lập, không trực thuộc và không được HCMUTE bảo trợ.

## 2. Độ phân giải, phối cảnh và bố cục

- **Thế giới logic:** `960x540` pixel (`16:9`), lưới nền `32x32` (`30x6 = 180` tile, `y = 348..540`).
- **Phân vùng giao thông (sửa lỗi S131-03):**
  - Vỉa hè lát gạch terrazzo (`y = 348..430`): hành lang đi bộ trong (`y = 390`) và hành lang đi bộ ngoài (`y = 426`). Toàn bộ NPC đi bộ chỉ di chuyển trong vùng `y <= 432`.
  - Bó vỉa đá (`y = 430..444`).
  - Lòng đường bê tông (`y = 444..508`): xe đỗ sát lề (`y = 462..464`), làn xe chạy hướng tây (`y = 482`), làn xe chạy hướng đông (`y = 504`).
- **Bố cục ngang (`x = 0..960`):**
  - `0..118`: Tiệm sách **Komorebi (`木漏れ日`)** - biển hiệu chữ Nhật bitmap `11x11` (`木`, `漏`, `れ`, `日`) căn giữa bảng `82x14` để đọc rõ ở cả 1x và zoom lớn.
  - `118..252`: **Tiệm Tạp Hóa (`TẠP HÓA`)** và bốt điện thoại công cộng màu xanh ngọc.
  - `252..344`: **Residence No. 17** - khung tranh `14x17` trên tường mặc định hiển thị tranh hoàng hôn tối giản trung tính (`drawNeutralArtPoster`) trong bản build công khai; hàm `drawRosePortrait` được giữ trong mã nguồn và chỉ bật cục bộ khi đặt `GITHEM_INCLUDE_PERSONAL_PORTRAIT=1`.
  - `344..536`: **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** - quầy cà phê, bảng tin tương tác (`x = 342`), linh vật hải cẩu trắng và ly cà phê sữa đá.
  - `536..654`: **Tiệm Sửa Xe (`SỬA XE`)**.
  - `654..722`: **Hẻm 18**.
  - `722..960`: Khuôn viên **HCMUTE** (tái hiện nghệ thuật).

## 3. Danh mục sprite sheet (`public/assets/alley-v1/`)

1. `ground-tileset.png` (`256x96`) - 24 tile nền `32x32`.
2. `architecture-sheet.png` (`512x288`) - Nhà phố cà phê, biển hiệu, mái hiên, cửa cuốn, bồn nước, cột điện, cửa sổ sáng đèn, đường chân trời.
3. `cafe-props-sheet.png` (`256x160`) - Quầy, bàn ghế, phin, đồ uống, quạt bàn, hơi nóng, vật phẩm chuỗi ngày.
4. `vehicles-sheet.png` (`256x128`) - Xe máy số, tay ga, xe đạp đỗ lề.
5. `characters-sheet.png` (`256x96`) - Bộ nhân vật tĩnh nền tảng ban đầu.
6. `details-sheet.png` (`192x96`) - Mèo ngủ, chậu cây, lịch tường, đèn lồng, bóng đèn, thùng rác.
7. `neighborhood-buildings-sheet.png` (`1024x480`, `11,057 bytes`) - Komorebi (`木漏れ日` `11x11`), `TẠP HÓA`, Residence No. 17 (mặc định dùng poster hoàng hôn trung tính ở bản build công khai), `SỬA XE`, `Hẻm 18`, HCMUTE.
8. `neighborhood-props-sheet.png` (`256x160`) - Xe bánh mì, thùng nước ngọt, giỏ treo, dụng cụ sửa xe, quạt tường, chó vàng, biển hẻm, ăng-ten, bồn cây.
9. `personal-landmarks-sheet.png` (`320x224`) - Cây komorebi, nắng loang, ghế gỗ đọc sách, chuông gió, quạt trần, biển hải cẩu, bảng tin khu phố, cột cờ, bảng tin trường, giá xe đạp, bốt điện thoại, chim dây điện, dây phơi, đồng hồ, ba lô, menu, thùng rác tái chế, mũ bảo hiểm, chồng báo, hộp giao hàng, công tơ điện, ly trà đá, ly cà phê sữa đá nhãn hải cẩu.
10. `living-actors-sheet.png` (`512x320`) - NPC đi bộ 4 frame, NPC làm việc/đứng yên 2 frame, khách uống cà phê, khách đọc sách, thợ sửa xe cúi người, xe chạy 2 frame kèm người lái.
11. `animals-sheet.png` (`256x128`) - Mèo (walk/sit/sleep/stretch 2f), chó vàng (walk/sit/lie 2f), chim (perch/fly 2f), lá rơi (2f).

## 4. Quy ước ánh sáng, mô phỏng và hiển thị

- **Bốn giai đoạn ánh sáng địa phương (Phase 1.4):** Tự động tính từ giờ địa phương theo múi giờ người dùng chọn (giai đoạn nghệ thuật, không phải bình minh/hoàng hôn thiên văn):
  - `Dawn` (`05:00-06:59`): bầu trời hổ phách - hồng dịu, tint ấm nhẹ (`#d9c2b2`), đèn phố/quán dịu `0.42`.
  - `Day` (`07:00-16:59`): ánh sáng ban ngày tự nhiên ấm áp, có nắng loang dưới tán cây Komorebi.
  - `Dusk` (`17:00-18:59`): bầu trời tím - san hô chuyển tối, tint `#a38fa3`, cửa sổ phát sáng `0.72` và đèn phố/quán `0.68`, phòng Residence No. 17 bật đèn khi kịch bản hoạt động.
  - `Night` (`19:00-04:59`): bầu trời xanh chàm tĩnh lặng, tint `#6b7fa8` giữ độ rõ nét của tường/nhân vật/xe, đèn `1.0` và cửa sổ phát sáng toàn phần.
- **Tính liên tục:** Giữ nguyên bố cục, seed ngày và trạng thái mô phỏng khi chuyển đổi giai đoạn ánh sáng (`lightingMode` và giờ trong ngày không tham gia seed).
- **Camera:** Ở màn hình ngang (`aspect >= 1.3`), giữ vừa khung toàn bộ 7 địa điểm không bị cắt (đúng `2x` trên `1920x1080`). Ở máy tính bảng dọc và di động (`aspect < 1.3`), lấp kín chiều cao để không tạo khoảng trống dọc.
- **Visual regression:** Chụp trực tiếp phần tử `<canvas>` (`maxDiffPixelRatio: 0.002`) với `?freezeClock=1&time=...&tz=UTC` để không phụ thuộc múi giờ hay thời gian chạy kiểm thử.

## 5. Tài sản có quyền sử dụng chưa rõ và cảnh báo lịch sử Git

- Các font `@fontsource/be-vietnam-pro`, `@fontsource/newsreader` và `@fontsource/jetbrains-mono` thuộc giấy phép **SIL OFL-1.1**.
- Chân dung Rosé (`drawRosePortrait`) trong mã nguồn có nguồn gốc từ ảnh tham chiếu cá nhân và chưa được xác nhận quyền phân phối công khai. Bản build công khai mặc định đã loại bỏ chân dung này khỏi `neighborhood-buildings-sheet.png`.
- **Cảnh báo:** Tệp `neighborhood-buildings-sheet.png` chứa chân dung đã được commit trước đó (`3d63130`). Dự án không viết lại lịch sử Git; cần quyết định riêng từ chủ sở hữu nếu muốn xử lý lịch sử kho lưu trữ.
