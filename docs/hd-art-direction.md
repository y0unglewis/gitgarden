# GitHem Phase 2.1A.1 - Hướng dẫn định hướng mỹ thuật HD (`?art=hd`)

Tài liệu này mô tả chuẩn mỹ thuật pixel art HD phong cách anime cho bản thử nghiệm **Cà Phê Hẻm HD** (`?art=hd`). Bản mặc định `960x540` (`/`) vẫn được giữ nguyên ổn định cho đến khi chủ sở hữu phê duyệt mở rộng toàn khu phố.

## 1. Độ phân giải, phối cảnh và hệ tọa độ

- **Độ phân giải logic lựa chọn:** `1440x810` pixel (`16:9`, gấp `1.5x` chiều rộng/cao so với `960x540`). Lý do: đủ chi tiết cho mái ngói, hoa giấy, chữ biển hiệu `CÀ PHÊ HẺM`, logo hải cẩu trắng và tỷ lệ nhân vật anime (`~84-96px` cao) mà vẫn đảm bảo hiệu năng tốt trên thiết bị di động.
- **Phối cảnh:** **Elevated front-oblique 2.5D** (chính diện hơi nghiêng từ trên xuống), tương thích trực tiếp với mô phỏng Y-sorted và camera hiện có mà không cần chuyển sang isometric hoàn toàn.
- **Phân vùng tọa độ Y (`1440x810`):**
  - Bầu trời & đường chân trời: `y = 0..472` (`hd_skyline_strip` đặt tại `y = 472`, có lớp tường hẻm khuất bóng `y = 462..562` giữa các nhà phố).
  - Dãy nhà phố & **Cà Phê Hẻm** (`x = 720`): chân tường `y = 562` (`HD_BUILDING_LINE_Y = 562`).
  - Vỉa hè gạch terrazzo hồng-nâu Sài Gòn (`y = 562..660`, `HD_SIDEWALK_MAX_Y = 660`), phân tầng rõ rệt:
    - Tầng sát hiên & đạo cụ tĩnh (bảng thực đơn, quạt đứng, xe bánh mì, xe máy/xe đạp đậu, mèo đi tuần): `y = 576..606`.
    - Tầng bàn ghế café & thú cưng nghỉ ngơi (`HD_TABLE_SLOTS`, chó ngủ): `y = 614..626`.
    - Hành lang người đi bộ thông thoáng (`HD_WALKER_LANE_Y`): hướng tây `y = 642`, hướng đông `y = 648` (không đè bàn ghế hay đạo cụ).
  - Bó vỉa đá & cống thoát nước: `y = 660..682` (`HD_CURB_TOP_Y = 660`).
  - Lòng đường nhựa (`HD_ROADWAY_MIN_Y = 682..810`): `HD_ROAD_LANES` gồm hướng tây `y = 762` (`west`), hướng đông `y = 796` (`east`). Mọi phương tiện kèm người lái đều có biên trên (`topY = lane.y - anchorY`) lớn hơn `HD_SIDEWALK_MAX_Y` (không lấn vỉa hè).
  - Thảm cây tiền cảnh (góc trái/phải dưới): lớp `foreground` (`sortY >= 990`).

## 2. Quy chuẩn sở hữu chi tiết (Baked vs Runtime Props)

- **Quầy pha chế Cà Phê Hẻm (một quầy duy nhất):** Mặt tiền quầy gỗ được cắt trực tiếp từ `hd_cafe_facade_open` thành `hd_cafe_counter_front` (`146x54`, `anchorX: 73, anchorY: 54`, đặt tại `x = 685, y = 538, sortY = 540`) để che khuất tự nhiên phần thân dưới của chủ quán đứng phía sau (`HD_BARISTA_POS = { x: 682, y: 534 }`). Sprite `hd_cafe_counter` rời cũ đã được loại bỏ khỏi `hd-props-sheet.png`.
- **Ghế nhựa & khách ngồi (`HdSeatSlot[]`):** Sprite khách ngồi (`hd_customer_student_sit`, `hd_customer_hoodie_sit`) đã bao gồm sẵn ghế nhựa đổ bóng chuẩn. Hệ thống chỉ sinh prop ghế rời (`hd_stool_red`, `hd_stool_blue`) cho ghế **đang trống** (`occupied === false`), không bao giờ đặt ghế rời trùng dưới khách đang ngồi.

## 3. Quy chuẩn thẩm mỹ anime pixel art

