# Xuất một cảnh Blender sang trang tham quan 3D trên web (three.js).
#
# Chạy nền, không mở giao diện (Blender 4.2 trở lên; đã thử trên Blender 5.3):
#   blender -b canh_cua_ban.blend -P blender/xuat_web.py
#   blender -b canh_cua_ban.blend -P blender/xuat_web.py -- --cau-hinh blender/cau_hinh_cua_toi.py --ra public
#
#   --cau-hinh  file Python ghi đè cấu hình mặc định (xem CH bên dưới và vi_du_cong/xuat_cau_hinh.py)
#   --ra        thư mục ghi kết quả (mặc định: public/ của kho này)
#
# Kết quả trong public/:
#   canh.glb        mọi vật tĩnh, gộp theo vật liệu cho ít lệnh vẽ, nén Draco
#   moi_truong.hdr  ánh sáng môi trường (đã xoay khớp Blender, đã tách mặt trời ra thành đèn riêng)
#   troi.jpg        nền trời (đã nhân sẵn độ phơi sáng)
#   du_lieu.json    điểm nhìn, mặt trời, hộp vật cản, vùng được đi, đèn đêm, dung lượng tệp...
#   cay.glb, bong.bin, nguoi.png, san.jpg, san_n.jpg   (chỉ có khi bật mục tương ứng trong cấu hình)
#
# Script chỉ sửa cảnh trong bộ nhớ của lần chạy nền, KHÔNG lưu đè file .blend.
import bpy, os, sys, json, math, random, shutil, fnmatch, numpy as np
from mathutils import Vector, Matrix

# =================================================================== CẤU HÌNH MẶC ĐỊNH
# Mặc định chạy được với cảnh bất kỳ: xuất mọi vật đang bật render, mọi camera làm điểm nhìn,
# ánh sáng lấy từ World. Muốn chỉnh thì viết file cấu hình riêng (xem vi_du_cong/xuat_cau_hinh.py).
CH = dict(
    # --- 1. Vật tĩnh -> canh.glb
    collection_xuat=[],            # tên collection cần xuất (tính cả collection con). [] = mọi collection
    bo_collection=[],              # collection bỏ hẳn (vd bản nháp, vật chỉ để render)
    xuat_ban_sao=True,             # có xuất bản sao (collection instance, geometry nodes) không
    bo_vat_ten_chua=[],            # bỏ vật có tên chứa một trong các chữ này
    collection_khong_bong=[],      # vật trong các collection này không đổ bóng (vd đèn lồng phát sáng)
    giam_mat={},                   # giảm mặt cho web: {'mẫu tên kiểu *Cay*': tỉ lệ giữ 0..1}
    do_sang_ngau_nhien=[],         # vật có tên chứa các chữ này sáng/tối lệch ±10% (giống Object Random)
    uv_hop=False,                  # True: mọi vật liệu ảnh lặp (qua nút Mapping) trải lại UV hộp theo mét
    vat_lieu_rieng=None,           # hàm(vật liệu Blender) -> (vật liệu web, cạnh ô mét hoặc None) | None
    co_anh=1024,                   # cạnh lớn nhất của ảnh vật liệu khi phải dựng lại ảnh
    # --- vật cản (người xem không đi xuyên): hộp chữ nhật trên mặt sân
    vat_can=dict(
        day_duoi=0.6,              # vật có đáy thấp hơn chừng này (m) mới tính là chạm đất
        dinh_tren=0.12,            # ... và đỉnh cao hơn chừng này (sàn phẳng không chặn)
        cao_than=1.9,              # chỉ lấy phần thấp hơn tầm này (m) làm hộp
        bo_ten_bat_dau=(),         # vật nhỏ/treo cao không chặn lối
        chi_goc=[],                # vật có tên chứa chữ này: chỉ lấy phần gốc (cây có cành chìa ra)
        cao_goc=0.5,
        gop_ten_bat_dau=(),        # các mảnh có tên bắt đầu như vầy gộp thành một hộp theo tên bỏ đuôi _số
    ),
    # --- 2. Cây nền (tuỳ chọn): một cây mẫu được nhân bản nhiều lần -> 3 mức chi tiết, vẽ hàng loạt
    cay=None,                      # dict(mau='tên vật mẫu', vl_la, vl_canh, vl_than, cha='tên bắt đầu của vật chứa bản sao')
    bui=None,                      # dict(mau=[...], cha='...', tia={'tên': (giữ, phóng)}, tia_mac_dinh=(0.66, 1.12))
    # --- 3. Bông hoa vẽ hàng loạt (tuỳ chọn, rất riêng cho cảnh cổng)
    bong=None,
    # --- 4. Người ảnh cắt nền (tuỳ chọn): dict(collection='...', anh='đường dẫn ảnh, tính từ file .blend')
    nguoi=None,
    # --- 5. Điểm nhìn
    collection_camera=None,        # None = mọi camera trong cảnh, xếp theo tên
    # --- 6. Trời: None = đọc từ World (Environment Texture + Mapping; có Light Path "Is Camera Ray" thì tách nền/ánh sáng)
    hdr_anh_sang=None,             # hoặc (đường dẫn, góc xoay độ)
    hdr_nen=None,
    # --- 7. Sân do web tự vẽ thành mặt phẳng lớn (tuỳ chọn): tên vật liệu Blender dán ảnh lặp
    vat_lieu_san=None,
    # --- 8. Đèn ban đêm: đèn trong collection này (bật hay tắt đều lấy) ghi vào du_lieu.json
    collection_den_dem='DenDem',
    gop_den_m=0.0,                 # > 0: gộp đèn cùng loại, cùng màu, cách nhau dưới chừng này mét thành một
)

# =================================================================== THAM SỐ DÒNG LỆNH, THƯ MỤC
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def doc_tham_so(ten, mac_dinh=None):
    return argv[argv.index(ten) + 1] if ten in argv and argv.index(ten) + 1 < len(argv) else mac_dinh
KHO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))           # thư mục gốc của kho mã
ROOT = os.path.dirname(bpy.data.filepath)                                    # thư mục chứa file .blend
RA = os.path.abspath(doc_tham_so('--ra', os.path.join(KHO, 'public')))
TAM = os.path.join(os.path.dirname(RA), '_tam_xuat')                        # ảnh trung gian (nhúng vào glb)
for d in (RA, TAM): os.makedirs(d, exist_ok=True)
for f in ('canh.glb', 'cay.glb', 'bong.bin', 'nguoi.png', 'san.jpg', 'san_n.jpg', 'troi.jpg', 'moi_truong.hdr', 'du_lieu.json'):
    if os.path.exists(os.path.join(RA, f)): os.remove(os.path.join(RA, f))      # xoá kết quả lần trước (mục đã tắt thì không còn sót)
