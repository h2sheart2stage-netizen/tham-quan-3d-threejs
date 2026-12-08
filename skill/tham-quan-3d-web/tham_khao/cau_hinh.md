# Mọi khoá cấu hình

## 1. Cấu hình xuất (`blender/xuat_web.py`, file `--cau-hinh`)

File cấu hình là Python, chạy bên trong xuat_web.py (dùng được `ROOT` = thư mục file .blend, `P(tên)` = đường dẫn thư mục tạm,
`load_np`, `save_np`, `resize`, `lin`, `srgb_`, `hexc`, `img_mat`, `np`, `os`). Chỉ cần gán những khoá muốn đổi:

```python
CAU_HINH = dict(collection_xuat=['Nha', 'SanVuon'], collection_camera='Camera')
```

| Khoá | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `collection_xuat` | `[]` | Collection cần xuất (tính cả collection con). `[]` = mọi collection |
| `bo_collection` | `[]` | Collection bỏ hẳn |
| `xuat_ban_sao` | `True` | Xuất bản sao (collection instance, geometry nodes) thành lưới thật. Cây/bụi khai ở `cay`/`bui` luôn đi đường riêng |
| `bo_vat_ten_chua` | `[]` | Bỏ vật có tên chứa một trong các chữ |
| `collection_khong_bong` | `[]` | Vật trong các collection này không đổ bóng (đèn phát sáng...) |
| `giam_mat` | `{}` | `{'*MauTen*': 0.45}`: giữ 45% số mặt (fnmatch, phân biệt hoa thường) |
| `do_sang_ngau_nhien` | `[]` | Vật có tên chứa chữ này sáng/tối lệch ±10% (như Object Random), qua màu đỉnh |
| `uv_hop` | `False` | `True`: mọi vật liệu ảnh lặp (qua Mapping) trải lại UV hộp theo mét. `False`: giữ UV, nhân theo Scale/Location của Mapping (Mapping lấy toạ độ Object/Generated thì vẫn trải UV hộp) |
| `vat_lieu_rieng` | `None` | Hàm `(vật liệu Blender) -> (vật liệu web, cạnh ô mét hoặc None)` hoặc `None` để xuat_web.py tự xử lý |
| `co_anh` | `1024` | Cạnh lớn nhất (điểm ảnh) khi phải dựng lại ảnh vật liệu |
| `vat_can` | xem dưới | Hộp va chạm |
| `cay` | `None` | `dict(mau, vl_la, vl_canh, vl_than, cha, muc?)`: cây mẫu (tên vật), tên 3 vật liệu lá/cành/thân, bản sao có vật chứa tên bắt đầu bằng `cha`. `muc`: 3 bộ (giữ đảo lá, phóng đảo, giữ mặt cành, giữ mặt thân) |
| `bui` | `None` | `dict(mau=[tên...], cha, tia={'tên': (giữ, phóng)}, tia_mac_dinh=(0.66, 1.12))` |
| `bong` | `None` | `dict(bong=[tên lưới bông], canh_roi='tên')`: chỉ cho lưới bông dạng của cảnh cổng (21 đỉnh/bông, 12 đỉnh/cánh) |
| `nguoi` | `None` | `dict(collection, anh)`: người là tấm phẳng XZ có UV vào một ảnh chung (đường dẫn tính từ file .blend) |
| `collection_camera` | `None` | Collection chứa camera điểm nhìn. `None` = mọi camera, xếp theo tên |
| `hdr_anh_sang`, `hdr_nen` | `None` | `None` = đọc World. Hoặc `('đường/dẫn.hdr', góc xoay độ)` |
| `vat_lieu_san` | `None` | Tên vật liệu sân (ảnh lặp qua Mapping): web tự vẽ mặt phẳng lớn dán ảnh này |
| `collection_den_dem` | `'DenDem'` | Đèn trong collection này ghi vào `den_dem` (bật hay tắt render đều lấy) |
| `gop_den_m` | `0` | > 0: gộp đèn cùng loại, cùng màu, cách nhau dưới chừng này mét |

`vat_can` (chỉ cần ghi khoá muốn đổi):

| Khoá | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `day_duoi` | `0.6` | Vật có đáy thấp hơn (m) mới tính là chạm đất |
| `dinh_tren` | `0.12` | ... và đỉnh cao hơn (sàn, thảm, lối đi phẳng không chặn) |
| `cao_than` | `1.9` | Chỉ lấy phần thấp hơn tầm này làm hộp |
| `bo_ten_bat_dau` | `()` | Vật không chặn lối |
| `chi_goc`, `cao_goc` | `[]`, `0.5` | Vật có tên chứa chữ này chỉ chặn ở gốc (cây có cành chìa ra) |
| `gop_ten_bat_dau` | `()` | Các mảnh tên bắt đầu như vầy gộp thành một hộp theo tên bỏ đuôi `_số` |

## 2. Cấu hình trang (`src/cau_hinh.js`)

| Tên | Ý nghĩa |
| --- | --- |
| `CHU` | Chữ trên trang: `tab`, `nho`, `tieuDe`, `phu`, `moDau`, `gocNho`, `gocTen` (gắn vào thẻ `data-chu` trong index.html) |
| `TEN_DIEM_NHIN` | Tên camera -> chữ trên nút. Không có thì hiện tên camera |
| `VI_TRI_DAU` | `[x, y, z]` (three) chỗ đứng lúc mở trang; `null` = điểm nhìn đầu |
| `BIEN` | `[x0, x1, z0, z1]` (three) vùng được đi; `null` = khung xuat_web.py tính (vật tĩnh + camera + người, nới 2 m) |
| `SAN` | `{ canh, tam: [x, z] }` mặt phẳng sân web tự vẽ (khi có `vat_lieu_san`) |
| `VL_CAT_NEN` | Biểu thức tên vật liệu cần alpha test (lá, ảnh người) |
| `VAT_LIEU_SANG` | `[{ khop, anhPhatSang, mau, ngay, dem }]` vật liệu đổi độ phát sáng ngày/đêm. Tên trong glb = `W_` + tên Blender |
| `DEM` | `null` = bỏ chế độ đêm. Hoặc `{ moiTruong: [r,g,b], phoiSang, bloom: { manh, banKinh, nguong }, mauCay: [r,g,b], den }` |
| `DEM.den` | `null` = lấy `den_dem` của du_lieu.json. Hoặc mảng `{ loai: 'roi'|'diem'|'vung', vi_tri, huong, w, mau, goc, mem }` toạ độ Blender, công suất W |

Màu chủ đạo giao diện: biến CSS `--hong` trong index.html.

## 3. `public/du_lieu.json`

| Khoá | Nội dung |
| --- | --- |
| `diem_nhin` | `[{ ten, vi_tri, huong, lens }]` (three) |
| `mat_troi` | `{ huong, chieu_sang: [r,g,b] W/m², do_cao }` |
| `phoi_sang` | 2^exposure của Blender |
| `vat_can` | `[[x0, x1, z0, z1]]` (three) |
| `bien` | `[x0, x1, z0, z1]` |
| `cay`, `bui` | Ma trận 4×4 (cột trước) của từng bản sao |
| `bong` | `{ so_bong, so_canh, so_float: 10 }` (bong.bin: float32, mỗi bông tâm·pháp tuyến·trục x·cỡ) |
| `nguoi` | `[x, y, z, x0, x1, z0, z1, u0, u1, v0, v1]` |
| `san` | `{ o_met, phap_tuyen }` |
| `den_dem` | đèn đêm (định dạng như `DEM.den`) |
| `kich_thuoc` | dung lượng từng tệp (thanh tải chạy đều) |
