# Bài học kỹ thuật (rút ra khi làm cảnh cổng lễ hội, 12/2026)

Cảnh thật: cổng gỗ nhiều đèn lồng, cây anh đào 61 nghìn bông, 44 cây nền Poly Haven, 142 người ảnh cắt nền, 14 lều.
Bản web: ~2,5 triệu tam giác, 94 lệnh vẽ, 120 khung/giây ban ngày, 64–94 ban đêm (Mac M2 Pro, Chrome, 1440×900 Retina), tải ~9 s, 29 MB.

## Vì sao three.js chạy thẳng trên trình duyệt

Unreal Pixel Streaming đẹp hơn nhưng phải thuê máy chủ GPU theo giờ, và Mac không đóng gói ra Windows được.
three.js: một thư mục tĩnh, đưa lên GitHub Pages miễn phí, điện thoại mở được.

## Xuất từ Blender

- Chạy script nền (`blender -b ... -P`), không làm tay: thiết kế đổi thì chạy lại 15 giây.
- **Gộp lưới theo vật liệu** (trong từng collection) -> ít lệnh vẽ. Cảnh cổng: 796 vật -> 33 lưới.
- **Draco** (mức 6, vị trí 14 bit): canh.glb 5,2 MB thay vì vài chục MB.
- **Vật liệu thủ tục không qua được glTF**: dựng lại thành ảnh (vân gỗ = ảnh PBR × màu nhuộm tuyến tính như Blender; giấy đèn lồng = nền + mặt nạ hoa + nan tre).
  UV chiếu hộp theo mét, mỗi vật lệch UV ngẫu nhiên để vân không lặp. Độ sáng riêng từng thanh (Object Random) đưa vào màu đỉnh.
- Mọi lưới đều có cùng một lớp màu đỉnh trước khi gộp, không thì phần thiếu bị điền màu đen.

## Cây và bụi

- Cây Poly Haven > 1 triệu mặt / cây. **Tỉa lá**: tìm các đảo (chùm lá liền nhau), giữ ngẫu nhiên một phần rồi phóng to mỗi đảo quanh tâm của nó
  -> tán vẫn kín, ít mặt hơn nhiều. 3 mức: giữ 14% / 2,6% / 0,5% đảo lá, phóng 2,3 / 5,2 / 11 lần.
- Vẽ hàng loạt (InstancedMesh) theo mức chi tiết: dưới 15 m mức 0, dưới 36 m mức 1, xa hơn mức 2; chỉ cây trong khung nhìn (Frustum + Sphere).
- **Bộ riêng chỉ để đổ bóng** ở layer 2 (`sun.shadow.camera.layers.enable(2)`), chỉ cây trong vùng bóng, dùng mức 1–2.
- Lá cắt bằng `alphaTest` + `alphaToCoverage` (không dùng trong suốt: khỏi xếp thứ tự vẽ, đỡ lỗi chồng lớp).

## Bông, người

- 61 nghìn bông: không xuất lưới, chỉ xuất 10 số/bông (tâm, pháp tuyến, trục x, cỡ), vẽ hàng loạt một tấm ảnh bông vẽ bằng canvas.
- Người ảnh cắt nền: một InstancedMesh tấm đứng luôn quay về người xem; mỗi người một vùng UV của ảnh chung qua thuộc tính instance (`aUv`),
  cả `customDepthMaterial` để bóng đổ đúng hình người.

## Trời, mặt trời

- Cycles: u = 0,5 − atan2(y, x)/2π; three: u = atan2(z, x)/2π + 0,5. Với Mapping xoay θ quanh z, chỉ cần **cuộn ảnh theo cột** W·θ/2π.
- **Tách mặt trời khỏi HDR** thành DirectionalLight có bóng: cường độ = Σ L·dΩ các điểm ảnh mặt trời (sáng hơn 40 lần trời quanh đó),
  hướng = trung bình có trọng số, rồi che chỗ mặt trời trong ảnh bằng màu trời quanh đó (không thì ánh sáng bị tính hai lần).
- Nền trời là JPG sRGB: three không tone-map nền -> nhân sẵn độ phơi sáng của Blender vào ảnh.
- Tone mapping Neutral, phơi sáng = 2^exposure × 1,1.

## Hiệu năng