SC = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))       # Blender (z lên) -> three (y lên)
CI = C.inverted()
b2t = lambda v: [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]
def m2t(M):  # ma trận thế giới Blender -> three, cột trước (đúng thứ tự Matrix4.fromArray)
    T = C @ M @ CI; return [round(T[r][c], 5) for c in range(4) for r in range(4)]
DATA = {}
P = lambda n: os.path.join(TAM, n)

# =================================================================== ẢNH (numpy)
def load_np(path, ch=3):
    im = bpy.data.images.load(path, check_existing=True); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :ch]
def img_np(im, ch=3):
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :ch]
def resize(a, n):
    """Thu nhỏ theo bội số nguyên cho cạnh ngang còn khoảng n điểm ảnh."""
    h, w = a.shape[:2]; f = max(1, w // n)
    if f == 1: return a
    return a[:h // f * f, :w // f * f].reshape(h // f, f, w // f, f, -1).mean((1, 3))
def save_np(path, arr, fmt='JPEG', q=88, alpha=False):
    h, w = arr.shape[:2]; im = bpy.data.images.new(os.path.basename(path), w, h, alpha=alpha, float_buffer=(fmt == 'HDR'))
    a = np.ones((h, w, 4), np.float32); a[..., :arr.shape[2]] = arr if fmt == 'HDR' else np.clip(arr, 0, 1)
    im.pixels.foreach_set(a.ravel()); im.filepath_raw = path; im.file_format = fmt
    if fmt == 'HDR': im.colorspace_settings.name = 'Linear Rec.709'
    if fmt == 'JPEG': im.save(filepath=path, quality=q)
    else: im.save()
    return path
def save_hdr(path, a):
    """Ghi Radiance .hdr phẳng (không nén RLE). a: (H, W, 3) tuyến tính, hàng 0 = đáy (kiểu Blender)."""
    a = np.ascontiguousarray(a[::-1]).astype(np.float32); h, w = a.shape[:2]
    m = a.max(-1); e = np.zeros(m.shape, np.int32); ok = m > 1e-32
    mant, ex = np.frexp(m[ok]); e[ok] = ex
    rgbe = np.zeros((h, w, 4), np.uint8)
    sc = np.zeros(m.shape, np.float32); sc[ok] = 256.0 / np.ldexp(1.0, e[ok])
    rgbe[..., :3] = np.clip(a * sc[..., None], 0, 255).astype(np.uint8); rgbe[..., 3] = np.where(ok, e + 128, 0).astype(np.uint8)
    with open(path, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode()); f.write(rgbe.tobytes())
    return path
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb_ = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def anh_ra_tep(im):
    """Đường dẫn tệp của một ảnh Blender; ảnh đóng gói / tự sinh thì ghi ra PNG trong thư mục tạm."""
    p = bpy.path.abspath(im.filepath) if im.filepath else ''
    if p and os.path.exists(p) and not im.packed_file: return p
    dst = P(bpy.path.clean_name(im.name) + '.png')
    if not os.path.exists(dst): save_np(dst, img_np(im, 4), fmt='PNG', alpha=True)
    return dst

# =================================================================== VẬT LIỆU ĐƠN GIẢN (glTF đọc được)
def principled(m):
    if not m or not m.node_tree: return None
    return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
def ve_nguon(sock, kieu, sau=5):
    """Đi ngược từ một ô đầu vào, tìm nút đầu tiên có type == kieu (qua tối đa `sau` nút)."""
    hang = [(l.from_node, 0) for l in sock.links]
    while hang:
        n, d = hang.pop(0)
        if n.type == kieu: return n
        if d < sau: hang += [(l.from_node, d + 1) for i in n.inputs for l in i.links]
    return None
def anh_lap(m):
    """Vật liệu có ảnh màu nối vào Base Color -> dict(anh, nor, nstr, mapping, toa_do, tint, tfac, kieu_tron), ngược lại None."""
    b = principled(m)
    if b is None or not b.inputs['Base Color'].links: return None
    t = ve_nguon(b.inputs['Base Color'], 'TEX_IMAGE')
    if t is None or t.image is None: return None
    out = dict(anh=t.image, nor=None, nstr=1.0, mapping=None, toa_do='UV', tint=None, tfac=0.0, kieu_tron='MIX')
    v = t.inputs['Vector']
    if v.links and v.links[0].from_node.type == 'MAPPING':
        mp = v.links[0].from_node; out['mapping'] = mp
        if mp.inputs['Vector'].links: out['toa_do'] = mp.inputs['Vector'].links[0].from_socket.name
    mx = b.inputs['Base Color'].links[0].from_node                       # nút Mix nhuộm màu nằm ngay trước Base Color
    if mx.type == 'MIX' and mx.data_type == 'RGBA' and mx.inputs[0].default_value > 0 and not mx.inputs[0].links and not mx.inputs[7].links:
        out['tint'] = np.array(mx.inputs[7].default_value[:3], np.float32); out['tfac'] = mx.inputs[0].default_value; out['kieu_tron'] = mx.blend_type
    nm = ve_nguon(b.inputs['Normal'], 'NORMAL_MAP', 1) if b.inputs['Normal'].links else None
    if nm is not None:
        tn = ve_nguon(nm.inputs['Color'], 'TEX_IMAGE', 1)
        if tn is not None and tn.image is not None: out['nor'] = tn.image; out['nstr'] = nm.inputs['Strength'].default_value
    return out
def gia_tri(b, ten, mac_dinh):
    s = b.inputs[ten]; return s.default_value if not s.links else mac_dinh
XM = {}
def _nut(m):
    if m.node_tree is None: m.use_nodes = True                               # Blender 5 tạo sẵn cây nút; bản cũ phải bật
def img_mat(name, diff, nor=None, nstr=1.0, rough=0.6, metal=0.0, emit=None, alpha=False, anh_phat_sang=False):
    m = bpy.data.materials.new('W_' + name); _nut(m); b = principled(m); nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(diff, check_existing=True)
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'
    if nor:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(nor, check_existing=True); tn.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstr
        nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit[0], 1); b.inputs['Emission Strength'].default_value = emit[1]
        if anh_phat_sang: nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    return m
def col_mat(name, col, rough=0.5, metal=0.0, emit=None, alpha=1.0):
    m = bpy.data.materials.new('W_' + name); _nut(m); b = principled(m)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit[0], 1); b.inputs['Emission Strength'].default_value = emit[1]
    return m
