# GitHem Phase 2.1C - Hướng dẫn định hướng mỹ thuật HD (mặc định tại `/`)

Tài liệu này mô tả chuẩn mỹ thuật pixel art HD phong cách anime cho khu phố Việt Nam mở rộng **GitHem HD** (mặc định tại `/`, tương thích ngược `/?art=hd`). Bản cổ điển `960x540` vẫn được giữ nguyên ổn định tại `/?art=legacy` cùng toàn bộ 8 baseline `phase14-*.png`.

## 1. Độ phân giải, phối cảnh và hệ tọa độ

- **Độ phân giải logic:** `2688x810` pixel (giữ nguyên tỷ lệ nhân vật anime ~`84-96px`, không ép nhà phố hay thu nhỏ nhân vật).
- **Phối cảnh:** **Elevated front-oblique 2.5D** (chính diện hơi nghiêng từ trên xuống).
- **Phân vùng tọa độ Y (`2688x810`):**
  - Bầu trời & đường chân trời: `y = 0..514` (`drawDistantCitySilhouette` + `hd_skyline_strip` lật nối liền mạch trên toàn `2688px`, tường hẻm khuất bóng `y = 506..562`).
  - Chân tường 9 công trình độc bản: `y = 562` (`HD_BUILDING_LINE_Y = 562`).
  - Vỉa hè gạch terrazzo hồng-nâu Sài Gòn (`y = 562..660`, `HD_SIDEWALK_MAX_Y = 660`):
    - Tầng đạo cụ, xe đậu (bao gồm scooter màu xanh bạc hà `hd_parked_scooter_mint`), chậu cây nối mí tường & sinh hoạt đường phố: `y = 572..606`.
    - Tầng bàn ghế café & thú cưng nghỉ ngơi (`HD_TABLE_SLOTS`, chó ngủ): `y = 614..626`.
    - Hành lang người đi bộ thông thoáng (`HD_WALKER_LANE_Y`): hướng tây `y = 642`, hướng đông `y = 648`.
  - Bó vỉa đá & cống thoát nước: `y = 660..682` (`HD_CURB_TOP_Y = 660`).
  - Lòng đường nhựa (`HD_ROADWAY_MIN_Y = 682..810`):
    - Vùng dừng xe buýt (`HD_BUS_BAY_LANE`): `y = 746`, `stopX = 2448` (vạch kẻ vàng `hd_bus_bay_marking`, biên trên `664 > HD_SIDEWALK_MAX_Y`).
    - Làn xe máy hướng tây (`HD_ROAD_LANES.west`): `y = 762` (tự động nhường đường khi xe buýt vào trạm).
    - Làn xe máy hướng đông (`HD_ROAD_LANES.east`): `y = 796`.
  - Lan can sắt tiền cảnh (`hd_fg_railing`) chạy liền mạch ở mép dưới lòng đường, kết hợp thảm cây chuối & hoa dâm bụt hai góc.
- **Mở rộng toàn màn hình (`blitHdWorldToViewport`):** Chế độ Fit không còn viền đen/đơn sắc ở trên và dưới; bầu trời phía trên nối liền bằng gradient, mây anime/sao (không nhân đôi mặt trăng), và phần tiền cảnh phía dưới nối tiếp vỉa đá lát mạch chìm cùng góc cây cảnh.

## 2. 9 địa điểm độc bản trong khu phố HD

