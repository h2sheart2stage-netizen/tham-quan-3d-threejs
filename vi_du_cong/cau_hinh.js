// VÍ DỤ THẬT: cấu hình web của cảnh cổng lễ hội (bản đang chạy: https://h2sheart2stage-netizen.github.io/cong-le-hoi-3d/).
// Muốn dùng cho cảnh của bạn: chép file này đè lên src/cau_hinh.js rồi sửa từng mục.
// (Dữ liệu cổng không có trong kho; file này để xem một cấu hình đầy đủ trông thế nào.)

export const CHU = {
	tab: 'Cổng lễ hội — 12th Japan Vietnam Festival · Tham quan 3D',
	nho: 'Tham quan 3D',
	tieuDe: 'Cổng lễ hội Nhật – Việt',
	phu: '12th Japan Vietnam Festival in Ho Chi Minh City',
	moDau: 'Đi dạo quanh cổng lễ hội',
	gocNho: '12th Japan Vietnam Festival',
	gocTen: 'Cổng lễ hội · tham quan 3D',
};

// 5 camera trong collection 08_Camera của file Blender
export const TEN_DIEM_NHIN = {
	CAM_01_ChinhDien: 'Chính diện', CAM_02_GocCheo: 'Góc chéo', CAM_03_BienTron: 'Biển tròn',
	CAM_04_DenLong: 'Đèn lồng', CAM_05_AnhDao: 'Anh đào',
};

// mở trang đứng giữa quảng trường, cách cổng 16 m, nhìn theo camera chính diện
export const VI_TRI_DAU = [ 0, 1.65, 16 ];

// quảng trường trước cổng rộng hơn khung bao vật tĩnh nên đặt tay
export const BIEN = [ -24, 24, -49.5, 30 ];

// sân gạch 320 m do trang tự vẽ, tâm lùi về sau cổng 50 m
export const SAN = { canh: 320, tam: [ 0, -50 ] };

export const VL_CAT_NEN = /leaves|shrub|Nguoi/;

export const VAT_LIEU_SANG = [
	{ khop: /DenLong/, anhPhatSang: true, mau: [ 1, 0.9, 0.8 ], ngay: 0, dem: 2.2 },     // đèn lồng giấy in hoa
	{ khop: /ManHinh/, anhPhatSang: true, mau: [ 1, 1, 1 ], ngay: 1.2, dem: 3 },        // màn hình LED sân khấu
	{ khop: /Den_Pha/, ngay: 2, dem: 30 },                                             // bóng đèn pha (giữ màu sẵn có)
	{ khop: /Leu_VaiTrang/, mau: [ 1, 0.88, 0.7 ], ngay: 0, dem: 0.12 },               // vải lều trắng hắt ánh đèn trong lều
	{ khop: /Ban_Trang/, mau: [ 1, 0.88, 0.7 ], ngay: 0, dem: 0.18 },
];

// Đèn đêm lấy đúng vị trí, hướng, công suất trong cong_dem.blend (toạ độ Blender), rồi gộp bớt cho web:
// file Blender có 59 đèn; ở đây còn 8 đèn rọi + 5 đèn điểm (17 đèn chỉ được 8 khung/giây, 13 đèn được ~80).
const ROI = [ 1.0, 0.768, 0.479 ], HONG = [ 1.0, 0.776, 0.807 ], DL = [ 1.0, 0.77, 0.54 ];
export const DEM = {
	moiTruong: [ 0.12 * 0.05, 0.2 * 0.05, 0.75 * 0.05 ],
	phoiSang: 2 ** 0.1,
	bloom: { manh: 0.16, banKinh: 0.1, nguong: 1.5 },
	mauCay: [ 0.012, 0.016, 0.03 ],
	den: [
		// đèn pha rọi cổng: 2 đèn giữa (900 W mỗi đèn) gộp thành 1 đèn 1500 W đặt giữa
		{ loai: 'roi', vi_tri: [ 0, -0.75, 5.33 ], huong: [ 0, -0.73, -0.68 ], w: 1500, mau: ROI, goc: 62, mem: 0.6 },
		{ loai: 'roi', vi_tri: [ -5.15, -0.75, 4.51 ], huong: [ 0.4, -0.78, -0.47 ], w: 900, mau: ROI, goc: 55, mem: 0.6 },
		{ loai: 'roi', vi_tri: [ 5.15, -0.75, 4.51 ], huong: [ -0.4, -0.78, -0.47 ], w: 900, mau: ROI, goc: 55, mem: 0.6 },
		// đèn hắt cây anh đào: 4 đèn 160 W gộp thành 2
		{ loai: 'roi', vi_tri: [ 5.78, -1.72, 0.26 ], huong: [ 0, 0.16, 0.98 ], w: 230, mau: HONG, goc: 88, mem: 0.9 },
		{ loai: 'roi', vi_tri: [ -5.78, -1.72, 0.26 ], huong: [ 0, 0.16, 0.98 ], w: 230, mau: HONG, goc: 88, mem: 0.9 },
		// đèn vùng (hắt biển tròn, hắt bồn hoa) đổi thành đèn rọi cùng cường độ đỉnh
		{ loai: 'vung', vi_tri: [ 0, -2.4, 4.33 ], huong: [ 0, 0.87, -0.49 ], w: 30, mau: [ 1.0, 0.871, 0.716 ], goc: 70 },
		{ loai: 'vung', vi_tri: [ 4.2, -1.9, 0.15 ], huong: [ 0, -0.87, -0.5 ], w: 120, mau: [ 1.0, 0.651, 0.323 ], goc: 120 },
		{ loai: 'vung', vi_tri: [ -4.2, -1.9, 0.15 ], huong: [ 0, -0.87, -0.5 ], w: 120, mau: [ 1.0, 0.651, 0.323 ], goc: 120 },
		// 36 bóng 14 W trong đèn lồng gộp thành 5 nguồn theo hàng, đặt lùi ra trước mặt khung (y = -1.35)
		// để không cháy sáng một chỗ
		{ loai: 'diem', vi_tri: [ 0, -1.35, 4.53 ], w: 14 * 9, mau: DL },
		{ loai: 'diem', vi_tri: [ -3.4, -1.35, 3.5 ], w: 14 * 6.5, mau: DL },
		{ loai: 'diem', vi_tri: [ 3.4, -1.35, 3.5 ], w: 14 * 6.5, mau: DL },
		{ loai: 'diem', vi_tri: [ -3.4, -1.35, 2.57 ], w: 14 * 7, mau: DL },
		{ loai: 'diem', vi_tri: [ 3.4, -1.35, 2.57 ], w: 14 * 7, mau: DL },
	],
};