def nhuom(d, info):
    """Áp nút Mix nhuộm màu lên ảnh (tuyến tính), giống Blender."""
    if info['tint'] is None: return d
    f = info['tfac']
    if info['kieu_tron'] == 'MULTIPLY': return d * (1 - f + f * info['tint'])
    return d * (1 - f) + info['tint'] * f

def web_mat(m):
    """Vật liệu Blender -> (vật liệu đơn giản glTF xuất được, cạnh ô mét nếu cần trải UV hộp, mapping để nhân UV)."""
    if m is None: return None, None, None
    if m.name in XM: return XM[m.name]
    tile = None; mp_uv = None
    rieng = CH['vat_lieu_rieng'](m) if CH['vat_lieu_rieng'] else None
    b = principled(m)
    if rieng is not None:
        nm, tile = rieng
    elif b is None:                                                          # vật liệu không có Principled: lấy màu khung nhìn
        nm = col_mat(m.name, tuple(m.diffuse_color[:3]))
    else:
        info = anh_lap(m)
        rough = gia_tri(b, 'Roughness', 0.6); metal = gia_tri(b, 'Metallic', 0.0)
        es = b.inputs['Emission Strength'].default_value; ec = b.inputs['Emission Color']
        alpha = bool(b.inputs['Alpha'].links)
        if info and info['mapping'] is not None and (CH['uv_hop'] or info['toa_do'] in ('Object', 'Generated')):
            # ảnh lặp theo toạ độ vật: dựng lại ảnh màu (đã nhuộm), trải UV hộp theo mét
            d = nhuom(lin(resize(img_np(info['anh']), CH['co_anh'])), info)
            nor = save_np(P(m.name + '_n.jpg'), resize(img_np(info['nor']), CH['co_anh'])) if info['nor'] else None
            nm = img_mat(m.name, save_np(P(m.name + '.jpg'), srgb_(d)), nor, info['nstr'], rough, metal)
            tile = 1 / max(1e-6, info['mapping'].inputs['Scale'].default_value[0])
        elif info:
            if info['tint'] is not None:
                d = nhuom(lin(resize(img_np(info['anh']), CH['co_anh'])), info); diff = save_np(P(m.name + '.jpg'), srgb_(d))
            else:
                src = anh_ra_tep(info['anh']); diff = P(m.name + '_' + os.path.basename(src))
                if not os.path.exists(diff): shutil.copy2(src, diff)
            nor = anh_ra_tep(info['nor']) if info['nor'] else None
            phat = es > 0 and ec.links
            nm = img_mat(m.name, diff, nor, info['nstr'], rough, metal, emit=((1, 1, 1), es) if phat else None, alpha=alpha, anh_phat_sang=bool(phat))
            if info['mapping'] is not None: mp_uv = info['mapping']                # ảnh lặp theo UV: nhân UV của lưới theo Mapping
        else:
            bc = b.inputs['Base Color']
            col = tuple(bc.default_value[:3]) if not bc.links else tuple(m.diffuse_color[:3])
            emit = (tuple(ec.default_value[:3]), min(es, 4.0)) if (es > 0 and not ec.links and max(ec.default_value[:3]) > 0) else None
            nm = col_mat(m.name, col, rough, metal, emit, gia_tri(b, 'Alpha', 1.0))
    nm['nguon'] = m.name
    XM[m.name] = (nm, tile, mp_uv); return XM[m.name]

def box_uv(me, tile, off):
    """UV chiếu hộp tính theo mét / tile (+ lệch ngẫu nhiên mỗi vật cho vân gỗ khác nhau)."""
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            if ax == 1: u, v = (c.x if n.y < 0 else -c.x), c.z
            elif ax == 0: u, v = (c.y if n.x > 0 else -c.y), c.z
            else: u, v = c.x, c.y
            uv[li].uv = (u / tile + off[0], v / tile + off[1])
def nhan_uv(me, mat_idx, mp):
    """Nhân UV của các mặt dùng vật liệu mat_idx theo Scale / Location của nút Mapping (bỏ qua xoay)."""
    if not me.uv_layers: return
    s = mp.inputs['Scale'].default_value; l = mp.inputs['Location'].default_value; uv = me.uv_layers.active.data
    for p in me.polygons:
        if p.material_index != mat_idx: continue
        for li in p.loop_indices:
            u, v = uv[li].uv; uv[li].uv = (u * s[0] + l[0], v * s[1] + l[1])

# =================================================================== ĐỌC FILE CẤU HÌNH RIÊNG
# File cấu hình chạy trong cùng không gian tên với script này, nên dùng được ROOT, P, load_np, save_np, img_mat...
_ch = doc_tham_so('--cau-hinh')
if _ch:
    _ch = os.path.abspath(_ch); G = globals()
    exec(compile(open(_ch, encoding='utf-8').read(), _ch, 'exec'), G)
    for k, v in G.get('CAU_HINH', {}).items():
        if k not in CH: raise KeyError(f'Cấu hình lạ: {k} (xem CH trong xuat_web.py)')
        if isinstance(CH[k], dict) and isinstance(v, dict) and k == 'vat_can': CH[k].update(v)
        else: CH[k] = v
    print('CAU_HINH', _ch)

# =================================================================== COLLECTION: tổ tiên của mỗi collection
TO_TIEN = {}                     # tên collection -> (tên collection cấp 1, tập tên mọi tổ tiên kể cả nó)
def _duyet(c, cap1, chuoi):
    for con in c.children:
        cc = chuoi | {con.name}; TO_TIEN[con.name] = (cap1 or con.name, cc); _duyet(con, cap1 or con.name, cc)
_duyet(SC.collection, None, set())
def nhom_cua(ob):
    """-> (tên collection cấp 1, tập tên collection chứa vật, kể cả tổ tiên)."""
    ten = set(); cap1 = 'Canh'
    for c in ob.users_collection:
        if c.name in TO_TIEN: cap1, cc = TO_TIEN[c.name]; ten |= cc
    return cap1, ten

