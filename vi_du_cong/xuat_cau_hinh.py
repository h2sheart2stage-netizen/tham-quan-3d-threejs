# VÍ DỤ THẬT: cấu hình xuất của cảnh cổng lễ hội (https://h2sheart2stage-netizen.github.io/cong-le-hoi-3d/).
# File .blend của cổng KHÔNG có trong kho này; file này chỉ để xem một cấu hình đầy đủ trông thế nào.
#
#   blender -b cong_ngay.blend -P blender/xuat_web.py -- --cau-hinh vi_du_cong/xuat_cau_hinh.py
#
# File này chạy bên trong xuat_web.py nên dùng được sẵn: ROOT (thư mục file .blend), P(tên) (đường dẫn trong
# thư mục tạm), load_np, save_np, resize, lin, srgb_, hexc, img_mat, np, os...

PBRD = os.path.join(ROOT, 'assets', 'tex')          # ảnh PBR quét (Poly Haven) mà cảnh cổng dùng

# ---- Vật liệu dựng bằng nút thủ tục trong Blender: glTF không mang theo được, nên dựng lại thành ảnh
_go = {}
def _anh_go():
    """Gỗ mật ong: vân sồi trắng nhân màu tuyến tính như trong Blender; bản cho dầm ngang xoay 90°."""
    if not _go:
        wd = lin(load_np(os.path.join(PBRD, 'white_oak_veneer', 'diff.jpg'))) * np.array([2.05, 1.42, 0.7], np.float32) * 0.99
        wn = load_np(os.path.join(PBRD, 'white_oak_veneer', 'nor.jpg'))
        save_np(P('go_doc.jpg'), srgb_(np.clip(wd, 0, 1))); save_np(P('go_ngang.jpg'), srgb_(np.clip(np.ascontiguousarray(np.rot90(wd)), 0, 1)))
        wn_r = np.ascontiguousarray(np.rot90(resize(wn, 1024))); wn_r = np.stack([1 - wn_r[..., 1], wn_r[..., 0], wn_r[..., 2]], -1)   # xoay ảnh pháp tuyến: hoán x/y
        save_np(P('go_doc_n.jpg'), resize(wn, 1024)); save_np(P('go_ngang_n.jpg'), wn_r)
        _go['xong'] = True

_in_hoa = {}
def _anh_den(n, paper, ink):
    """Giấy đèn lồng: nền giấy + hoa in (mặt nạ trắng đen) + nan tre chạy ngang."""
    if not _in_hoa:
        mk = load_np(os.path.join(ROOT, 'tex', 'in_hoa_den.png'), 4)
        _in_hoa['m'] = (mk[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
        v_ = np.linspace(0, 1, mk.shape[0])[:, None, None]; f_ = 0.5 + 0.5 * np.sin(72 * v_ - np.pi / 2)
        _in_hoa['nan'] = 0.35 + 0.65 * np.clip(f_ / 0.05, 0, 1)
    m_ = _in_hoa['m']
    return save_np(P(n + '.jpg'), srgb_(lin(hexc(paper) * (1 - m_) + hexc(ink) * m_) * _in_hoa['nan']), q=90)

def _go_mat(ten, doc):
    _anh_go(); k = 'go_doc' if doc else 'go_ngang'
    return img_mat(ten, P(k + '.jpg'), P(k + '_n.jpg'), 0.5, 0.52)

RIENG = {
    'Go_Cot_Dung': (lambda: _go_mat('Go_Doc', True), 0.85),            # (hàm dựng vật liệu, cạnh ô mét)
    'Go_Dam_Ngang': (lambda: _go_mat('Go_Ngang', False), 0.85),
    'DenLong_Trang_HoaHong': (lambda: img_mat('DenLong_Trang', _anh_den('den_trang', '#FFF3E0', '#EE6A96'), rough=0.7), None),
    'DenLong_Hong_HoaTrang': (lambda: img_mat('DenLong_Hong', _anh_den('den_hong', '#F6A7BF', '#FFF7F7'), rough=0.7), None),
    'DenLong_SanHo_HoaTrang': (lambda: img_mat('DenLong_SanHo', _anh_den('den_sanho', '#F07F78', '#FFF5F0'), rough=0.7), None),
}

def vat_lieu_rieng(m):
    if m.name in RIENG:
        ham, tile = RIENG[m.name]; return ham(), tile
    if m.name == 'VoCay_AnhDao_sakura_bark':                           # vỏ cây anh đào: ảnh PBR thu nhỏ
        d = resize(load_np(os.path.join(PBRD, 'sakura_bark', 'diff.jpg')), 1024); n = resize(load_np(os.path.join(PBRD, 'sakura_bark', 'nor.jpg')), 1024)
        mp = next((x for x in m.node_tree.nodes if x.type == 'MAPPING'), None)
        return img_mat('VoCay', save_np(P('vo_cay.jpg'), d), save_np(P('vo_cay_n.jpg'), n), 1.0, 0.8), (1 / mp.inputs['Scale'].default_value[0] if mp else 0.6)
    return None                                                         # còn lại: xuat_web.py tự xử lý

CAU_HINH = dict(
    collection_xuat=['01_CongGo', '02_BienTron', '03_DenLong', '04_AnhDao_BonHoa', '05_LeHoi'],
    xuat_ban_sao=False,                                   # bản sao trong cảnh chỉ có cây, bụi: xuất riêng ở mục cây
    bo_vat_ten_chua=['_Bong', 'CanhHoaRoi', 'San_QuangTruong'],   # bông xuất riêng; sân do web tự vẽ
    collection_khong_bong=['03_DenLong'],                 # đèn lồng phát sáng, không đổ bóng
    giam_mat={'*AnhDao*_Canh': 0.45},                     # cành anh đào giữ 45% số mặt
    do_sang_ngau_nhien=['Cot', 'Dam', 'Thap', 'Giang', 'XaGac', 'Cheo', 'Chong', 'Ray', 'Bien_Gia', 'Bien_VienGo', 'NemDo'],
    uv_hop=True,                                          # lưới trong cảnh cổng đã trải UV hộp theo mét: trải lại cho đều
    vat_lieu_rieng=vat_lieu_rieng,
    vat_can=dict(
        bo_ten_bat_dau=('DenNho', 'DayDen', 'Bon_HoaNho'),   # đèn nhỏ, dây đèn, chậu hoa nhỏ không chặn lối
        chi_goc=['AnhDao'],                                   # cây anh đào: chỉ chặn ở gốc thân, cành chìa ra không chặn
        gop_ten_bat_dau=('BonTruoc', 'BonNgoai'),             # các mảnh bồn hoa gộp thành một hộp
    ),
    cay=dict(mau='island_tree_02_LOD0', vl_la='island_tree_02_leaves', vl_canh='island_tree_02_branches', vl_than='island_tree_02', cha='Cay_'),
    bui=dict(mau=['shrub_02_a', 'shrub_02_b', 'shrub_02_c', 'shrub_02_d', 'shrub_04'], cha='Bon_Bui', tia={'shrub_04': (0.4, 1.3)}),
    bong=dict(bong=['AnhDao_-1_Bong', 'AnhDao_+1_Bong', 'AnhDaoSau_-1_Bong', 'AnhDaoSau_+1_Bong'], canh_roi='CanhHoaRoi'),
    nguoi=dict(collection='07_Nguoi', anh='graphic/02_nguoi_khach.png'),
    collection_camera='08_Camera',
    vat_lieu_san='San_GachDa',
    collection_den_dem=None,                              # đèn đêm của cổng nằm ở file khác (cong_dem.blend): ghi tay trong cau_hinh.js
)
