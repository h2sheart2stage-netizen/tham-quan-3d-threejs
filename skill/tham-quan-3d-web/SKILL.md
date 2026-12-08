---
name: tham-quan-3d-web
description: Biến một cảnh Blender thành trang web tham quan 3D đi lại được (three.js, WebGL2), chạy trên máy tính và điện thoại, đưa lên GitHub Pages miễn phí. Người xem đi bằng chuột / chạm (không kẹt khi bật bộ gõ tiếng Việt), bay tới các camera đặt sẵn, đổi ngày / đêm. Đạt ~120 khung/giây với cảnh 2,5 triệu tam giác trên Mac M2. Dùng khi người dùng muốn "tham quan 3D", "đi lại trong cảnh trên web", "phối cảnh 3D xem trên trình duyệt / điện thoại", "đưa cảnh Blender lên web", "virtual tour", "3D walkthrough", or to turn a Blender scene into a walkable 3D website.
---

# Tham quan 3D trên web từ cảnh Blender

Skill này đi kèm **mã mẫu đã chạy thật** (thư mục `mau/` cạnh file này). Việc của agent: chép mẫu ra một thư mục dự án,
đọc cảnh Blender của người dùng, viết cấu hình, xuất, chạy, đo, sửa đến khi đạt, rồi (nếu người dùng muốn) đưa lên web.

- Mã này đã chạy thật cho một phối cảnh cổng lễ hội (~2,5 triệu tam giác, 120 khung/giây trên Mac M2 Pro).
- Kho mã: https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs
- Không có `mau/` (chỉ chép mỗi thư mục skill)? Lấy mã bằng `git clone https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs`.

Các bước dưới đây dùng lệnh shell thường, agent nào chạy được lệnh trên máy người dùng cũng làm được. Nếu môi trường
không chạy được Blender / Node / Chrome (ví dụ đang chat trên web), đưa người dùng đúng lệnh để tự chạy rồi gửi lại log.

## Khi nào hợp, khi nào không

- Hợp: phối cảnh kiến trúc, sân khấu, gian hàng, cổng sự kiện, nội thất; khách mở link là xem, không cài gì.
- Không hợp: cảnh hàng chục triệu tam giác hoặc cần chất lượng ánh sáng như render Cycles/Unreal (cân nhắc video render sẵn
  hoặc Unreal Pixel Streaming — tốn tiền thuê máy chủ).
- Mã mẫu coi mặt sân phẳng ở độ cao 0. Cảnh có dốc, bậc thang, nhiều tầng thì phải sửa `diemDat()` và độ cao mắt trong `src/di_chuyen.js`.

## Mã mẫu có gì

```
mau/
  blender/xuat_web.py       xuất cảnh -> public/ (canh.glb Draco, HDR đã xoay khớp, du_lieu.json...). Cấu hình CH ở đầu file
  blender/tao_canh_mau.py   dựng cảnh mẫu nhỏ để thử cả quy trình
  src/cau_hinh.js           MỌI THỨ RIÊNG CỦA CẢNH phía web (chữ, tên điểm nhìn, vùng đi, vật liệu phát sáng, đèn đêm)
  src/main.js               dựng cảnh three.js: ánh sáng, bóng, cây nhiều mức chi tiết, ngày/đêm, vòng lặp
  src/di_chuyen.js          điều khiển chuột / chạm / phím, va chạm hộp, bay tới điểm nhìn (dùng chung, không cần sửa)
  src/anh_hoa.js            ảnh vẽ bằng canvas (trời đêm có sao; bông anh đào của ví dụ cổng)
  kiem/*.mjs                bài thử bằng Chrome thật: do_fps, kiem_dieu_khien, kiem_dien_thoai, do_chuyen_dem
  vi_du_cong/               cấu hình đầy đủ của một cảnh thật (cổng lễ hội): xuat_cau_hinh.py + cau_hinh.js
  dua_len_web.sh            đẩy dist/ lên GitHub Pages
  tham_khao/ (cạnh SKILL.md) doc_canh.py, cau_hinh.md (mọi khoá cấu hình), bai_hoc.md (vì sao làm vậy, số đo)
```

