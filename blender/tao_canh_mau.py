# Dựng một cảnh mẫu nhỏ để thử cả quy trình khi chưa có cảnh của mình (khoảng 2 giây):
#   blender -b --factory-startup -P blender/tao_canh_mau.py -- canh_mau/canh_mau.blend
#   blender -b canh_mau/canh_mau.blend -P blender/xuat_web.py
#
# Cảnh có đủ những thứ xuat_web.py đọc theo mặc định:
#   - collection "Canh": sân, đình nhỏ, ghế, cây (cây là bản sao của collection "MauCay", để thử phần xuất bản sao)
#   - collection "Camera": 3 camera = 3 điểm nhìn (nút bay tới trên trang)
#   - collection "DenDem": đèn ban đêm (tắt khi render ban ngày, trang web vẫn lấy để dựng chế độ đêm)
#   - World: ảnh HDRI forest.exr đi kèm Blender (CC0, Poly Haven) + một đèn Sun làm mặt trời
import bpy, sys, os, math
from mathutils import Vector

ra = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 1 else 'canh_mau.blend'
ra = os.path.abspath(ra); os.makedirs(os.path.dirname(ra), exist_ok=True)

# cảnh trống
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
SC = bpy.context.scene
SC.unit_settings.system = 'METRIC'
def coll(ten, cha=None):
    c = bpy.data.collections.new(ten); (cha or SC.collection).children.link(c); return c
C_CANH, C_CAM, C_DEN, C_MAU = coll('Canh'), coll('Camera'), coll('DenDem'), coll('MauCay')

def vat_lieu(ten, mau, nham=0.6, phat=None):
    m = bpy.data.materials.new(ten)
    if m.node_tree is None: m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*mau, 1); b.inputs['Roughness'].default_value = nham
    if phat: b.inputs['Emission Color'].default_value = (*phat[0], 1); b.inputs['Emission Strength'].default_value = phat[1]
    return m
VL = dict(san=vat_lieu('San_Da', (0.22, 0.21, 0.19), 0.85), go=vat_lieu('Go_Do', (0.42, 0.06, 0.03), 0.5),
          mai=vat_lieu('Mai_Ngoi', (0.08, 0.08, 0.09), 0.55), da=vat_lieu('Da_Xam', (0.33, 0.32, 0.3), 0.8),
          ghe=vat_lieu('Go_Ghe', (0.32, 0.18, 0.09), 0.6), den=vat_lieu('DenLong_Giay', (0.9, 0.55, 0.3), 0.7, ((1.0, 0.6, 0.3), 0.5)),
          la=vat_lieu('La_Cay', (0.07, 0.2, 0.06), 0.8), than=vat_lieu('Than_Cay', (0.17, 0.11, 0.07), 0.9))

def dat(o, c, m=None, ten=None):
    for cc in list(o.users_collection): cc.objects.unlink(o)
    c.objects.link(o)
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if ten: o.name = ten
    return o
def hop(ten, tam, co, m, c=C_CANH):
    bpy.ops.mesh.primitive_cube_add(size=1, location=tam); o = bpy.context.object; o.scale = co
    bpy.ops.object.transform_apply(scale=True); return dat(o, c, m, ten)
def tru(ten, tam, r, h, m, c=C_CANH, n=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=tam); o = bpy.context.object
    bpy.ops.object.shade_smooth(); return dat(o, c, m, ten)

# sân và lối đi
bpy.ops.mesh.primitive_plane_add(size=200); dat(bpy.context.object, C_CANH, VL['san'], 'San')
hop('Loi_Di', (0, -6, 0.02), (2.4, 12, 0.04), VL['da'])
# đình nhỏ: nền, 4 cột, 2 dầm, mái
hop('Dinh_Nen', (0, 0, 0.05), (5.2, 5.2, 0.1), VL['da'])                 # nền thấp: đi lên được
for i, (x, y) in enumerate([(-2, -2), (2, -2), (-2, 2), (2, 2)]): tru(f'Dinh_Cot_{i}', (x, y, 1.75), 0.14, 2.9, VL['go'])
hop('Dinh_Dam_Truoc', (0, -2, 3.15), (4.6, 0.25, 0.3), VL['go']); hop('Dinh_Dam_Sau', (0, 2, 3.15), (4.6, 0.25, 0.3), VL['go'])
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=4.3, radius2=0.25, depth=1.6, location=(0, 0, 4.1), rotation=(0, 0, math.pi / 4))
dat(bpy.context.object, C_CANH, VL['mai'], 'Dinh_Mai')
# đèn lồng treo dưới dầm trước, ghế hai bên lối
for i, x in enumerate((-1.2, 0, 1.2)): tru(f'DenLong_{i}', (x, -2, 2.6), 0.2, 0.42, VL['den'], n=16)
for i, x in enumerate((-2.2, 2.2)): hop(f'Ghe_{i}', (x, -7, 0.25), (0.5, 2.2, 0.5), VL['ghe'])

