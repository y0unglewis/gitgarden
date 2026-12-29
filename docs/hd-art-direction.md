# GitHem Phase 2.1B - Hướng dẫn định hướng mỹ thuật HD (`?art=hd`)

Tài liệu này mô tả chuẩn mỹ thuật pixel art HD phong cách anime cho khu phố Việt Nam mở rộng **GitHem HD** (`?art=hd`). Bản mặc định `960x540` (`/`) và mọi chức năng GitHub Phase 2.0 vẫn được giữ nguyên ổn định cho đến khi chủ sở hữu phê duyệt chuyển đổi.

## 1. Độ phân giải, phối cảnh và hệ tọa độ

- **Độ phân giải logic:** `2688x810` pixel (mở rộng chiều ngang từ `1440x810`, giữ nguyên `100%` tỷ lệ nhân vật anime ~`84-96px`, không ép nhà phố lại hay thu nhỏ nhân vật).
- **Phối cảnh:** **Elevated front-oblique 2.5D** (chính diện hơi nghiêng từ trên xuống).
- **Phân vùng tọa độ Y (`2688x810`):**
  - Bầu trời & đường chân trời: `y = 0..472` (`hd_skyline_strip` lật nối liền mạch across `2688px`, lớp tường hẻm khuất bóng `y = 462..562`).
  - Chân tường 9 công trình độc bản: `y = 562` (`HD_BUILDING_LINE_Y = 562`).
  - Vỉa hè gạch terrazzo hồng-nâu Sài Gòn (`y = 562..660`, `HD_SIDEWALK_MAX_Y = 660`):
    - Tầng đạo cụ & xe đậu sát tường / cảnh sinh hoạt đường phố: `y = 576..606`.
    - Tầng bàn ghế café & thú cưng nghỉ ngơi (`HD_TABLE_SLOTS`, chó ngủ): `y = 614..626`.
    - Hành lang người đi bộ thông thoáng (`HD_WALKER_LANE_Y`): hướng tây `y = 642`, hướng đông `y = 648`.
  - Bó vỉa đá & cống thoát nước: `y = 660..682` (`HD_CURB_TOP_Y = 660`).
  - Lòng đường nhựa (`HD_ROADWAY_MIN_Y = 682..810`):
    - Vùng dừng xe buýt (`HD_BUS_BAY_LANE`): `y = 746`, `stopX = 2448` (có vạch kẻ vàng `hd_bus_bay_marking`, biên trên `664 > HD_SIDEWALK_MAX_Y`).
    - Làn xe máy hướng tây (`HD_ROAD_LANES.west`): `y = 762` (tự động nhường đường khi xe buýt vào trạm).
    - Làn xe máy hướng đông (`HD_ROAD_LANES.east`): `y = 796`.
  - Thảm cây tiền cảnh: góc trái/phải dưới (`sortY >= 990`).

## 2. 9 địa điểm độc bản trong khu phố HD

| Thứ tự | Địa điểm | Tọa độ X | Điểm nhấn |
| --- | --- | ---: | --- |
| 1 | **Komorebi (`木漏れ日`)** | `166` | Mặt tiền gỗ Nhật, rèm noren tím, kệ sách ấm, ghế đọc sách & khách đeo tai nghe |
| 2 | **Tiệm Tạp Hóa (`TẠP HÓA`)** | `434` | Mái hiên sọc xanh lá, quầy hàng phong phú, rổ trái cây đỏ |
| 3 | **Residence No. 17 (`17`)** | `698` | Nhà trọ sinh viên 3 tầng, bàn máy tính/sách Nhật/đèn bàn sáng ấm, tranh trung tính (không logo hải cẩu) |
| 4 | **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** | `1020` | Logo hải cẩu trắng riêng của quán, 1 quầy gỗ duy nhất, cửa cuốn khi vắng, **chủ quán nữ cố định** |
| 5 | **Xe Bánh Mì (`BÁNH MÌ`)** | `1246` | Xe bánh mì kính đầy ổ khi mở, hạ tông dịu khi nghỉ |
| 6 | **Tiệm Sửa Xe (`SỬA XE`)** | `1412` | Mái tôn gỉ, bảng dụng cụ, lốp cũ, thợ sửa xe đang cúi làm việc |
| 7 | **Hẻm 18 (`HẺM 18`)** | `1660` | Cổng hẻm sâu có đèn treo, dây điện, bảng thông báo cộng đồng tương tác (`x = 1716`) |
| 8 | **Cổng HCMUTE (`HCMUTE`)** | `2008` | Cổng trụ kem, bảng xanh, cây phượng vĩ đỏ, bốt bảo vệ, sân trường & tòa nhà kính xanh ngọc |
| 9 | **Trạm Xe Buýt (`XE BUÝT`)** | `2448` | Nhà chờ Sài Gòn xanh-vàng, bảng tuyến, trụ biển `XE BUÝT`, thùng rác & **cô gái trạm xe buýt cố định** |

