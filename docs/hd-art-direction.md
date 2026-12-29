# GitHem Phase 2.1A - Hướng dẫn định hướng mỹ thuật HD (`?art=hd`)

Tài liệu này mô tả chuẩn mỹ thuật pixel art HD phong cách anime cho bản thử nghiệm **Cà Phê Hẻm HD** (`?art=hd`). Bản mặc định `960x540` (`/`) vẫn được giữ nguyên ổn định cho đến khi chủ sở hữu phê duyệt mở rộng toàn khu phố.

## 1. Độ phân giải, phối cảnh và hệ tọa độ

- **Độ phân giải logic đề xuất & lựa chọn:** `1440x810` pixel (`16:9`, gấp `1.5x` chiều rộng/cao so với `960x540`). Lý do: đủ chi tiết cho mái ngói, hoa giấy, chữ biển hiệu `CÀ PHÊ HẺM`, logo hải cẩu trắng và tỷ lệ nhân vật anime (~`84-96px` cao) mà không vượt quá giới hạn bộ nhớ trên thiết bị di động.
- **Phối cảnh:** **Elevated front-oblique 2.5D** (chính diện hơi nghiêng từ trên xuống), tương thích trực tiếp với mô phỏng Y-sorted và camera hiện có mà không cần chuyển sang isometric hoàn toàn.
- **Phân vùng tọa độ Y (`1440x810`):**
  - Bầu trời & đường chân trời: `y = 0..446`.
  - Dãy nhà phố & **Cà Phê Hẻm** (`x = 720`): chân tường `y = 562`.
  - Vỉa hè gạch terrazzo hồng-nâu Sài Gòn: `y = 562..660` (`HD_SIDEWALK_MAX_Y = 660`). Nhân vật đi bộ và thú cưng chỉ di chuyển trong vùng `y <= 656`.
  - Bó vỉa đá & cống thoát nước: `y = 660..682`.
  - Lòng đường nhựa (`HD_ROADWAY_MIN_Y = 682..810`): xe chạy hướng tây `y = 744`, hướng đông `y = 782`. Mọi phương tiện kèm người lái đều có biên trên (`topY = lane.y - anchorY`) thấp hơn `HD_SIDEWALK_MAX_Y`.
  - Thảm cây tiền cảnh (góc trái/phải dưới): lớp `foreground` (`sortY >= 990`).

## 2. Quy chuẩn thẩm mỹ anime pixel art

- **Mảng pixel có chủ đích:** Không dùng nhiễu ngẫu nhiên hay ô bàn cờ dày đặc; giữ đường viền chọn lọc (selective dark-plum outline `#2d2232`).
- **Bảng màu ấm - lạnh có kiểm soát:** Tường kem vàng rêu phong, ngói đất nung, mái hiên đỏ-kem, hoa giấy hồng tím rực điểm xuyết, bóng đổ tím-xanh dịu thay vì đen thuần.
- **Chiều sâu đa lớp:** Background skyline -> Architecture (open/quiet shutter) -> Y-sorted props/counter/barista/customers/vehicles/animals -> Overhead wires & falling bougainvillea petals -> Foreground tropical foliage -> Cinematic lighting pass.

## 3. Quy trình tạo tài sản lai (modular pipeline)

1. Tạo 4 bản gốc (raw plates) theo đúng concept chuẩn đã duyệt, tách trên nền chroma phẳng `#00FF00`.
2. Chạy `scripts/hd-pixel-art/pack_hd_sheets.py` (Python/Pillow) để:
   - Tách nền bằng border flood-fill + lọc lỗ chroma sáng (giữ nguyên toàn bộ lá cây xanh và mũ bảo hiểm xanh).
   - Loại bỏ hạt bụi viền rời (`strip_tiny_specks`).
   - Sinh trạng thái cửa cuốn đóng (`hd_cafe_facade_quiet`), xe bánh mì nghỉ (`hd_banhmi_cart_closed`), khung hình thở/rung/bước đi tinh tế và tile vỉa hè/đường nhựa liền mạch.
   - Đóng gói 5 PNG tối ưu màu sắc (128 màu/sheet, alpha sắc nét) vào `public/assets/hd-v1/`:
     - `hd-skyline-sheet.png` (`556,500 bytes`)
     - `hd-cafe-arch-sheet.png` (`261,617 bytes`)
     - `hd-props-sheet.png` (`86,026 bytes`)
     - `hd-characters-sheet.png` (`74,469 bytes`)
     - `hd-ground-and-fg-sheet.png` (`64,145 bytes`)
     - **Tổng:** `1,042,757 bytes` (~`1018.3 KB`).

## 4. Ánh sáng điện ảnh 4 giai đoạn

Tách biệt lớp chấm màu môi trường (`multiply` / tint), bóng đổ kiến trúc và nguồn sáng cục bộ (`screen` radial/cone + vệt phản chiếu mặt đường ướt):

- **Dawn (`05-06`):** Chân trời hồng-đào, bóng xanh tím dịu, đèn quán bật nhẹ (`0.36`).
- **Day (`07-16`):** Nắng sáng Sài Gòn tự nhiên, bóng mái hiên và nắng loang qua tán lá trên vỉa hè.
- **Dusk (`17-18`):** Hoàng hôn xanh cổ vịt - tím - san hô - vàng ấm bám sát concept gốc, nội thất quán phát sáng (`0.78`), đèn đường natri và phản chiếu ánh vàng trên mặt đường nhựa.
- **Night (`19-04`):** Bầu trời xanh chàm sâu kèm trăng lưỡi liềm và sao, nội thất/cửa sổ ấm sáng rõ nét, vùng sáng đèn đường và phản chiếu mặt đường (`1.0`).

## 5. Truy cập bản thử nghiệm cục bộ

- Mặc định (ổn định): `http://127.0.0.1:3000/` (`960x540`)
- Bản thử nghiệm HD: `http://127.0.0.1:3000/?art=hd`
- So sánh ánh sáng & kịch bản:
  - `?art=hd&fixture=no-activity&time=2026-05-10T12:00:00Z&tz=UTC`
  - `?art=hd&fixture=high-activity&time=2026-05-10T05:30:00Z&tz=UTC` (Dawn)
  - `?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC` (Day)
  - `?art=hd&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC` (Dusk)
  - `?art=hd&fixture=high-activity&time=2026-05-10T21:00:00Z&tz=UTC` (Night)
  - Kết hợp GitHub live: `?art=hd&user=high-dev`