# vị trí bản sao cây nền / bụi (đọc trước khi tắt các collection)
INST = []
for ins in dg.object_instances:
    if ins.is_instance and ins.parent:
        INST.append((ins.parent.original.name, ins.object.original.name, ins.matrix_world.copy()))
def la_cay_bui(cha, ten):
    for k in ('cay', 'bui'):
        c = CH[k]
        if not c: continue
        maus = c['mau'] if isinstance(c['mau'], (list, tuple)) else [c['mau']]
        if cha.startswith(c['cha']) and ten in maus: return True
    return False
print('BAN_SAO', len(INST))

# =================================================================== 1. VẬT TĨNH -> canh.glb
VC = CH['vat_can']
cam_coll = CH['collection_camera']; ng_coll = CH['nguoi']['collection'] if CH['nguoi'] else None
out_col = bpy.data.collections.new('Web_Xuat'); SC.collection.children.link(out_col)
new = []; COLL = []; groups = {}
rnd = random.Random(5)
for ins in dg.object_instances:
    ob = ins.object; orig = ob.original
    if ob.type not in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META'): continue
    goc = ins.parent.original if ins.is_instance and ins.parent else orig     # vật quyết định collection
    if ins.is_instance and (not CH['xuat_ban_sao'] or la_cay_bui(goc.name, orig.name)): continue
    if orig.hide_render or goc.hide_render: continue
    cap1, cn = nhom_cua(goc)
    if CH['collection_xuat'] and not cn & set(CH['collection_xuat']): continue
    if cn & set(CH['bo_collection']) or cn & {cam_coll, ng_coll, CH['collection_den_dem']}: continue
    if any(k in orig.name for k in CH['bo_vat_ten_chua']): continue
    me = bpy.data.meshes.new_from_object(ob, preserve_all_data_layers=True, depsgraph=dg)
    if not me.polygons: bpy.data.meshes.remove(me); continue
    me.transform(ins.matrix_world.copy())
    for mau, tile_giu in CH['giam_mat'].items():                             # giảm mặt cho web
        if fnmatch.fnmatchcase(orig.name, mau):
            to = bpy.data.objects.new('tam_dec', me); out_col.objects.link(to)
            md = to.modifiers.new('dec', 'DECIMATE'); md.ratio = tile_giu
            me2 = bpy.data.meshes.new_from_object(to.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(to); me = me2
            break
    # vật cản: hình chiếu bằng phần thấp hơn cao_than của vật chạm đất
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    if co[:, 2].min() < VC['day_duoi'] and co[:, 2].max() > VC['dinh_tren'] and not orig.name.startswith(tuple(VC['bo_ten_bat_dau'])):
        lo_ = co[co[:, 2] < (VC['cao_goc'] if any(k in orig.name for k in VC['chi_goc']) else VC['cao_than'])]
        if len(lo_):
            key = orig.name.rsplit('_', 1)[0] if VC['gop_ten_bat_dau'] and orig.name.startswith(tuple(VC['gop_ten_bat_dau'])) else orig.name + '#' + str(len(COLL))
            COLL.append((key, float(lo_[:, 0].min()), float(lo_[:, 0].max()), float(lo_[:, 1].min()), float(lo_[:, 1].max())))
    mats = [web_mat(mm) for mm in me.materials]
    tiles = [t for (nm, t, _) in mats if t]
    if tiles: box_uv(me, tiles[0], (rnd.random() * 7.3, rnd.random() * 3.1))
    elif not me.uv_layers: box_uv(me, 1.0, (0, 0))
    else:
        for i, (_, _, mp) in enumerate(mats):
            if mp is not None: nhan_uv(me, i, mp)
    for i, (nm, _, _) in enumerate(mats): me.materials[i] = nm
    # độ sáng riêng từng vật (như Object Random trong Blender) qua màu đỉnh; vật nào cũng có lớp màu này
    # để khi gộp lưới không vật nào bị lớp màu đen mặc định
    val = 0.9 + 0.2 * rnd.random() if any(k in orig.name for k in CH['do_sang_ngau_nhien']) else 1.0
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    ca = me.color_attributes.new('Col_Web', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.tile([val, val, val, 1.0], len(me.vertices)).astype(np.float32))
    me.color_attributes.active_color = ca
    o = bpy.data.objects.new(orig.name, me); out_col.objects.link(o); new.append(o)
    o['bong'] = 0 if cn & set(CH['collection_khong_bong']) else 1
    key = (me.materials[0].name if me.materials and me.materials[0] else '-', o['bong'], cap1)
    groups.setdefault(key, []).append(o)
if not new: raise SystemExit('Không có vật nào để xuất: kiểm tra collection_xuat / bo_collection trong cấu hình.')
print('VAT_TINH', len(new), 'nhom', len(groups), 'mat', sum(len(o.data.polygons) for o in new))

# gộp theo vật liệu (trong từng collection cấp 1) cho ít lệnh vẽ; đuôi _k = không đổ bóng (web đọc đuôi này)
merged = []
for key, obs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = f'{key[2]}_{key[0][2:] if key[0].startswith("W_") else key[0]}_{"b" if key[1] else "k"}'; merged.append(o)
for c in SC.collection.children:
    if c != out_col: bpy.context.view_layer.layer_collection.children[c.name].exclude = True
def export_glb(path, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    kw = dict(filepath=path, use_selection=True, export_format='GLB', export_apply=True, export_yup=True, export_image_format='AUTO',
              export_cameras=False, export_lights=False,
              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
              export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_color_quantization=8)
    try: bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
    except TypeError: bpy.ops.export_scene.gltf(**kw)
    print('GLB', os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), 'MB')
export_glb(os.path.join(RA, 'canh.glb'), merged)

# vật cản: gộp hộp cùng tên nhóm; hộp Blender (x0, x1, y0, y1) -> three: x giữ nguyên, z = -y
cb = {}
for k, x0, x1, y0, y1 in COLL:
    if k in cb: a = cb[k]; cb[k] = (min(a[0], x0), max(a[1], x1), min(a[2], y0), max(a[3], y1))
    else: cb[k] = (x0, x1, y0, y1)
DATA['vat_can'] = [[round(x0, 3), round(x1, 3), round(-y1, 3), round(-y0, 3)] for (x0, x1, y0, y1) in cb.values() if (x1 - x0) * (y1 - y0) > 1e-5]
print('VAT_CAN', len(DATA['vat_can']))
# vùng được đi mặc định (ghi ở mục 5): khung bao vật tĩnh + camera + người, nới 2 m
BB = [(o.matrix_world @ Vector(c))[:2] for o in merged for c in o.bound_box]

# =================================================================== 2. CÂY NỀN + BỤI (mẫu tỉa lá, 3 mức chi tiết)
def mesh_arrays(me):
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    ls = np.empty(len(me.polygons), np.int32); lt = np.empty(len(me.polygons), np.int32); mi = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('loop_start', ls); me.polygons.foreach_get('loop_total', lt); me.polygons.foreach_get('material_index', mi)
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    uv = None
    if me.uv_layers: uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    return V, ls, lt, mi, lv, uv
def islands(V, ls, lt, lv, fsel):
    """Nhãn đảo (nhóm mặt liền nhau, vd một chùm lá) cho các mặt được chọn."""
    lab = np.arange(len(V))
    a_ = []; b_ = []
    for k in range(lt.max()):
        ok = fsel & (lt > k + 1)
        a_.append(lv[ls[ok] + k]); b_.append(lv[ls[ok] + k + 1])
    a = np.concatenate(a_); b = np.concatenate(b_)
    for _ in range(200):
        m = np.minimum(lab[a], lab[b]); nl = lab.copy(); np.minimum.at(nl, a, m); np.minimum.at(nl, b, m); nl = nl[nl]
        if np.array_equal(nl, lab): break
        lab = nl
    return lab
def build_mesh(name, V, ls, lt, lv, uv, mi, fkeep, mats, smooth=True):
    """Lưới mới chỉ gồm các mặt fkeep (tam giác hoá kiểu quạt)."""
    tris = []; tuv = []; tmi = []
    for k in range(1, lt.max() - 1 if lt.max() > 2 else 1):
        ok = fkeep & (lt > k + 1)
        l0, l1, l2 = ls[ok], ls[ok] + k, ls[ok] + k + 1
        tris.append(np.stack([lv[l0], lv[l1], lv[l2]], 1)); tmi.append(mi[ok])
        if uv is not None: tuv.append(np.stack([uv[l0], uv[l1], uv[l2]], 1))
    T = np.concatenate(tris); MI = np.concatenate(tmi)
    used, inv = np.unique(T.ravel(), return_inverse=True); T2 = inv.reshape(-1, 3).astype(np.int32); V2 = V[used]
    me = bpy.data.meshes.new(name); me.vertices.add(len(V2)); me.vertices.foreach_set('co', V2.ravel())
    me.loops.add(len(T2) * 3); me.loops.foreach_set('vertex_index', T2.ravel())
    me.polygons.add(len(T2)); me.polygons.foreach_set('loop_start', np.arange(0, len(T2) * 3, 3, dtype=np.int32))
    me.polygons.foreach_set('material_index', MI.astype(np.int32))
    if uv is not None:
        ul = me.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', np.concatenate(tuv).ravel())
    for m in mats: me.materials.append(m)
    me.update(); me.validate()
    me.polygons.foreach_set('use_smooth', np.full(len(T2), smooth, bool))
    return me
def thin(V, ls, lt, lv, fsel, keep, scale, seed):
    """Giữ ngẫu nhiên `keep` phần đảo lá, phóng mỗi đảo quanh tâm của nó `scale` lần -> (V mới, mặt giữ).
    Tán cây vẫn kín như cũ nhưng ít mặt hơn nhiều."""
    lab = islands(V, ls, lt, lv, fsel); fl = lab[lv[ls]]
    ids = np.unique(fl[fsel]); rng = np.random.default_rng(seed)
    kept = ids[rng.random(len(ids)) < keep]; fk = fsel & np.isin(fl, kept)
    cnt = np.bincount(lab, minlength=len(V)).astype(np.float32)
    cen = np.stack([np.bincount(lab, V[:, i], minlength=len(V)) for i in range(3)], 1) / np.maximum(cnt, 1)[:, None]
    V2 = V.copy(); vk = np.zeros(len(V), bool); vk[lv[np.concatenate([np.arange(s, s + t) for s, t in zip(ls[fk], lt[fk])])]] = True
    V2[vk] = cen[lab[vk]] + (V[vk] - cen[lab[vk]]) * scale
    print('  dao', len(ids), 'giu', len(kept))
    return V2, fk
def decimated(name, V, ls, lt, lv, uv, mi, fsel, mats, ratio):
    me = build_mesh(name + '_tam', V, ls, lt, lv, uv, mi, fsel, mats)
    o = bpy.data.objects.new(name + '_tam', me); out_col.objects.link(o)
    md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True
    d2 = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(d2)); bpy.data.objects.remove(o); return m2