# cây mẫu (đặt trong MauCay, collection này tắt khỏi view layer) rồi nhân bản bằng collection instance
tru('Cay_Than', (0, 0, 1.2), 0.18, 2.4, VL['than'], C_MAU, 12)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.6, location=(0, 0, 3.2)); dat(bpy.context.object, C_MAU, VL['la'], 'Cay_Tan')
bpy.context.view_layer.layer_collection.children['MauCay'].exclude = True
for i, (x, y, s) in enumerate([(-7, -3, 1.0), (7, -2, 1.2), (-6, 5, 1.1), (6, 6, 0.9), (-9, -10, 1.3), (9, -11, 1.0)]):
    e = bpy.data.objects.new(f'CayBanSao_{i}', None); e.instance_type = 'COLLECTION'; e.instance_collection = C_MAU
    e.location = (x, y, 0); e.scale = (s, s, s); e.rotation_euler = (0, 0, i * 1.3); C_CANH.objects.link(e)

# camera = điểm nhìn (tên camera hiện thành nút; đặt tên đẹp trong src/cau_hinh.js TEN_DIEM_NHIN)
def cam(ten, vi_tri, nhin, lens=24):
    cd = bpy.data.cameras.new(ten); cd.lens = lens; o = bpy.data.objects.new(ten, cd); C_CAM.objects.link(o)
    o.location = vi_tri; o.rotation_euler = (Vector(nhin) - Vector(vi_tri)).to_track_quat('-Z', 'Y').to_euler(); return o
SC.camera = cam('CAM_01_LoiVao', (0, -14, 1.6), (0, 0, 1.8))
cam('CAM_02_GocCheo', (8.5, -8.5, 1.7), (0, 0, 2.0))
cam('CAM_03_TrenCao', (-10, -12, 6.5), (0, 0, 1.5), 20)

# mặt trời + đèn đêm
sd = bpy.data.lights.new('MatTroi', 'SUN'); sd.energy = 2.6; sd.color = (1.0, 0.93, 0.82); sd.angle = math.radians(1.5)
s = bpy.data.objects.new('MatTroi', sd); C_CANH.objects.link(s); s.rotation_euler = (math.radians(50), 0, math.radians(35))
def den(ten, loai, vi_tri, w, mau, nhin=None, goc=60):
    ld = bpy.data.lights.new(ten, loai); ld.energy = w; ld.color = mau
    if loai == 'SPOT': ld.spot_size = math.radians(goc); ld.spot_blend = 0.5
    o = bpy.data.objects.new(ten, ld); C_DEN.objects.link(o); o.location = vi_tri; o.hide_render = True
    if nhin: o.rotation_euler = (Vector(nhin) - Vector(vi_tri)).to_track_quat('-Z', 'Y').to_euler()
for i, x in enumerate((-1.2, 0, 1.2)): den(f'Den_Long_{i}', 'POINT', (x, -2.35, 2.6), 40, (1.0, 0.62, 0.32))
den('Den_Roi_Dinh', 'SPOT', (0, -9, 0.3), 600, (1.0, 0.8, 0.55), nhin=(0, 0, 2.6), goc=45)
den('Den_Ghe', 'AREA', (0, -7, 2.8), 150, (1.0, 0.75, 0.5), nhin=(0, -7, 0))

# bầu trời: HDRI đi kèm Blender
w = bpy.data.worlds.new('BauTroi'); SC.world = w
if w.node_tree is None: w.use_nodes = True
nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
env = nt.nodes.new('ShaderNodeTexEnvironment')
hdri = os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world', 'forest.exr')
if not os.path.exists(hdri):                                     # bản Blender cũ để ảnh ở chỗ khác: tìm trong mọi thư mục studiolights
    hdri = next((os.path.join(d, 'forest.exr') for d in bpy.utils.studiolight_paths() if os.path.exists(os.path.join(d, 'forest.exr'))), None) if hasattr(bpy.utils, 'studiolight_paths') else None
if not hdri or not os.path.exists(hdri): raise SystemExit('Không thấy forest.exr đi kèm Blender: đặt một ảnh HDRI bất kỳ vào World bằng tay.')
env.image = bpy.data.images.load(hdri)
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = math.radians(120); tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector']); nt.links.new(env.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 0.8
SC.view_settings.view_transform = 'Standard'; SC.view_settings.exposure = 0

bpy.ops.wm.save_as_mainfile(filepath=ra)
print('DA_TAO', ra)