- **Mỗi đèn rọi/đèn điểm tính trên mọi điểm ảnh** của mọi vật liệu nhận đèn. Đêm 17 đèn: 8 khung/giây. Gộp còn 13 (8 rọi + 5 điểm), bỏ RectAreaLight,
  cây nền ban đêm dùng MeshBasicMaterial màu gần đen: ~80 khung/giây.
- Bóng: một DirectionalLight, ảnh bóng 4096 (điện thoại 2048), vùng 60×60 m **đi theo người xem, lệch ra trước mặt, bám lưới texel** (không thì bóng rung).
- Độ phân giải tối đa 1,5× (điện thoại 1,3×; đêm 1,25×). Trang tự hạ 0,25 khi dưới ~34 khung/giây, tự nâng khi trên 58.
- Chọn mức chi tiết cây mỗi 3 khung là đủ.

## Chuyển ngày/đêm

- Thêm đèn làm three phải dịch lại shader của mọi vật liệu -> lần đầu bấm "Ban đêm" khung xám 2–3 s.
- Dựng sẵn sau màn chờ, trước `setAnimationLoop`:
  `datDem(true); await renderer.compileAsync(scene, camera); composer.render(); datDem(false); await renderer.compileAsync(scene, camera)`.
  three giữ shader theo vật liệu nên đổi qua lại về sau không phải dịch lại; còn khựng ~0,1 s.
- Đêm: môi trường = HDR ngày × xanh thẫm × 0,05; nền trời vẽ canvas có sao; bloom nhẹ (0,16) trên khung HalfFloat 4 mẫu.

## Điều khiển cho khách Việt Nam

- Bộ gõ tiếng Việt chạy toàn hệ thống (EVKey, Unikey, OpenKey) chặn W A S D vì là phím Telex rồi gửi ký tự giả (ư, â, đ...).
  Lệnh nhả phím có thể đến trước lệnh bấm giả -> phím kẹt, "bấm một cái tự chạy". Khách gần như ai cũng bật bộ gõ.
- Nên: **kéo chuột để nhìn** (không khoá chuột), **bấm mặt sân để đi tới** (vòng tròn trắng trên sân chỉ chỗ sẽ tới), **lăn chuột để tiến/lùi**.
- Phím vẫn nhận: sự kiện có `e.key` không khớp `e.code` (KeyA mà ra "ư") là phím giả -> đổi ngược theo Telex, chỉ giữ 0,55 s nếu không lặp lại.
  Bỏ qua phím đi kèm Cmd/Ctrl (Cmd+phím trên Mac không gửi lệnh nhả). Nhả hết khi cửa sổ mất focus / trang bị ẩn.
- Điện thoại: nửa trái là cần điều khiển (tốc độ liền mạch theo độ kéo), nửa phải vuốt để nhìn, chạm nhẹ lên sân để đi tới.
  Mỗi sự kiện chạm kiểm `e.touches` để tự nhả ngón mà trình duyệt quên báo.
- Hướng nhìn đuổi theo hướng đích (làm mượt); bay tới điểm nhìn theo đường vồng nhẹ, thời gian theo quãng đường; đang tự đi mà bị vật cản chặn thì dừng.

## Đo và kiểm

- Khung xem nhúng trong app / tab ẩn bị hãm requestAnimationFrame (2–30 khung/giây giả). Đo bằng **puppeteer-core + Chrome thật**
  (`headless: false`, `--use-angle=metal` trên Mac), giả lập iPhone bằng `page.emulate` + CDP `Input.dispatchTouchEvent`.
- Bài thử phải đợi màn chờ tắt hẳn mới bấm "Bắt đầu", không thì cú bấm rơi vào màn chờ.
- Đo độ êm theo cửa sổ 0,1 s, không theo từng khung (giờ khung không đều gây nhiễu).

## Đưa lên web

- GitHub Pages miễn phí với kho công khai: chỉ đẩy `dist/`, thêm `.nojekyll`, thẻ `noindex` để Google không liệt kê.
- Đẩy đè một bản duy nhất (`git push -f` từ thư mục tạm) để kho không phình theo số lần cập nhật.
- `base: './'` trong vite.config.js: thư mục dist chép đi đâu cũng chạy (nhưng cần máy chủ tĩnh, mở `file://` không được).
