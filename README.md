# Tham quan 3D trên web từ cảnh Blender (three.js)

Biến một cảnh dựng trong Blender thành trang web mà khách mở link là **đi dạo được trong cảnh**, trên máy tính lẫn điện thoại,
không cài gì. Có ngày / đêm, nút bay tới các góc camera đặt sẵn, va chạm với vật cản. Đưa lên GitHub Pages miễn phí.

**Xem bản chạy thật:** https://h2sheart2stage-netizen.github.io/cong-le-hoi-3d/
(phối cảnh cổng lễ hội; ~2,5 triệu tam giác, 120 khung/giây trên Mac M2 Pro)

| Ban ngày | Ban đêm |
| --- | --- |
| ![Ban ngày](anh/ngay_chinh_dien.jpg) | ![Ban đêm](anh/dem_chinh_dien.jpg) |

Kho này gồm:

- **Mã nguồn có chú thích**: script Blender xuất cảnh, trang web three.js, bài thử tự động bằng Chrome.
- **Cảnh mẫu** dựng bằng script, để thử cả quy trình trong 5 phút khi chưa có cảnh của mình.
- **Ví dụ thật** (`vi_du_cong/`): cấu hình đầy đủ của cảnh cổng ở link trên (file thiết kế cổng không kèm theo).
- **Skill cho Claude / agent AI** (`skill/`): nạp vào là agent biết tự làm lại cả quy trình cho cảnh Blender khác.

## Cần gì