def join_meshes(name, meshes):
    obs = []
    for i, me in enumerate(meshes):
        o = bpy.data.objects.new(f'{name}_{i}', me); out_col.objects.link(o); obs.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; return o

templ = []; shrub_tpl = {}
if CH['cay']:
    cc = CH['cay']; tme = bpy.data.objects[cc['mau']].data; tm = list(tme.materials)
    V, ls, lt, mi, lv, uv = mesh_arrays(tme)
    mi_of = {m.name: i for i, m in enumerate(tm)}
    f_leaf = mi == mi_of[cc['vl_la']]; f_br = mi == mi_of[cc['vl_canh']]; f_tr = mi == mi_of[cc['vl_than']]
    # mỗi mức: (phần đảo lá giữ lại, phóng to đảo, tỉ lệ giữ mặt cành, tỉ lệ giữ mặt thân)
    for lod, (kp, sc_, rb, rt) in enumerate(cc.get('muc', ((0.14, 2.3, 0.05, 0.3), (0.026, 5.2, 0.01, 0.07), (0.005, 11.0, 0.0025, 0.025)))):
        Vl, fk = thin(V, ls, lt, lv, f_leaf, kp, sc_, 11 + lod)
        parts = [build_mesh('la', Vl, ls, lt, lv, uv, mi, fk, tm, smooth=False),
                 decimated('canh', V, ls, lt, lv, uv, mi, f_br, tm, rb), decimated('than', V, ls, lt, lv, uv, mi, f_tr, tm, rt)]
        o = join_meshes(f'CayNen_LOD{lod}', parts); templ.append(o)
        print('CAY LOD', lod, 'mat', len(o.data.polygons))
