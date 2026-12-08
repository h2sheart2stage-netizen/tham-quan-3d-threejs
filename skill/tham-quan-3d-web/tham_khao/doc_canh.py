# Đọc nhanh một cảnh Blender trước khi xuất web: collection, số mặt, camera, đèn, World, vật liệu, bản sao.
#   blender -b canh.blend -P doc_canh.py
# In ra JSON (dòng bắt đầu bằng DOC_CANH) để agent đọc và quyết định cấu hình xuất. Không sửa, không lưu file.
import bpy, json, math

SC = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
out = {'file': bpy.data.filepath, 'blender': bpy.app.version_string, 'don_vi': SC.unit_settings.system,
       'ti_le_don_vi': SC.unit_settings.scale_length, 'engine': SC.render.engine,
       'phoi_sang': SC.view_settings.exposure, 'view_transform': SC.view_settings.view_transform}

def dem_mat(ob):
    try:
        e = ob.evaluated_get(dg); me = e.to_mesh()
        n = sum(len(p.vertices) - 2 for p in me.polygons); e.to_mesh_clear(); return n
    except Exception: return 0

def duyet(c, sau=0):
    obs = [o for o in c.objects]
    lop = bpy.context.view_layer.layer_collection
    def tim(lc):
        if lc.collection == c: return lc
        for x in lc.children:
            r = tim(x)
            if r: return r
    lc = tim(lop)
    r = {'ten': c.name, 'so_vat': len(obs), 'loai': {}, 'tam_giac': 0, 'tat_view_layer': bool(lc and lc.exclude),
         'tat_render': c.hide_render, 'con': [duyet(x, sau + 1) for x in c.children]}
    for o in obs:
        r['loai'][o.type] = r['loai'].get(o.type, 0) + 1
        if o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META') and not o.hide_render: r['tam_giac'] += dem_mat(o)
    r['tam_giac_ca_con'] = r['tam_giac'] + sum(x['tam_giac_ca_con'] for x in r['con'])
    return r
out['collection'] = [duyet(c) for c in SC.collection.children]
out['vat_ngoai_collection'] = [o.name for o in SC.collection.objects]

ban_sao = {}
for ins in dg.object_instances:
    if ins.is_instance and ins.parent:
        k = (ins.parent.original.name.rstrip('0123456789.')[:40], ins.object.original.name)
        ban_sao[k] = ban_sao.get(k, 0) + 1
out['ban_sao'] = [{'cha_dau_ten': a, 'vat': b, 'so': n} for (a, b), n in sorted(ban_sao.items(), key=lambda x: -x[1])[:30]]

out['camera'] = []
for o in sorted((o for o in SC.objects if o.type == 'CAMERA'), key=lambda o: o.name):
    p = o.matrix_world.translation
    out['camera'].append({'ten': o.name, 'vi_tri': [round(x, 2) for x in p], 'lens': round(o.data.lens, 1),
                          'collection': [c.name for c in o.users_collection]})

out['den'] = []
for o in SC.objects:
    if o.type == 'LIGHT':
        out['den'].append({'ten': o.name, 'loai': o.data.type, 'w': round(o.data.energy, 1), 'mau': [round(x, 2) for x in o.data.color],
                           'vi_tri': [round(x, 2) for x in o.matrix_world.translation], 'tat_render': o.hide_render,
                           'collection': [c.name for c in o.users_collection]})

w = SC.world; out['world'] = None
if w and w.node_tree:
    nut = []
    for n in w.node_tree.nodes:
        d = {'ten': n.name, 'loai': n.type}
        if n.type == 'TEX_ENVIRONMENT' and n.image: d['anh'] = n.image.filepath; d['co'] = list(n.image.size)
        if n.type == 'MAPPING': d['xoay_z_do'] = round(math.degrees(n.inputs['Rotation'].default_value[2]), 2)
        if n.type == 'BACKGROUND': d['cuong_do'] = n.inputs['Strength'].default_value
        d['vao'] = {i.name: [l.from_node.name + '.' + l.from_socket.name for l in i.links] for i in n.inputs if i.links}
        nut.append(d)
    out['world'] = {'ten': w.name, 'nut': nut}

vl = []
for m in bpy.data.materials:
    if m.users == 0 or not m.node_tree: continue
    loai = sorted({n.type for n in m.node_tree.nodes} - {'OUTPUT_MATERIAL', 'BSDF_PRINCIPLED', 'TEX_COORD', 'MAPPING', 'NORMAL_MAP', 'TEX_IMAGE'})
    anh = [n.image.filepath for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    vl.append({'ten': m.name, 'dung': m.users, 'anh': anh[:3], 'nut_thu_tuc': loai[:8]})
out['vat_lieu'] = vl
out['tong_tam_giac'] = sum(c['tam_giac_ca_con'] for c in out['collection'])   # chưa tính bản sao (cây, bụi...)
print('DOC_CANH ' + json.dumps(out, ensure_ascii=False))