## Quy trình

### 0. Kiểm công cụ

- Blender 4.2 trở lên (đã thử 5.3). macOS: `/Applications/Blender.app/Contents/MacOS/Blender`; Windows:
  `"C:\Program Files\Blender Foundation\Blender 4.x\blender.exe"`; Linux: `blender`. Dưới đây viết tắt là `blender`.
- Node.js 20.19+ hoặc 22.12+ (Vite 8 cần), npm.
- Google Chrome (cho bài thử; biến `CHROME` nếu cài chỗ lạ).
- GitHub CLI `gh` đã `gh auth login` (chỉ khi đưa lên web).

### 1. Tạo thư mục dự án từ mẫu

Chép toàn bộ `mau/` sang thư mục dự án mới (không sửa trong thư mục skill), rồi `npm install` trong đó.
Không đặt file `.blend` của người dùng vào kho nếu kho sẽ công khai (`.gitignore` đã chặn `*.blend`, `public/`).

### 2. Đọc cảnh Blender

```bash
blender -b canh.blend -P <thư mục skill>/tham_khao/doc_canh.py
```

In ra JSON (dòng `DOC_CANH`): collection + số tam giác, bản sao (cây, bụi...), camera, đèn, World, vật liệu có nút thủ tục.
Từ đó quyết định và **báo người dùng ngắn gọn**:

- Collection nào xuất, collection nào bỏ (bản nháp, người 3D quá nặng...).
- Camera nào làm điểm nhìn (nên 3–6 cái, đặt ở tầm mắt 1,6 m, tên dễ hiểu). Chưa có thì đề nghị đặt thêm.
- Ánh sáng: World có HDRI không, có đèn Sun không, đèn đêm nằm đâu.
- Tổng tam giác. Mục tiêu hiển thị cùng lúc dưới ~3 triệu; cây Poly Haven một cây đã hơn 1 triệu mặt -> phải dùng mục `cay` (tỉa lá + 3 mức chi tiết).
- Vật liệu thủ tục (noise, color ramp...) glTF không mang được: xuat_web.py lấy màu Base Color; cần đẹp hơn thì viết hàm `vat_lieu_rieng` dựng lại ảnh (xem `vi_du_cong/xuat_cau_hinh.py`).

### 3. Chuẩn bị cảnh (chỉ khi thiếu; sửa trên BẢN SAO, không lưu đè file gốc)

- **Điểm nhìn**: camera, tên kiểu `CAM_01_ChinhDien`. Nằm trong một collection riêng thì ghi `collection_camera`.
- **HDRI**: World = Environment Texture (+ Mapping nếu xoay). Có thể có Light Path "Is Camera Ray" trộn 2 ảnh (ánh sáng / nền) —
  xuat_web.py tự nhận. Mặt trời: nếu có đèn Sun thì dùng; không thì tự tách mặt trời khỏi HDR thành đèn có bóng.
- **Đèn đêm**: đặt đèn Point / Spot / Area vào collection `DenDem` (tắt render ban ngày cũng được). Tổng nên ≤ 13 đèn: gộp đèn gần nhau
  (`gop_den_m`) hoặc ghi tay trong `src/cau_hinh.js` `DEM.den`.
- **Vật cản**: tự tính — vật chạm đất (đáy < 0,6 m, đỉnh > 0,12 m) thành hộp chữ nhật lấy phần thấp hơn 1,9 m. Sàn phẳng không chặn.
- **Sân rộng** (tuỳ chọn): sân lát gạch to thì cho web tự vẽ một mặt phẳng 320 m dán ảnh lặp (`vat_lieu_san` + bỏ vật sân bằng `bo_vat_ten_chua`).

### 4. Xuất

```bash
blender -b canh.blend -P blender/xuat_web.py                                   # cấu hình mặc định
blender -b canh.blend -P blender/xuat_web.py -- --cau-hinh blender/cau_hinh_xuat.py
```