if CH['bui']:
    cb_ = CH['bui']
    for nm_ in cb_['mau']:
        so = bpy.data.objects[nm_]; V_, ls_, lt_, mi_, lv_, uv_ = mesh_arrays(so.data)
        kp_, sc2 = cb_.get('tia', {}).get(nm_, cb_.get('tia_mac_dinh', (0.66, 1.12)))
        Vs, fk = thin(V_, ls_, lt_, lv_, np.ones(len(ls_), bool), kp_, sc2, 3)
        me = build_mesh('Bui_' + nm_, Vs, ls_, lt_, lv_, uv_, mi_, fk, list(so.data.materials), smooth=True)
        o = bpy.data.objects.new('Bui_' + nm_, me); out_col.objects.link(o); templ.append(o); shrub_tpl[nm_] = o
        print('BUI', nm_, len(so.data.polygons), '->', len(me.polygons))
if templ:
    export_glb(os.path.join(RA, 'cay.glb'), templ)
    inst = {'cay': [], 'bui': {}}
    for pn, on, mw in INST:
        if CH['cay'] and pn.startswith(CH['cay']['cha']) and on == CH['cay']['mau']: inst['cay'].append(m2t(mw))
        elif CH['bui'] and pn.startswith(CH['bui']['cha']) and on in shrub_tpl: inst['bui'].setdefault('Bui_' + on, []).append(m2t(mw))
    DATA['cay'] = inst['cay']; DATA['bui'] = inst['bui']
    print('CAY_BAN_SAO', len(inst['cay']), 'BUI_BAN_SAO', {k: len(v) for k, v in inst['bui'].items()})