| Thứ tự | Địa điểm | Tọa độ X | Điểm nhấn |
| --- | --- | ---: | --- |
| 1 | **Komorebi (`木漏れ日`)** | `166` | Mặt tiền gỗ Nhật, rèm noren tím, kệ sách ấm, ghế đọc sách & khách đeo tai nghe |
| 2 | **Tiệm Tạp Hóa (`TẠP HÓA`)** | `434` | Mái hiên sọc xanh lá, quầy hàng phong phú, rổ trái cây đỏ |
| 3 | **Residence No. 17 (`17`)** | `698` | Nhà trọ sinh viên 3 tầng, bàn máy tính/sách Nhật/đèn bàn sáng ấm, tranh trung tính (không logo hải cẩu) |
| 4 | **Cà Phê Hẻm (`CÀ PHÊ HẺM`)** | `1020` | Logo hải cẩu trắng riêng của quán, 1 quầy gỗ duy nhất, cửa cuốn khi vắng, **chủ quán nữ cố định** |
| 5 | **Xe Bánh Mì (`BÁNH MÌ`)** | `1264` | Xe bánh mì kính đầy ổ khi mở, hạ tông dịu khi nghỉ |
| 6 | **Tiệm Sửa Xe (`SỬA XE`)** | `1432` | Mái tôn gỉ, bảng dụng cụ, lốp cũ, tường trái đã xóa sạch bảng nhầm `NHÀ TRỌ 17`, thợ sửa xe cúi làm việc |
| 7 | **Hẻm 18 (`HẺM 18`)** | `1660` | Cổng hẻm sâu có đèn treo, dây điện thả xuống mặt tiền, chim sẻ đậu dây (`hd_wire_bird`), bảng thông báo cộng đồng (`x = 1716`) |
| 8 | **Cổng HCMUTE (`HCMUTE`)** | `2008` | Cổng trụ kem, bảng xanh, cây phượng vĩ đỏ tán tự nhiên, bốt bảo vệ, sân trường & tòa nhà kính xanh ngọc |
| 9 | **Trạm Xe Buýt (`XE BUÝT`)** | `2448` | Nhà chờ Sài Gòn xanh-vàng (`hd_bldg_bus_shelter`, `238x150`) & xe buýt thành phố (`hd_city_bus_closed` / `open`, `204x86`) nâng cấp sang phong cách pixel art đồng bộ cùng 5 công trình gốc |

*Tuyên bố độc lập:* Hình ảnh lấy cảm hứng từ HCMUTE chỉ mang tính nghệ thuật cá nhân; GitHem là dự án độc lập, không trực thuộc hay đại diện cho nhà trường.

## 3. Cư dân cố định (`src/hd/hd-residents.ts`) & ổn định lịch trình

- **Chủ quán nữ Cà Phê Hẻm (`resident_cafe_owner`):** Tóc nâu đen qua vai, áo sọc ngang kem-navy, quần short ngang gối, giày sneaker trắng. Hiện diện trong `06:00-22:59` độc lập với contribution. Ở trạng thái quán đóng cửa (`quiet`), cô dùng tư thế nghỉ tự nhiên `hd_owner_idle` (tay thả lỏng không cầm khay, ghép chính xác từ phần thân trên của `owner_walk_raw` và chân đứng của `owner_serve_raw`).
- **Cô gái trạm xe buýt (`resident_bus_stop_girl`):** Nhân vật hư cấu trung tính (ngồi đúng giữa ghế gỗ tại `benchSeatX = 2436, benchSeatY = 572`, chân chạm vỉa hè `598`).
  - Phân biệt rõ 4 lý do chuyển thời gian (`HdTimeTransitionReason`): `initial_load`, `hourly_tick`, `timezone_change`, `visibility_resume`.
  - **Không bao giờ** xóa `departedForDate` khi lùi giờ trên cùng ngày và cùng múi giờ -> chống phát lại cảnh lên xe trùng lặp.
  - Đổi múi giờ thủ công hoặc mở lại tab sau `18:00` luôn đối soát thẳng sang trạng thái vắng mặt, không phát lại xe buýt giả.
  - Chuyển giờ tự nhiên `17:59 -> 18:00` (`hourly_tick`, tắt reduced-motion): `bus_arriving` -> dừng đúng vạch (`stopX = 2448`) -> `boarding` (mở cửa, cô `rising` `260ms` rồi đi bộ quay mặt trái `flipX` đến cửa trước `boardX = 2373, boardY = 656`) -> `doors_closing` (`340ms`, đóng cửa) -> `bus_departing` -> `inactive`.