*Ghi chú minh bạch:* Do giới hạn quota sinh ảnh tạm thời (HTTP 429), riêng **nhà chờ xe buýt** (`hd_bldg_bus_shelter`), **xe buýt thành phố** (`hd_city_bus_closed` / `open`) và **vạch kẻ vàng trạm buýt** được vẽ thủ công bằng mã pixel art Python/Pillow trong `pack_hd_sheets.py` cùng viền `#2d2232` và bảng màu đồng bộ với 5 plate sinh ảnh.

*Tuyên bố độc lập:* Hình ảnh lấy cảm hứng từ HCMUTE chỉ mang tính nghệ thuật cá nhân; GitHem là dự án độc lập, không trực thuộc hay đại diện cho nhà trường.

## 3. Cư dân cố định (`src/hd/hd-residents.ts`) & trang phục đa dạng

- **Chủ quán nữ Cà Phê Hẻm (`resident_cafe_owner`):** Tóc nâu đen qua vai, áo sọc ngang kem-navy, quần short ngang gối, giày sneaker trắng. Luôn hiện diện trong khung `06:00-22:59` độc lập với số contribution (rót cà phê, lau ly, bưng khay, đi bộ ngắn phía sau quầy; đứng dịu bên cửa cuốn khi quán nghỉ).
- **Cô gái trạm xe buýt (`resident_bus_stop_girl`):** Nhân vật hư cấu trung tính (tóc nâu ngang vai, áo cardigan kem, chân váy xanh đậm, túi tote vải). Độc lập với contribution:
  - Trước `06:00`: vắng mặt.
  - `06:00-17:59`: ngồi trên ghế nhà chờ, luân phiên xem điện thoại và đọc sách.
  - Đúng chuyển giờ `17:59 -> 18:00`: xe buýt thành phố vào trạm (`hd_city_bus_open`), cô đứng dậy đi ra cửa lên xe và xe rời bến.
  - Tải trang sau `18:00`: khởi tạo vắng mặt, **không phát lại** cảnh rời bến hay tạo xe buýt trùng.
- **Đa dạng trang phục:** 10 mẫu walker (7 phong cách sinh viên + 3 cư dân địa phương) phân phối tất định theo `populationSeed` sao cho người đứng cạnh nhau không trùng bộ đồ.
- **Hoạt động đời thường:** 2 cụ chơi cờ tướng (`x = 526`), chú đọc báo uống trà đá (`x = 616`), người lớn ngồi thư thái với điếu cày (đặt riêng xa khu sinh viên/trường học, khói rất nhẹ, không có cơ chế game), thợ sửa xe, nữ sinh đọc sách trước Komorebi, 2 mèo & 2 chó luôn sống động ngay cả khi `0` contribution.

## 4. Quy trình đóng gói tài sản tái lập

1. Chuẩn bị 9 bản gốc nền chroma `#00FF00` **ngoài kho mã nguồn** (không commit ảnh `.jpg` thô):
   - Phase 2.1A.1: `skyline_and_flanks_1798551223233.jpg`, `cafe_facade_open_1798551224617.jpg`, `cafe_props_street_1798551223500.jpg`, `anime_characters_v3_1798551471481.jpg`
   - Phase 2.1B: `saigon_buildings_plate_01_1798556383833.jpg`, `vietnam_street_assets_plate_01_1798556377750.jpg`, `vn_cafe_bus_sprites_sheet_1798556379284.jpg`, `vietnamese_walking_sprites_sheet_1798556375361.jpg`, `vietnamese_street_vignettes_sheet_1798556375975.jpg`
2. Đặt `GITHEM_HD_PLATES_DIR` trỏ đến thư mục chứa 9 tệp trên.
3. Chạy `py scripts/hd-pixel-art/pack_hd_sheets.py` để xuất **8 sheet PNG** vào `public/assets/hd-v1/` (tổng `2,463,183 bytes` / ~`2,405.5 KB`) và cập nhật `scripts/hd-pixel-art/hd-manifest.json`.

## 5. Ánh sáng, culling & điều hướng

- Static base, dây điện và `lightMapCanvas` (`2688x810`) được cache offscreen. Mỗi khung hình chỉ cắt và vẽ đúng lát ngang `visibleRange` đang nhìn thấy trên màn hình (**viewport culling**), giữ tốc độ vẽ ổn định `~60 FPS`.
- Nút **Spots** (chỉ hiện ở `?art=hd`) cho phép nhảy nhanh đến 8 điểm nhấn; hỗ trợ deep-link `?art=hd&focus=komorebi|grocery|residence17|cafe|repair|hem18|hcmute|busstop`.