# =================================================================== 3. BÔNG HOA + CÁNH RƠI (vẽ hàng loạt bằng tấm ảnh)
# Không xuất lưới bông: chỉ xuất tâm, pháp tuyến, trục x, cỡ của từng bông (10 số thực), web vẽ bằng InstancedMesh.
# Phần này đọc đúng dạng lưới bông của cảnh cổng (mỗi bông 21 đỉnh, mỗi cánh rơi 12 đỉnh) - cảnh khác phải sửa lại.
def flowers(name, nv, i_ctr, i_x, i_a, i_b):
    o = bpy.data.objects[name]; me = o.data
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    M = np.array(o.matrix_world, np.float32); V = V @ M[:3, :3].T + M[:3, 3]
    F = V.reshape(-1, nv, 3); c0 = F[:, i_ctr]
    n = np.cross(F[:, i_a[0]] - F[:, i_a[1]], F[:, i_b[0]] - F[:, i_b[1]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    xv = F[:, i_x] - c0; xv -= (xv * n).sum(1, keepdims=True) * n; s = np.linalg.norm(xv, axis=1); xv /= s[:, None] + 1e-12
    return c0, n, xv, s, F
if CH['bong']:
    # bông: đỉnh 0 = tâm lõm (-0.16), đỉnh 1+i ở góc 2πi/20 theo hình 5 cánh khía; cánh rơi: đỉnh 0 = gốc, đỉnh 6 = đầu cánh (x 0.88)
    bl = []
    tpl = []
    for i in range(20):
        th = 2 * math.pi * i / 20; ph = ((th / (2 * math.pi / 5)) % 1.0 - 0.5) * 2
        tpl.append((0.38 + 0.62 * abs(math.cos(ph * math.pi / 2)) ** 0.6) - 0.17 * max(0, 1 - abs(ph) / 0.15))
    tpl = np.array(tpl, np.float32)
    for nm_ in CH['bong']['bong']:
        c0, n, xv, s, F = flowers(nm_, 21, 0, 1, (1, 11), (6, 16))
        rim = F[:, 1:] - F[:, :1]; inpl = rim - (rim * n[:, None]).sum(2, keepdims=True) * n[:, None]
        s = np.sqrt((inpl ** 2).sum(2).sum(1) / (tpl ** 2).sum())
        c = c0 + 0.16 * s[:, None] * n
        xv = inpl[:, 0] / (np.linalg.norm(inpl[:, 0], axis=1, keepdims=True) + 1e-12)
        bl.append(np.concatenate([c, n, xv, s[:, None]], 1))
        print('BONG', nm_, len(c), 'co', round(float(s.mean()), 4))
    B = np.concatenate(bl).astype(np.float32)
    c0, n, xv, s, _ = flowers(CH['bong']['canh_roi'], 12, 0, 6, (6, 0), (11, 1))
    s = s / 0.88
    Pt = np.concatenate([c0, n, xv, s[:, None]], 1).astype(np.float32)
    def to3(A):  # cột 0-2, 3-5, 6-8 là vector Blender -> three
        A = A.copy()
        for k in (0, 3, 6): A[:, k:k + 3] = np.stack([A[:, k], A[:, k + 2], -A[:, k + 1]], 1)
        return A
    B3, P3 = to3(B), to3(Pt)
    with open(os.path.join(RA, 'bong.bin'), 'wb') as f: f.write(B3.tobytes()); f.write(P3.tobytes())
    DATA['bong'] = {'so_bong': int(len(B3)), 'so_canh': int(len(P3)), 'so_float': 10}
    print('BONG_TONG', len(B3), 'CANH_ROI', len(P3))

# =================================================================== 4. NGƯỜI (tấm ảnh cắt nền, luôn quay về người xem)
# Mỗi người là một tấm phẳng đứng (mặt phẳng XZ cục bộ) có UV trỏ vào một vùng của tấm ảnh chung.
if CH['nguoi']:
    ppl = []
    for o in bpy.data.collections[CH['nguoi']['collection']].objects:
        me = o.data; co = [v.co.copy() for v in me.vertices]; uvd = me.uv_layers.active.data
        x0 = min(v.x for v in co); x1 = max(v.x for v in co); z0 = min(v.z for v in co); z1 = max(v.z for v in co)
        uL = uR = None; vs = []
        for li in range(len(me.loops)):
            vco = co[me.loops[li].vertex_index]; u, v = uvd[li].uv
            vs.append(v)
            if abs(vco.x - x0) < 1e-6: uL = u
            else: uR = u
        p = o.matrix_world.translation
        ppl.append([*b2t(p), round(x0, 4), round(x1, 4), round(z0, 4), round(z1, 4), round(uL, 5), round(uR, 5), round(min(vs), 5), round(max(vs), 5)])
    DATA['nguoi'] = ppl
    shutil.copy2(os.path.join(ROOT, CH['nguoi']['anh']), os.path.join(RA, 'nguoi.png'))
    print('NGUOI', len(ppl))

# =================================================================== 5. ĐIỂM NHÌN (camera)
cams = bpy.data.collections[cam_coll].all_objects if cam_coll else SC.objects
cams = sorted([o for o in cams if o.type == 'CAMERA'], key=lambda o: o.name)
BB += [o.matrix_world.translation[:2] for o in cams]
if CH['nguoi']: BB += [o.matrix_world.translation[:2] for o in bpy.data.collections[CH['nguoi']['collection']].objects]
bb = np.array(BB, np.float32)                                              # (x, y) Blender -> three: x0, x1, z0 = -y1, z1 = -y0
DATA['bien'] = [round(float(bb[:, 0].min()) - 2, 2), round(float(bb[:, 0].max()) + 2, 2), round(float(-bb[:, 1].max()) - 2, 2), round(float(-bb[:, 1].min()) + 2, 2)]
DATA['diem_nhin'] = [{'ten': o.name, 'vi_tri': b2t(o.matrix_world.translation), 'huong': b2t(o.matrix_world.to_3x3() @ Vector((0, 0, -1))),
                      'lens': round(o.data.lens, 2)} for o in cams]
if not DATA['diem_nhin']:
    print('CANH BAO: không có camera nào; trang sẽ đứng ở mép cảnh. Nên đặt vài camera ở các góc đẹp.')
    cx = (DATA['bien'][0] + DATA['bien'][1]) / 2; cz = DATA['bien'][3] - 2
    DATA['diem_nhin'] = [{'ten': 'Mac_Dinh', 'vi_tri': [round(cx, 2), 1.65, round(cz, 2)], 'huong': [0, 0, -1], 'lens': 24}]
print('DIEM_NHIN', [c['ten'] for c in DATA['diem_nhin']])

# =================================================================== 6. TRỜI + MẶT TRỜI
def env_roll(img, theta):
    """Ảnh equirect của Blender + nút Mapping xoay theta quanh trục z -> ảnh cho three (không phải xoay thêm).
    Cycles: u = 0.5 - atan2(y, x) / 2π ; three: u = atan2(z, x) / 2π + 0.5  => chỉ cần cuộn ảnh theo cột."""
    a = img_np(img); W = a.shape[1]
    sh = int(round(-W * theta / (2 * math.pi))) % W
    return np.roll(a, -sh, axis=1)
def goc_mapping(env):
    v = env.inputs['Vector']
    if v.links and v.links[0].from_node.type == 'MAPPING':
        mp = v.links[0].from_node; z = mp.inputs['Rotation'].default_value[2]
        return -z if mp.vector_type == 'TEXTURE' else z
    return 0.0
def doc_world():
    """-> (ảnh ánh sáng, góc, ảnh nền, góc, cường độ, màu nền nếu không có ảnh)."""
    w = SC.world
    if not w or not w.node_tree: return None, 0, None, 0, 1.0, (0.05, 0.05, 0.05)
    nodes = w.node_tree.nodes; bg = next((n for n in nodes if n.type == 'BACKGROUND'), None)
    manh = bg.inputs['Strength'].default_value if bg and not bg.inputs['Strength'].links else 1.0
    envs = [n for n in nodes if n.type == 'TEX_ENVIRONMENT' and n.image]
    if not envs:
        col = tuple(bg.inputs['Color'].default_value[:3]) if bg else tuple(w.color)
        return None, 0, None, 0, manh, col
    sang = nen = envs[0]
    for n in nodes:                                   # Light Path "Is Camera Ray" trộn 2 ảnh: A = ánh sáng, B = nền camera thấy
        if n.type in ('MIX', 'MIX_SHADER'):
            f = n.inputs[0]
            if f.links and f.links[0].from_node.type == 'LIGHT_PATH' and f.links[0].from_socket.name == 'Is Camera Ray':
                vao = [i for i in n.inputs[1:] if i.links]
                if len(vao) == 2:
                    a = ve_nguon(vao[0], 'TEX_ENVIRONMENT'); b = ve_nguon(vao[1], 'TEX_ENVIRONMENT')
                    if a and b: sang, nen = a, b
    return sang.image, goc_mapping(sang), nen.image, goc_mapping(nen), manh, None
DEG = math.pi / 180
im_s, th_s, im_n, th_n, manh, mau_nen = doc_world()
if CH['hdr_anh_sang']: im_s = bpy.data.images.load(os.path.join(ROOT, CH['hdr_anh_sang'][0]), check_existing=True); th_s = CH['hdr_anh_sang'][1] * DEG
if CH['hdr_nen']: im_n = bpy.data.images.load(os.path.join(ROOT, CH['hdr_nen'][0]), check_existing=True); th_n = CH['hdr_nen'][1] * DEG
EXPO = 2 ** SC.view_settings.exposure
if im_s is not None: E = env_roll(im_s, th_s) * manh
else: E = np.ones((256, 512, 3), np.float32) * np.array(mau_nen, np.float32) * manh
H, W = E.shape[:2]
el = (np.arange(H) + 0.5) / H * math.pi - math.pi / 2                     # hàng 0 = đáy
dOm = (2 * math.pi / W) * (math.pi / H) * np.cos(el)[:, None]              # góc khối của mỗi điểm ảnh
mt = [o for o in SC.objects if o.type == 'LIGHT' and o.data.type == 'SUN' and not o.hide_render]
if mt:
    # có đèn Sun trong cảnh: dùng luôn (cường độ W/m² của Blender = cường độ DirectionalLight của three)
    s = mt[0]; sd = np.array(b2t(s.matrix_world.to_3x3() @ Vector((0, 0, 1))), np.float32); sd /= np.linalg.norm(sd)
    Esun = np.array(s.data.color[:], np.float32) * s.data.energy; E2 = E
    print('MAT_TROI tu den Sun', s.name)
else:
    # không có: tách mặt trời khỏi HDR thành đèn có bóng. Cường độ = Σ L·dΩ của các điểm ảnh mặt trời, rồi che chỗ đó trong ảnh
    lum = E @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    iy, ix = np.unravel_index(np.argmax(lum), lum.shape)
    ry, rx = int(H * 80 / 2048), int(W * 160 / 4096)                       # cửa sổ quanh mặt trời (theo ảnh 4K)
    sky_ref = np.median(lum[max(0, iy - ry):iy + ry, max(0, ix - rx):ix + rx])
    sun = lum > max(40 * sky_ref, 0.25 * lum.max())
    if lum.max() <= 0 or not sun.any(): sun = np.zeros_like(lum, bool); sun[iy, ix] = lum.max() > 0
    Esun = (E[sun] * dOm.repeat(W, 1)[sun][:, None]).sum(0)
    w_ = lum[sun] * dOm.repeat(W, 1)[sun]
    yy, xx = np.nonzero(sun)
    u3 = (xx + 0.5) / W; v3 = (yy + 0.5) / H
    az = (u3 * 2 - 1) * math.pi; elv = (v3 - 0.5) * math.pi                   # three: atan2(z, x) = az, asin(y) = elv
    dvec = np.stack([np.cos(elv) * np.cos(az), np.sin(elv), np.cos(elv) * np.sin(az)], 1)
    sd = (dvec * w_[:, None]).sum(0)
    if np.linalg.norm(sd) < 1e-9: sd = np.array([0.3, 0.8, 0.5], np.float32); Esun = np.zeros(3, np.float32)   # trời không có mặt trời
    sd /= np.linalg.norm(sd)
    qy, qx = int(H * 60 / 2048), int(W * 120 / 4096)
    E2 = E.copy(); E2[sun] = np.median(E[max(0, iy - qy):iy + qy, max(0, ix - qx):ix + qx].reshape(-1, 3), 0)
save_hdr(os.path.join(RA, 'moi_truong.hdr'), resize(E2, 1024))
# nền trời: ảnh JPG sRGB. three không áp tone mapping cho nền này nên nhân sẵn độ phơi sáng vào ảnh
if im_n is not None: E3 = env_roll(im_n, th_n) * manh
else: E3 = E
save_np(os.path.join(RA, 'troi.jpg'), srgb_(np.clip(resize(E3, 4096) * EXPO, 0, 1)), q=90)
DATA['mat_troi'] = {'huong': [round(float(x), 5) for x in sd], 'chieu_sang': [round(float(x), 4) for x in Esun], 'do_cao': round(math.degrees(math.asin(float(sd[1]))), 2)}
DATA['phoi_sang'] = round(EXPO, 4)
print('MAT_TROI', DATA['mat_troi'], 'phoi sang', EXPO)

# =================================================================== 7. SÂN (mặt phẳng lớn do web tự vẽ, dán ảnh lặp)
if CH['vat_lieu_san']:
    info = anh_lap(bpy.data.materials[CH['vat_lieu_san']])
    if not info or not info['mapping']: raise SystemExit('vat_lieu_san phải dán ảnh lặp qua nút Mapping')
    d = nhuom(lin(resize(img_np(info['anh']), CH['co_anh'])), info)
    save_np(os.path.join(RA, 'san.jpg'), srgb_(d))
    if info['nor']: save_np(os.path.join(RA, 'san_n.jpg'), resize(img_np(info['nor']), CH['co_anh']))
    DATA['san'] = {'o_met': round(1 / info['mapping'].inputs['Scale'].default_value[0], 4), 'phap_tuyen': bool(info['nor'])}

# =================================================================== 8. ĐÈN BAN ĐÊM (toạ độ Blender, công suất W; web tự đổi đơn vị)
def gop_den(ds, r):
    """Gộp đèn cùng loại, gần cùng màu, cách nhau dưới r mét: vị trí/hướng trung bình theo công suất, công suất cộng lại."""
    out = []
    for d in ds:
        for g in out:
            if g['loai'] == d['loai'] and max(abs(a - b) for a, b in zip(g['mau'], d['mau'])) < 0.05 and \
               math.dist(g['_tam'], d['vi_tri']) < r:
                wt = g['w'] + d['w']
                g['_tam'] = [(a * g['w'] + b * d['w']) / wt for a, b in zip(g['_tam'], d['vi_tri'])]
                if 'huong' in d: g['huong'] = [(a * g['w'] + b * d['w']) / wt for a, b in zip(g['huong'], d['huong'])]
                g['w'] = wt; g['goc'] = max(g.get('goc', 0), d.get('goc', 0)); break
        else: out.append(dict(d, _tam=list(d['vi_tri'])))
    for g in out:
        g['vi_tri'] = [round(x, 3) for x in g.pop('_tam')]
        if 'huong' in g: L = math.sqrt(sum(x * x for x in g['huong'])) or 1; g['huong'] = [round(x / L, 3) for x in g['huong']]
        g['w'] = round(g['w'], 1)
    return out
dc = CH['collection_den_dem']
if dc and dc in bpy.data.collections:
    ds = []
    for o in bpy.data.collections[dc].all_objects:
        if o.type != 'LIGHT' or o.data.type == 'SUN': continue
        L = o.data; d = {'ten': o.name, 'vi_tri': [round(x, 3) for x in o.matrix_world.translation], 'w': round(L.energy, 2), 'mau': [round(x, 3) for x in L.color]}
        if L.type != 'POINT': d['huong'] = [round(x, 3) for x in (o.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()]
        if L.type == 'POINT': d['loai'] = 'diem'
        elif L.type == 'SPOT': d.update(loai='roi', goc=round(math.degrees(L.spot_size), 1), mem=round(L.spot_blend, 2))
        else: d.update(loai='vung', goc=round(min(120.0, math.degrees(getattr(L, 'spread', math.pi))), 1))   # đèn vùng -> đèn rọi
        ds.append(d)
    if CH['gop_den_m'] > 0: n0 = len(ds); ds = gop_den(ds, CH['gop_den_m']); print('GOP_DEN', n0, '->', len(ds))
    DATA['den_dem'] = ds
    print('DEN_DEM', len(ds))

# =================================================================== GHI du_lieu.json (kèm dung lượng tệp cho thanh tải)
DATA['kich_thuoc'] = {k: os.path.getsize(os.path.join(RA, k)) for k in sorted(os.listdir(RA))
                      if os.path.isfile(os.path.join(RA, k)) and k != 'du_lieu.json' and not k.startswith('.')}
json.dump(DATA, open(os.path.join(RA, 'du_lieu.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('XONG', RA, {k: v // 1000 for k, v in DATA['kich_thuoc'].items()}, 'KB')
