"""Build all 13 meshes against one shared rig. Run in Blender's background mode."""

import sys
from pathlib import Path

import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
sys.dont_write_bytecode = True
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
import clothes
import sculpt as sc
from motion import KNUCKLES, MOUTH, animate, fingers, smooth

P = V((0, 0, 0.883))
N = V((0, -0.008, 1.378))
EI = V((0, -0.229, 1.551))
rigdata = bpy.data.armatures.new('Office • walk and sit')
obj = bpy.data.objects.new('Rig', rigdata)
scene.collection.objects.link(obj)
rigdata.display_type = 'OCTAHEDRAL'
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
order = []


def bone(n, a, b, p=None):
    j = rigdata.edit_bones.new(n)
    j.head = a
    j.tail = b
    if p:
        j.parent = rigdata.edit_bones[p]
    order.append(n)


bone('Pelvis', P, P + V((0, 0, 0.081)))
bone('Chest', P, N, 'Pelvis')
bone('Head', N, N + V((0, 0, 0.43)), 'Chest')
bone('Blink', EI, EI + V((0, 0, 0.057)), 'Head')
bone('Smile', MOUTH, MOUTH + V((0, 0, 0.029)), 'Head')
bone('Brow', (0, -0.22, 1.628), (0, -0.22, 1.675), 'Head')
joints = {}
for s in [-1, 1]:
    u = '.L' if s == 1 else '.R'
    A = V((s * 0.103, 0, P.z))
    B = V((s * 0.121, s * 0.027 - 0.02, 0.497))
    D = V((s * 0.132, s * 0.037, 0.109))
    S = V((s * 0.202, 0, 1.298))
    E = V((s * 0.303, 0.004, 1.067))
    W = V((s * 0.311, -0.065, 0.847))
    joints[s] = (u, A, B, D, S, E, W)
    bone('Thigh' + u, A, B, 'Pelvis')
    bone('Shin' + u, B, D, 'Thigh' + u)
    bone('Shoe' + u, D, D + V((0, -0.16, -0.052)), 'Shin' + u)
    bone('Arm' + u, S, E, 'Chest')
    bone('Forearm' + u, E, W, 'Arm' + u)
    bone('Hand' + u, W, W + V((0, -0.01, -0.123)), 'Forearm' + u)
    for _, key, base, _ in fingers(s):
        bone(key, base, base + V((0, 0, -0.063)), 'Hand' + u)
bpy.ops.object.mode_set(mode='OBJECT')


def getgroups(o, root):
    names = []
    while o and o != root:
        names.append(o.name)
        o = o.parent
    return names


def bones(item, root):
    path = getgroups(item, root)
    n = path[0]
    group = path[-1]
    if group.startswith(('03', '04')):
        if n.startswith('Brow'):
            return ['Brow']
        if n.startswith('Half smile'):
            return ['Smile']
        return ['Blink' if n.startswith(('Eye', 'Catchlight', 'Reflected light')) else 'Head']
    if 'Chinos' in group:
        u = '.' + group[0]
        if any(k.startswith('Sneaker') for k in path):
            return ['Shoe' + u]
        return ['Pelvis', 'Thigh' + u, 'Shin' + u]
    if 'Arm' in group:
        u = '.' + group[0]
        if n.startswith(('Relaxed finger', 'Thumb')):
            key = 'Thumb' if n.startswith('Thumb') else list(KNUCKLES)[int(n.split()[2].split('.')[0]) - 1]
            return [key if u == '.R' else key + '.L']
        if any(k.startswith('Palm') for k in path):
            return ['Hand' + u]
        if n.startswith('Sleeve'):
            return ['Arm' + u]
        return ['Arm' + u, 'Forearm' + u, 'Hand' + u]
    return ['Pelvis', 'Chest']


def weights(names, v):
    if len(names) == 1:
        return [1]
    z = v.z
    if names[-1] == 'Chest':
        w = smooth(0.868, 1.099, z)
        return [1 - w, w]
    if names[0] == 'Pelvis':
        p = smooth(0.759, 0.915, z)
        calf = 1 - smooth(0.41, 0.576, z)
        return [p, 1 - p - calf, calf]
    j = smooth(0.966, 1.169, z)
    f = 1 - smooth(0.824, 0.877, z)
    return [j, 1 - j - f, f]


def read_logo():
    # Preserve the supplied wordmark as a mesh. There is no external texture request.
    bpy.ops.import_curve.svg(filepath=str(here / 'jennifer-logo-gnb-white.svg'))
    curve = next(ob for ob in scene.objects if ob.type == 'CURVE')
    curve.data.resolution_u = 3
    curve.data.fill_mode = 'BOTH'
    bpy.context.view_layer.update()
    flat = curve.to_mesh()
    flat.calc_loop_triangles()
    xx = [v.co.x for v in flat.vertices]
    yy = [v.co.y for v in flat.vertices]
    # Center the artwork in units of its width, keeping the original aspect ratio.
    cx = (min(xx) + max(xx)) * 0.5
    cy = (min(yy) + max(yy)) * 0.5
    width = max(xx) - min(xx)
    pairs = [((x - cx) / width, (y - cy) / width) for x, y in zip(xx, yy)]
    faces = [
        tuple(tri.vertices) if tri.normal.z > 0 else tuple(reversed(tri.vertices))
        for tri in flat.loop_triangles
    ]
    curve.to_mesh_clear()
    bpy.data.objects.remove(curve, do_unlink=True)
    return pairs, faces


logo, letters = read_logo()
white = sc.mat('White ink', 'ffffff')
backing = sc.mat('Woven navy', '303450')
paint = sc.mat('Character', 'ffffff', 0.58, 0.24)
nd = paint.node_tree.nodes
clr = nd.new('ShaderNodeVertexColor')
clr.layer_name = 'Fabric'
paint.node_tree.links.new(clr.outputs['Color'], nd.get('Principled BSDF').inputs['Base Color'])