File cấu hình là Python gán `CAU_HINH = dict(...)` (khoá xem `tham_khao/cau_hinh.md`). Đọc log: `VAT_TINH ... mat`, `GLB canh.glb ... MB`,
`VAT_CAN`, `DIEM_NHIN`, `MAT_TROI`, `DEN_DEM`. Mục tiêu: tổng tệp < ~30 MB (tải ~10 s trên mạng thường), canh.glb < ~15 MB.

### 5. Cấu hình trang: `src/cau_hinh.js`

Chữ trên trang, tên nút điểm nhìn (`TEN_DIEM_NHIN`: tên camera -> chữ), chỗ đứng đầu, vùng được đi, vật liệu phát sáng ngày/đêm
(tên vật liệu trong glb = `W_` + tên Blender), chế độ đêm (`DEM = null` để bỏ). Ví dụ đủ: `vi_du_cong/cau_hinh.js`.

### 6. Chạy thử

`npm run dev` -> http://localhost:5193/ (điện thoại cùng Wi-Fi mở bằng IP máy). Tham số: `?dn=2` (điểm nhìn 2), `?dem`, `?vt=x,y,z,độ_xoay,độ_ngẩng`.

### 7. Đo và thử bằng Chrome thật (bắt buộc trước khi giao)

```bash
node kiem/do_fps.mjs            # khung/giây ngày + đêm ở mọi điểm nhìn, ảnh chụp ở kiem/ket_qua/
node kiem/kiem_dieu_khien.mjs   # 9 mục: phím thật, phím giả của bộ gõ, Cmd+W, bấm sân, kéo nhìn, lăn chuột, vật cản, bay
node kiem/kiem_dien_thoai.mjs   # 4 mục: cần điều khiển, mất lệnh nhả, chạm sân, vuốt nhìn
node kiem/do_chuyen_dem.mjs     # khung dài nhất khi bấm "Ban đêm" lần đầu
```

Không tham số thì tự bật máy chủ tạm; `dist` = thử bản đóng gói; một địa chỉ http(s) = thử trang đang chạy (cả link GitHub Pages). Chrome mở cửa sổ thật (có GPU) vì khung xem nhúng / tab ẩn bị hãm khung hình, số đo sai.
Đạt: ngày ≥ 60 khung/giây (Mac M2 ~120), đêm ≥ 45, điều khiển 9/9, điện thoại 4/4, khung dài nhất khi chuyển đêm < 400 ms.
**Xem ảnh trong `kiem/ket_qua/`**: hướng HDRI, mặt trời, bóng, vật liệu, đèn đêm có giống render Blender không.

### 8. Chậm thì làm theo thứ tự

1. Đếm đèn ban đêm (mỗi đèn tính trên mọi điểm ảnh: 17 đèn còn 8 khung/giây, 13 đèn ~80). Gộp đèn, bỏ RectAreaLight.
2. Cây / bụi nặng: mục `cay`, `bui` (tỉa đảo lá, 3 mức chi tiết, bộ riêng chỉ để đổ bóng).
3. `giam_mat` cho vật nhiều mặt mà nhìn xa (cành cây...).
4. Ảnh: `co_anh` 1024 là đủ cho hầu hết vật liệu.
5. Trang đã tự hạ độ phân giải khi dưới ~34 khung/giây; nếu vẫn chậm, hạ `PR_MAX` trong main.js.

### 9. Đóng gói, đưa lên web

```bash
npm run build                 # -> dist/ (cần máy chủ tĩnh; mở thẳng file:// không chạy)
./dua_len_web.sh ten-kho      # tạo kho CÔNG KHAI + bật GitHub Pages, đẩy đè một bản duy nhất
```

**Hỏi người dùng trước khi chạy `dua_len_web.sh`**: nó công khai trang (ai có link cũng xem; thẻ noindex chỉ giữ Google không liệt kê).
Báo lại link `https://<tài-khoản>.github.io/ten-kho/` (cập nhật sau ~1 phút). Thiết kế đổi: xuất lại -> build -> chạy lại script.