- **Đa dạng trang phục & đời thường:** 10 mẫu walker (7 sinh viên + 3 địa phương), cờ tướng, trà đá đọc báo, điếu cày người lớn tách biệt khu trường học, thợ sửa xe, 2 mèo & 2 chó.

## 4. Quy trình đóng gói tài sản tái lập

1. Chuẩn bị **10 bản gốc nền chroma `#00FF00`** ngoài kho mã nguồn (không commit ảnh `.jpg` thô):
   - Phase 2.1A.1: `skyline_and_flanks_1798551223233.jpg`, `cafe_facade_open_1798551224617.jpg`, `cafe_props_street_1798551223500.jpg`, `anime_characters_v3_1798551471481.jpg`
   - Phase 2.1B: `saigon_buildings_plate_01_1798556383833.jpg`, `vietnam_street_assets_plate_01_1798556377750.jpg`, `vn_cafe_bus_sprites_sheet_1798556379284.jpg`, `vietnamese_walking_sprites_sheet_1798556375361.jpg`, `vietnamese_street_vignettes_sheet_1798556375975.jpg`
   - Phase 2.1B.1: `saigon_bus_shelter_and_bus_plate_1798560343417.jpg`
2. Đặt `GITHEM_HD_PLATES_DIR` trỏ đến thư mục chứa 10 tệp trên.
3. Chạy `py scripts/hd-pixel-art/pack_hd_sheets.py` để xuất **8 sheet 8-bit indexed palette PNG không mất dữ liệu** vào `public/assets/hd-v1/` (tổng `908,498 bytes` / ~`887.2 KB`, giảm `64.0%` so với bản RGBA `2,461.6 KB`, kiểm chứng bit-exact `100%` RGBA) và cập nhật `scripts/hd-pixel-art/hd-manifest.json`.
   *(Ghi chú: Tải ưu tiên café trước qua `LOAD_PRIORITY_ORDER` + `img.decode()` trong `src/hd/hd-loader.ts`; cold-load thực tế chỉ `8` request / `889.5 KB`, `0` request chéo sang `alley-v1`.)*

## 5. Ánh sáng 4 khung giờ, culling & điều hướng

- Static base, dây điện, `lightMapCanvas` và `gradeCanvas` (`2688x810`) được cache offscreen và cắt vẽ theo lát `visibleRange` đang nhìn thấy.
- `gradeCanvas` giữ vùng trời trên (`y = 0..220`) ở mức trắng trung tính `#ffffff` để khớp hoàn toàn phần trời mở rộng, sau đó chuyển màu có hướng riêng cho Dawn, Day, Dusk và Night (kèm bóng đổ có hướng 2 lớp và đèn pha xe máy/xe buýt `hd_headlight_cone` trộn `screen` lúc Dusk/Night).
- Nút **Spots** (chế độ HD mặc định, đóng được bằng `Escape`) hỗ trợ nhảy nhanh 8 điểm nhấn và deep-link `/?focus=komorebi|grocery|residence17|cafe|repair|hem18|hcmute|busstop`.
- Bộ 8 baseline hồi quy hình ảnh HD đã được commit tại `tests/e2e/hd-preview.spec.ts-snapshots/` (`hd-dawn.png`, `hd-day.png`, `hd-dusk.png`, `hd-night.png`, `hd-cafe-quiet.png`, `hd-cafe-busy.png`, `hd-hcmute-busstop.png`, `hd-mobile-cafe.png`, ngưỡng `maxDiffPixelRatio: 0.002`).
- **Yêu cầu kiến trúc tương lai (M2.2.4):** Thay thế 3 hình chữ nhật foreground cố định (`y=770..810`, `x=0..200`, `x=2480..2688`) trong `HdWorldRenderCache.renderFrame()` bằng biên tính động từ kích thước và anchor của sprite trong `scripts/hd-pixel-art/hd-manifest.json`.