- **Mảng pixel có chủ đích:** Không dùng nhiễu ngẫu nhiên hay ô bàn cờ dày đặc; giữ đường viền chọn lọc (selective dark-plum outline `#2d2232`).
- **Bảng màu ấm - lạnh có kiểm soát:** Tường kem vàng rêu phong, ngói đất nung, mái hiên đỏ-kem, hoa giấy hồng tím rực điểm xuyết, bóng đổ tím-xanh dịu thay vì đen thuần.
- **Hoạt ảnh khớp 4 khung hình:** Barista rót/lau ly, khách nâng ly/trò chuyện (ghế cố định), nữ sinh chớp mắt/đung đưa tóc, nam sinh và người đi bộ bước 4 nhịp chân, mèo bước xen kẽ bàn chân/vẫy đuôi, xe máy giữ lốp bám mặt đường.
- **Chiều sâu đa lớp:** Background skyline -> Architecture (open/quiet shutter + unified counter mask) -> Y-sorted props/barista/customers/vehicles/animals -> Cached overhead wires & falling bougainvillea petals -> Foreground tropical foliage -> Cached cinematic lightmap pass.

## 4. Quy trình đóng gói tài sản tái lập (Reproducible Asset Pipeline)

1. Chuẩn bị 4 bản gốc (raw plates) nền chroma phẳng `#00FF00` **ngoài kho mã nguồn** (không commit ảnh `.jpg` thô):
   - `skyline_and_flanks_1798551223233.jpg` (`1344x756`)
   - `cafe_facade_open_1798551224617.jpg` (`1024x1024`)
   - `cafe_props_street_1798551223500.jpg` (`1344x756`)
   - `anime_characters_v3_1798551471481.jpg` (`1344x756`)
2. Đặt biến môi trường `GITHEM_HD_PLATES_DIR` trỏ đến thư mục chứa 4 tệp trên (mặc định trỏ đến thư mục artifact cục bộ).
3. Chạy `py scripts/hd-pixel-art/pack_hd_sheets.py` (Python + Pillow) để:
   - Tách nền bằng border flood-fill + lọc lỗ chroma sáng (giữ nguyên lá cây xanh và mũ bảo hiểm xanh).
   - Loại bỏ hạt bụi viền rời (`strip_tiny_specks`).
   - Trích xuất `hd_cafe_counter_front`, sinh cửa cuốn đóng (`hd_cafe_facade_quiet`), xe bánh mì nghỉ (`hd_banhmi_cart_closed`), hoạt ảnh khớp 4 khung hình và tile vỉa hè/đường nhựa liền mạch.
   - Đóng gói 5 PNG tối ưu màu (128 màu/sheet, RGBA 8-bit, alpha sắc nét) vào `public/assets/hd-v1/` và cập nhật `scripts/hd-pixel-art/hd-manifest.json`.
   - Kiểm tra nhanh kích thước: `hd-skyline-sheet.png` (~543 KB), `hd-cafe-arch-sheet.png` (~268 KB), `hd-props-sheet.png` (~76 KB), `hd-characters-sheet.png` (~80 KB), `hd-ground-and-fg-sheet.png` (~63 KB). Tổng: ~`1,029 KB`.

## 5. Ánh sáng điện ảnh 4 giai đoạn (cached lightmap)

Bóng tiếp xúc kiến trúc và nắng loang ban ngày được nướng một lần vào `staticCanvas`. Các nguồn sáng cục bộ (`screen` radial/cone + vệt phản chiếu mặt đường ướt) được nướng một lần vào `lightMapCanvas` (`1440x810`), nên mỗi khung hình chỉ thực hiện một phép blit duy nhất:

- **Dawn (`05-06`):** Chân trời hồng-đào, bóng xanh tím dịu, đèn quán bật nhẹ (`0.36`).
- **Day (`07-16`):** Nắng sáng Sài Gòn tự nhiên, bóng mái hiên và nắng loang qua tán lá trên vỉa hè (0 phép composite toàn màn hình mỗi frame).
- **Dusk (`17-18`):** Hoàng hôn xanh cổ vịt - tím - san hô - vàng ấm bám sát concept gốc, nội thất quán phát sáng (`0.78`), đèn đường natri và phản chiếu ánh vàng trên mặt đường nhựa (`0.92`).
- **Night (`19-04`):** Bầu trời xanh chàm sâu kèm trăng lưỡi liềm và sao, nội thất/cửa sổ ấm sáng rõ nét, vùng sáng đèn đường và phản chiếu mặt đường (`1.0`).

## 6. Truy cập bản thử nghiệm cục bộ

- Mặc định (ổn định): `http://127.0.0.1:3000/` (`960x540`)
- Bản thử nghiệm HD: `http://127.0.0.1:3000/?art=hd`
- So sánh ánh sáng & kịch bản:
  - `?art=hd&freezeClock=1&tz=UTC&fixture=no-activity&time=2026-05-10T12:00:00Z` (Quiet)
  - `?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T05:30:00Z` (Dawn)
  - `?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T12:00:00Z` (Day)
  - `?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z` (Dusk)
  - `?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T21:00:00Z` (Night)
  - Kết hợp GitHub live: `?art=hd&user=high-dev`