| Phần mềm | Ghi chú |
| --- | --- |
| [Blender](https://www.blender.org/download/) 4.2 trở lên | Đã thử trên 5.3 |
| [Node.js](https://nodejs.org/) 20.19+ hoặc 22.12+ | Kèm npm |
| Google Chrome | Để chạy bài thử trong `kiem/` |
| [GitHub CLI](https://cli.github.com/) (`gh`) | Chỉ khi đưa lên GitHub Pages |

Các lệnh dưới đây gọi Blender là `blender`. Trên Mac, đặt tên tắt một lần trong Terminal:

```bash
alias blender="/Applications/Blender.app/Contents/MacOS/Blender"
```

Trên Windows dùng đường dẫn đầy đủ, ví dụ `"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"`.

## Thử nhanh với cảnh mẫu (5 phút)

```bash
git clone https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs.git
```

```bash
cd tham-quan-3d-threejs
```

```bash
npm install
```

```bash
blender -b --factory-startup -P blender/tao_canh_mau.py -- canh_mau/canh_mau.blend
```

```bash
blender -b canh_mau/canh_mau.blend -P blender/xuat_web.py
```

```bash
npm run dev
```

Mở http://localhost:5193/ : một đình nhỏ, vài cây, ghế, 3 điểm nhìn, có chế độ đêm.

## Làm với cảnh của bạn, từng bước

### Bước 1. Chuẩn bị cảnh trong Blender

Làm trên một **bản sao** của file .blend. Cần:

1. **Camera làm điểm nhìn**: đặt 3–6 camera ở tầm mắt (cao 1,6 m) tại các góc đẹp, đặt tên dễ hiểu (`CAM_01_ChinhDien`...).
   Mỗi camera thành một nút "bay tới" trên trang. Camera đầu tiên (theo tên) là chỗ đứng lúc mở trang.
2. **Ánh sáng trời**: World dùng một ảnh HDRI (Environment Texture, xoay bằng nút Mapping nếu cần).
   Có đèn Sun thì dùng làm mặt trời; không có thì script tự tách mặt trời trong ảnh HDRI thành đèn có bóng.
3. **Vật cản**: không cần làm gì. Vật đứng trên mặt đất (cột, bồn hoa, ghế, gốc cây...) tự thành hộp chặn,
   sàn và lối đi phẳng thì không chặn. Mặt sân coi như phẳng ở độ cao 0.
4. **Đèn ban đêm** (tuỳ chọn): đặt đèn Point / Spot / Area vào collection tên `DenDem`. Nên **dưới 13 đèn** (xem phần Bài học).
5. **Gọn cảnh**: tắt render những thứ không cần lên web. Cảnh nên dưới ~3 triệu tam giác nhìn thấy cùng lúc.

### Bước 2. Xuất cảnh

```bash
blender -b duong/dan/canh.blend -P blender/xuat_web.py
```

Script chạy nền (không mở Blender), không lưu đè file .blend, ghi vào `public/`:
`canh.glb` (vật tĩnh gộp theo vật liệu, nén Draco), `moi_truong.hdr`, `troi.jpg`, `du_lieu.json` (điểm nhìn, mặt trời, vật cản, đèn đêm).

Mặc định xuất mọi vật đang bật render. Muốn chỉnh (chỉ lấy vài collection, bỏ vật, giảm mặt, cây nhiều mức chi tiết...),
viết một file cấu hình nhỏ rồi chạy:

```bash
blender -b duong/dan/canh.blend -P blender/xuat_web.py -- --cau-hinh blender/cau_hinh_cua_toi.py
```

```python
# blender/cau_hinh_cua_toi.py
CAU_HINH = dict(
    collection_xuat=['Nha', 'SanVuon'],      # chỉ xuất 2 collection này
    collection_camera='Camera',              # camera điểm nhìn nằm trong collection này
    giam_mat={'*Cay*': 0.4},                 # vật có tên chứa "Cay" giữ 40% số mặt
)
```

Mọi khoá: [skill/tham-quan-3d-web/tham_khao/cau_hinh.md](skill/tham-quan-3d-web/tham_khao/cau_hinh.md).
Ví dụ đầy đủ (cây tỉa lá, bông vẽ hàng loạt, người ảnh cắt nền, vật liệu dựng lại thành ảnh): [vi_du_cong/xuat_cau_hinh.py](vi_du_cong/xuat_cau_hinh.py).

### Bước 3. Sửa cấu hình trang

Mọi thứ riêng của cảnh phía web nằm trong **một file**: [src/cau_hinh.js](src/cau_hinh.js) —
chữ trên trang, tên nút điểm nhìn, chỗ đứng đầu, vùng được đi, vật liệu phát sáng ngày / đêm, đèn đêm.
Ví dụ của cảnh cổng: [vi_du_cong/cau_hinh.js](vi_du_cong/cau_hinh.js).

### Bước 4. Chạy thử

```bash
npm run dev
```

Mở http://localhost:5193/ . Điện thoại cùng Wi-Fi mở bằng địa chỉ IP của máy (Vite in ra ở dòng "Network").
Tham số tiện thử: `?dn=2` đứng ở điểm nhìn 2, `?dem` bật đêm.

### Bước 5. Kiểm bằng Chrome thật

```bash
node kiem/do_fps.mjs
```

```bash
node kiem/kiem_dieu_khien.mjs
```

```bash
node kiem/kiem_dien_thoai.mjs
```

```bash
node kiem/do_chuyen_dem.mjs
```

Mỗi bài thử tự bật máy chủ tạm, mở Chrome thật (có GPU), in số đo và tự chấm "ĐẠT x/y"; ảnh chụp ở `kiem/ket_qua/`.
Thêm `dist` sau lệnh (vd `node kiem/do_fps.mjs dist`) để thử bản đóng gói ở Bước 6, hoặc một địa chỉ web để thử trang đã đưa lên mạng.
Đo khung hình phải bằng Chrome thật: khung xem nhúng trong app hay tab bị ẩn bị trình duyệt hãm, số đo sai.
Chrome cài chỗ lạ thì đặt biến `CHROME=/duong/dan/chrome`.

### Bước 6. Đóng gói

```bash
npm run build
```

Ra thư mục `dist/` (chép đi đâu cũng chạy, nhưng cần máy chủ web; mở thẳng file `index.html` không chạy được).

### Bước 7. Đưa lên GitHub Pages

```bash
gh auth login
```

```bash
./dua_len_web.sh ten-trang-cua-ban
```

(Windows: chạy trong Git Bash.) Lần đầu script tạo kho **công khai** `ten-trang-cua-ban` và bật GitHub Pages. Trang ở
`https://<tài-khoản>.github.io/ten-trang-cua-ban/`, cập nhật sau khoảng 1 phút.
Sửa cảnh thì xuất lại → `npm run build` → chạy lại script (đẩy đè một bản, kho không phình).
Trang có thẻ `noindex` nên Google không liệt kê; ai có link thì xem được.

## Bài học (rút ra từ cảnh cổng lễ hội)

Chi tiết và số đo: [skill/tham-quan-3d-web/tham_khao/bai_hoc.md](skill/tham-quan-3d-web/tham_khao/bai_hoc.md).

**Cây và số đèn là hai thứ nặng nhất.**
- Một cây Poly Haven hơn 1 triệu mặt. Script tỉa lá: giữ ngẫu nhiên một phần chùm lá rồi phóng to mỗi chùm quanh tâm, tán vẫn kín mà ít mặt hơn hàng chục lần.
  Làm 3 mức chi tiết theo khoảng cách, vẽ hàng loạt (InstancedMesh), chỉ vẽ cây trong khung nhìn, và một bộ cây riêng chỉ để đổ bóng.
- Mỗi đèn điểm / đèn rọi tính trên mọi điểm ảnh. Cảnh cổng ban đêm 17 đèn chỉ được **8 khung/giây**; gộp đèn gần nhau còn 13, bỏ đèn vùng,
  cây nền ban đêm dùng vật liệu không nhận đèn thì lên **~80 khung/giây**.

**Dựng sẵn shader đêm.** Thêm đèn bắt three.js dịch lại shader của mọi vật liệu: lần đầu bấm "Ban đêm" trang đứng hình 2–3 giây.
Trang dựng sẵn cả ngày lẫn đêm sau màn chờ (`renderer.compileAsync`), nên bấm chỉ còn khựng ~0,1 giây.

**Bộ gõ tiếng Việt làm kẹt W A S D.** EVKey, Unikey, OpenKey chặn W A S D (phím Telex) rồi gửi ký tự giả;
lệnh nhả phím có khi đến trước lệnh bấm, thế là "bấm một cái tự chạy". Khách Việt gần như ai cũng bật bộ gõ, nên trang
**điều khiển chính bằng chuột / chạm**: kéo để nhìn, bấm lên mặt sân để đi tới (vòng tròn trắng chỉ chỗ sẽ tới), lăn chuột để tiến / lùi.
Điện thoại: nửa trái là cần điều khiển, nửa phải vuốt để nhìn, chạm sân để đi tới. Phím vẫn dùng được; phím giả của bộ gõ chỉ giữ 0,55 giây rồi tự nhả.

**HDRI khớp Blender.** Ảnh HDRI xoay bằng nút Mapping chỉ cần cuộn ảnh theo cột đúng góc. Mặt trời tách khỏi ảnh thành đèn có bóng,
cường độ tính đúng từ ảnh, nên ánh sáng web gần với render Blender mà không phải chỉnh tay.

## Skill cho Claude và agent AI khác

Skill là một thư mục có `SKILL.md` (hướng dẫn cho AI) + tài liệu tham khảo + toàn bộ mã mẫu.
Nạp vào là agent biết làm lại cả quy trình trên: đọc cảnh Blender, viết cấu hình, xuất, chạy, đo, sửa, đưa lên web.

**Tải:** [tham-quan-3d-web.zip](https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs/releases/latest/download/tham-quan-3d-web.zip)
(trang [Releases](https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs/releases)).

**Claude Code** (máy Mac / Linux): giải nén vào thư mục skill của Claude Code.

```bash
mkdir -p ~/.claude/skills && cd ~/.claude/skills && curl -L -o tq3d.zip https://github.com/h2sheart2stage-netizen/tham-quan-3d-threejs/releases/latest/download/tham-quan-3d-web.zip && unzip -o tq3d.zip && rm tq3d.zip
```

Mở phiên Claude Code mới, rồi nhờ: *"Làm trang tham quan 3D trên web từ file /duong/dan/canh.blend"*.
Đã clone kho thì cũng có thể tự đóng gói: `npm run dong-goi-skill` rồi chép `ban_skill/tham-quan-3d-web` vào `~/.claude/skills/`.

**App Claude (claude.ai, máy tính):** vào phần cài đặt Skills (Settings → Capabilities), tải lên file zip.
Lưu ý: chạy trên web thì Claude không mở được Blender, Chrome trên máy bạn; nó sẽ viết cấu hình và đưa lệnh để bạn tự chạy.

**Agent khác** (Codex, Cursor, Gemini CLI...): nhiều agent đọc được chuẩn `SKILL.md`; chép thư mục vào chỗ agent đó tìm skill.
Không thì chỉ cần nói: *"Đọc tham-quan-3d-web/SKILL.md rồi làm theo cho file canh.blend của tôi"*.

## Cấu trúc thư mục

```
blender/xuat_web.py         xuất cảnh Blender -> public/  (cấu hình mặc định ở đầu file)
blender/tao_canh_mau.py     dựng cảnh mẫu
src/cau_hinh.js             mọi thứ riêng của cảnh phía web
src/main.js                 dựng cảnh three.js: ánh sáng, bóng, cây, ngày/đêm, vòng lặp
src/di_chuyen.js            điều khiển chuột / chạm / phím, va chạm, bay tới điểm nhìn
src/anh_hoa.js              ảnh vẽ bằng canvas (trời đêm; bông anh đào của ví dụ cổng)
index.html                  giao diện (màn tải, màn mở đầu, thanh nút)
kiem/                       bài thử bằng Chrome thật
cong_cu/dong_goi_skill.mjs  đóng gói skill thành thư mục + file zip
dua_len_web.sh              đưa dist/ lên GitHub Pages
vi_du_cong/                 cấu hình của cảnh cổng lễ hội (ví dụ thật)
skill/tham-quan-3d-web/     skill cho Claude / agent (SKILL.md + tham_khao/)
anh/                        ảnh minh hoạ trong README
```

## Giấy phép

Mã nguồn: [MIT](LICENSE) — dùng, sửa, bán đều được, giữ lại dòng bản quyền.
Ảnh minh hoạ trong `anh/` là phối cảnh cổng lễ hội, chỉ để minh hoạ; file thiết kế cổng không nằm trong kho.
Cảnh mẫu dùng ảnh HDRI `forest.exr` có sẵn trong Blender (CC0, Poly Haven), không chép vào kho.
Thư viện: [three.js](https://threejs.org/) r187 (MIT), [Vite](https://vite.dev/) (MIT), [Puppeteer](https://pptr.dev/) (Apache-2.0).