## Bài học phải nhớ (chi tiết và số đo: `tham_khao/bai_hoc.md`)

- **Bộ gõ tiếng Việt (Telex/VNI qua EVKey, Unikey, OpenKey) làm kẹt W A S D**: bộ gõ chặn phím rồi gửi ký tự giả, lệnh nhả có thể đến trước lệnh bấm
  -> "bấm một cái tự chạy". Vì vậy điều khiển chính là chuột / chạm (kéo để nhìn, bấm sân để đi tới, lăn để tiến lùi); phím vẫn nhận
  nhưng phím giả (`e.key` không khớp `e.code`) chỉ giữ 0,55 s. Đừng "sửa" về khoá chuột + W A S D kiểu game.
- **Dựng sẵn shader đêm sau màn chờ**: thêm đèn làm three dịch lại shader mọi vật liệu -> bấm "Ban đêm" lần đầu đứng hình 2–3 s.
  `datDem(true); await renderer.compileAsync(); composer.render(); datDem(false); await renderer.compileAsync()` trước `setAnimationLoop`.
- **Đèn là chi phí lớn nhất**: gộp đèn; cây nền ban đêm dùng MeshBasicMaterial màu tối (không nhận đèn).
- **HDRI khớp Blender**: chỉ cần cuộn ảnh theo cột đúng góc Mapping; tách mặt trời thành DirectionalLight (Σ L·dΩ) rồi che chỗ đó trong ảnh.
  Nền trời JPG không qua tone mapping nên nhân sẵn độ phơi sáng.
- **Vùng bóng đi theo người xem, bám lưới texel** (không thì bóng rung khi đi). Cây có bộ riêng chỉ để đổ bóng ở layer 2.
- **Đơn vị đèn**: Blender W -> three cd = W / 4π; đèn vùng -> đèn rọi cùng cường độ đỉnh (W·4 rồi chia 4π = W/π); Sun W/m² = cường độ DirectionalLight.
- **Toạ độ**: Blender (x, y, z) -> three (x, z, -y). Ma trận: C·M·C⁻¹, ghi cột trước.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách sửa |
| --- | --- |
| Trang báo "Chưa có dữ liệu cảnh" | Chưa chạy xuat_web.py, hoặc `--ra` ghi chỗ khác `public/` |
| `Không có vật nào để xuất` | `collection_xuat` sai tên, vật đang tắt render, hoặc nằm trong collection camera/người/DenDem |
| Vật đen hoặc trắng toàn bộ | Vật liệu thủ tục: thêm `vat_lieu_rieng` dựng ảnh; hoặc đổi Base Color |
| Ảnh vân gỗ / gạch sai tỉ lệ | Mapping theo UV nhưng UV không theo mét: thử `uv_hop=True` |
| Trời lệch hướng so với Blender | Nút Mapping kiểu Texture (đảo dấu) hoặc xoay trục X/Y (chỉ hỗ trợ xoay Z) |
| Bóng răng cưa / mất bóng xa | Vùng bóng 60 m quanh người xem (`SR` trong main.js); tăng `SM` nếu máy khoẻ |
| Không đi qua được cửa | Hộp vật cản to hơn lối: đổi tên vật vào `vat_can.bo_ten_bat_dau` hoặc tách vật |
| Bấm sân không đi | Bấm lên trời / xa hơn 30 m / trước khi bấm "Bắt đầu tham quan" |
| Bài thử báo không thấy Chrome | Đặt biến `CHROME=/đường/dẫn/chrome` |
| Vite báo "outside of Vite serving allow list" | `node_modules` là liên kết ra thư mục khác: chạy `npm install` thật trong thư mục dự án |
| Ban đêm `do_fps` báo 1 tam giác | Bình thường: ban đêm vẽ qua hậu kỳ, số đếm là của lượt cuối |
