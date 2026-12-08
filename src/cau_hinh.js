// ============================================================================================
// CẤU HÌNH CẢNH — chỗ duy nhất cần sửa khi đổi sang cảnh của bạn.
// Giá trị dưới đây dành cho CẢNH MẪU (blender/tao_canh_mau.py).
// Ví dụ một cảnh thật, đầy đủ đèn đêm, cây, bông, người: vi_du_cong/cau_hinh.js (cảnh cổng lễ hội).
//
// Hai loại toạ độ:
//   "Blender": x, y, z với z hướng lên — đọc thẳng ở bảng N trong Blender.
//   "three"  : x, y hướng lên, z = -y của Blender (xuat_web.py đã đổi sẵn mọi thứ ghi trong du_lieu.json).
// ============================================================================================

/** Chữ trên trang. */
export const CHU = {
	tab: 'Cảnh mẫu · Tham quan 3D',                       // tên tab trình duyệt
	nho: 'Tham quan 3D',                                  // dòng chữ nhỏ trên màn tải / màn mở đầu
	tieuDe: 'Cảnh mẫu',                                   // tên lớn trên màn tải
	phu: 'Một cảnh Blender đơn giản, đi dạo ngay trên trình duyệt',
	moDau: 'Đi dạo quanh cảnh mẫu',                       // tiêu đề màn mở đầu
	gocNho: 'Ví dụ',                                      // góc trên bên trái
	gocTen: 'Cảnh mẫu · tham quan 3D',
};

/** Tên nút của từng điểm nhìn: tên camera trong Blender -> chữ trên nút. Camera không có ở đây thì hiện đúng tên camera. */
export const TEN_DIEM_NHIN = {
	CAM_01_LoiVao: 'Lối vào',
	CAM_02_GocCheo: 'Góc chéo',
	CAM_03_TrenCao: 'Trên cao',
};

/** Chỗ đứng lúc mở trang [x, y, z] (three); hướng nhìn theo điểm nhìn đầu tiên. null = đứng đúng ở điểm nhìn đầu tiên. */
export const VI_TRI_DAU = null;

/** Vùng được đi [x nhỏ, x lớn, z nhỏ, z lớn] (three). null = dùng khung xuat_web.py tính sẵn (vật tĩnh + camera + người). */
export const BIEN = null;

/** Sân do trang tự vẽ (chỉ khi xuất có vat_lieu_san): cạnh mặt phẳng (m) và tâm [x, z] (three). */
export const SAN = { canh: 320, tam: [ 0, 0 ] };

/** Vật liệu cần cắt nền bằng alpha (lá cây, ảnh người...): tên vật liệu trong glb khớp biểu thức này. */
export const VL_CAT_NEN = /leaves|shrub|Nguoi|La_/;

/**
 * Vật liệu đổi độ sáng theo ngày / đêm. Tên vật liệu trong canh.glb = "W_" + tên vật liệu Blender.
 *   khop        : biểu thức tìm theo tên vật liệu
 *   anhPhatSang : true = dùng chính ảnh màu làm ảnh phát sáng (đèn lồng in hoa, màn hình LED)
 *   mau         : màu phát sáng [r, g, b] (bỏ trống = giữ màu phát sáng có sẵn trong glb)
 *   ngay, dem   : cường độ phát sáng ban ngày / ban đêm
 */
export const VAT_LIEU_SANG = [
	{ khop: /DenLong/, mau: [ 1, 0.72, 0.42 ], ngay: 0.4, dem: 6 },
];

/**
 * Chế độ đêm. Đặt DEM = null để bỏ hẳn nút "Ban đêm".
 * Mỗi đèn tính trên mọi điểm ảnh: giữ tổng số đèn khoảng 10–15 (gộp đèn gần nhau), xem README mục "Bài học".
 */
export const DEM = {
	moiTruong: [ 0.006, 0.01, 0.0375 ],    // nhân vào HDR ban ngày ra ánh sáng trời đêm (trời quang nhuộm xanh thẫm × 0.05)
	phoiSang: 2 ** 0.1,                     // độ phơi sáng ban đêm
	bloom: { manh: 0.16, banKinh: 0.1, nguong: 1.5 },   // hào quang quanh chỗ sáng (UnrealBloomPass)
	mauCay: [ 0.012, 0.016, 0.03 ],         // cây nền ban đêm thành bóng tối, không nhận đèn (đỡ nặng)
	// Đèn: null = lấy đèn trong collection "DenDem" của file Blender (xuat_web.py ghi vào du_lieu.json "den_dem").
	// Hoặc ghi tay theo toạ độ Blender, xem vi_du_cong/cau_hinh.js:
	//   { loai: 'roi' | 'diem' | 'vung', vi_tri: [x, y, z], huong: [x, y, z], w: công suất W như Blender, mau: [r, g, b], goc: độ, mem: 0..1 }
	den: null,
};