def shirt_print(name, tee):
    cloth = next(x for x in tee.children if x.name.startswith('T-shirt'))
    bvh = BVHTree.FromObject(cloth, bpy.context.evaluated_depsgraph_get())

    # Positive X is the wearer's left. Place both layers below the collar.
    logo_width = 0.128

    def front(u, v, offset):
        x = 0.100 + u * logo_width
        z = 1.215 + v * logo_width
        p = bvh.ray_cast((x, -0.4, z), (0, 1, 0))[0]
        return x, p.y - offset, z

    # Light fabrics get a dark woven patch so the white lettering stays legible.
    if name in ('aaron', 'aiden', 'alvin', 'chalse', 'kevin', 'sam'):
        verts = []
        faces = []
        for v, half_width in [
            (-0.17, 0.52),
            (-0.15, 0.555),
            (-0.10, 0.57),
            (0.10, 0.57),
            (0.15, 0.555),
            (0.17, 0.52),
        ]:
            for i in range(21):
                j = len(verts)
                verts.append(front((i / 10 - 1) * half_width, v, 0.003))
                if i and j > 21:
                    faces.append((j - 22, j - 21, j, j - 1))
        sc.mesh('Logo patch', verts, faces, backing, tee)
    sc.mesh('JENNIFER', [front(u, v, 0.007) for u, v in logo], letters, white, tee)


def fabric(name, item):
    m = item.data.materials[0]
    if name in clothes.palette:
        shirt, sleeve, pants = map(sc.col, clothes.palette[name])
        if m == sc.jersey:
            return sleeve if item.name.startswith('Sleeve') else shirt
        if m == sc.rib or m == sc.stitch:
            return sc.mix(shirt, sc.col('1e1930'), 0.17)
        if m == sc.pants:
            return pants
        if m == sc.hems or m == sc.olive:
            return sc.mix(pants, sc.col('151125'), 0.24)
    return tuple(m.diffuse_color)


def member(name):
    root = sc.host('Bind pose')
    tee = sc.tee(root)
    sc.headbuild(root, name)
    arms = {}
    for side in (-1, 1):
        sc.legs(root, side)
        arms[side] = sc.armshape(root, side)
    clothes.dress(name, root, tee, arms)
    shirt_print(name, tee)
    root.scale = (0.972,) * 3
    # One skinned draw call per member. Keep the cheek tint in the same
    # linear colour attribute as the clothing, face and embroidered details.
    dg = bpy.context.evaluated_depsgraph_get()
    vertices = []
    polys = []
    skin = {n: [] for n in order}
    colors = []
    for item in root.children_recursive:
        if item.type != 'MESH':
            continue
        names = bones(item, root)
        color = fabric(name, item)
        ev = item.evaluated_get(dg)
        m = ev.to_mesh(preserve_all_data_layers=True, depsgraph=dg)
        off = len(vertices)
        attr = m.color_attributes.get('Complexion')
        for v in m.vertices:
            w = ev.matrix_world @ v.co
            for k, g in zip(names, weights(names, w)):
                if g > 0.000001:
                    skin[k].append((len(vertices), g))
            vertices.append(tuple(w))
            colors.extend(attr.data[v.index].color if attr else color)
        for f in m.polygons:
            polys.append(tuple(off + i for i in f.vertices))
        ev.to_mesh_clear()
    assert all(skin.values())
    bpy.data.batch_remove(ids=[root, *root.children_recursive])
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], polys)
    data.update()
    data.materials.append(paint)
    data.polygons.foreach_set('use_smooth', [True] * len(polys))
    attr = data.color_attributes.new(name='Fabric', type='FLOAT_COLOR', domain='POINT')
    attr.data.foreach_set('color', colors)
    body = bpy.data.objects.new(name, data)
    scene.collection.objects.link(body)
    body.parent = obj
    for n in order:
        vg = body.vertex_groups.new(name=n)
        pure = [i for i, w in skin[n] if w >= 0.999999]
        if pure:
            vg.add(pure, 1, 'REPLACE')
        for i, w in skin[n]:
            if w < 0.999999:
                vg.add([i], w, 'REPLACE')
    md = body.modifiers.new('Articulated skin', 'ARMATURE')
    md.object = obj
    print(name, len(vertices), 'vertices', flush=True)
    return body


output = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
models = [member(name) for name in sorted(['david', *clothes.palette])]
actions = animate(obj, joints, P, N, [model.name for model in models])
bpy.ops.export_scene.gltf(
    filepath=str(output / 'members.glb'),
    export_format='GLB',
    export_yup=True,
    export_animations=True,
    export_animation_mode='ACTIONS',
    export_frame_range=False,
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_skins=True,
    export_morph=False,
    export_lights=False,
    export_cameras=False,
)
# The editable project opens with David visible. Switch meshes in the outliner.
for model in models:
    model.hide_set(model.name != 'david')
    model.hide_render = model.name != 'david'
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.overlay.show_overlays = False
        space.shading.color_type = 'VERTEX'
        space.region_3d.view_perspective = 'ORTHO'
        space.region_3d.view_distance = 3.02
        space.region_3d.view_location = V((0, 0, 0.94))
        space.region_3d.view_rotation = V((2, -7, 1.7)).to_track_quat('Z', 'Y')
obj.animation_data.action = actions[10]
scene.frame_end = int(actions[10].frame_range[1])
scene.frame_set(36)
bpy.ops.wm.save_as_mainfile(filepath=str(output / 'members.blend'), compress=True)
