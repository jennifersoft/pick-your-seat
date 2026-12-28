"""A task chair in metres. Export the five batches used by chairs.ts."""

import sys
from math import copysign, cos, exp, sin, tau
from pathlib import Path
from random import Random

import bmesh
import bpy
from mathutils import Vector as V

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
scene = bpy.context.scene
paint = bpy.data.materials.new("Finish")
paint.use_nodes = True
nodes = paint.node_tree.nodes
color = nodes.new("ShaderNodeVertexColor")
color.layer_name = "Finish"
paint.node_tree.links.new(color.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])

# Model in the game's local frame (+Y up, +Z towards the back of the chair).
ivory, trim, alloy, graphite, rubber = "F3F2EC", "C9CBC6", "919998", "464948", "282C30"
points, faces, colors = [], [], []


def power(x, n):
    return copysign(abs(x) ** n, x)


def shell(t, n=0.48):
    return power(cos(t), n), power(sin(t), n)


def loft(rows, finish, close=False, cap_end=True):
    offset = len(points)
    w = len(rows[0])
    rgb = tuple(((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex(finish))
    for row in rows:
        for x, y, z in row:
            points.append((x, -z, y))
            colors.extend((*rgb, 1))
    for j in range(len(rows) if close else len(rows) - 1):
        a = offset + j * w
        b = offset + (j + 1) % len(rows) * w
        for i in range(w):
            k = (i + 1) % w
            faces.append((a + i, a + k, b + k, b + i))
    if not close:
        faces.append(tuple(range(offset, offset + w)))
        if cap_end:
            faces.append(tuple(range(len(points) - w, len(points))))


def tube(path, finish, radius, axis=(1, 0, 0), segments=8, close=False, n=1):
    """Sweep a tapered, oval section along the centreline."""
    path = [V(p) for p in path]
    rows = []
    for i, p in enumerate(path):
        a = path[i - 1] if close or i else p
        b = path[(i + 1) % len(path)] if close or i < len(path) - 1 else p
        v = (b - a).cross(V(axis)).normalized()
        u = v.cross(b - a).normalized()
        x, y = radius[i] if isinstance(radius, list) else radius
        rows.append(
            [
                p + u * (s * x) + v * (t * y)
                for s, t in (shell(j * tau / segments, n) for j in range(segments))
            ]
        )
    loft(rows, finish, close)


def rod(a, b, finish, r, axis=(1, 0, 0), segments=10, n=1):
    a, b = V(a), V(b)
    size = (r, r) if isinstance(r, float) else r
    edge = min(0.004, size[0] / 3, (b - a).length / 4) / (b - a).length
    tube(
        [a, a.lerp(b, edge), b.lerp(a, edge), b],
        finish,
        [(size[0] * f, size[1] * f) for f in (0.83, 1, 1, 0.83)],
        axis,
        segments,
        n,
    )


def batch(name, uv=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.color_attributes.new(name="Finish", type="FLOAT_COLOR", domain="POINT").data.foreach_set(
        "color", colors
    )
    if uv:
        layer = mesh.uv_layers.new()
        repeat = 16 if name == "Mesh" else 32
        for loop in mesh.loops:
            x, z, y = mesh.vertices[loop.vertex_index].co
            layer.data[loop.index].uv = tuple(repeat * a for a in uv(x, y, -z))
    mesh.materials.append(paint)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    points.clear()
    faces.clear()
    colors.clear()
    return obj


# Gas lift, knob, five tapering spokes and split castors with inset hubs.
rod((0, 0.086, 0), (0, 0.26, 0), trim, 0.047, segments=16)
rod((0, 0.253, 0), (0, 0.39, 0), alloy, 0.032)
rod((0, 0.35, 0.01), (0, 0.415, 0.01), graphite, (0.14, 0.128), n=0.43)
rod((0.111, 0.371, 0.06), (0.225, 0.361, 0.06), rubber, (0.043, 0.011), (0, 0, 1), n=0.56)
for j in range(5):
    a = j * tau / 5 + 0.311
    d, cross = V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a)))
    tube(
        [
            d * x + V((0, y, 0))
            for x, y in [(0.004, 0.157), (0.073, 0.151), (0.2, 0.118), (0.283, 0.101), (0.302, 0.092)]
        ],
        ivory,
        [(0.033, 0.029), (0.03, 0.022), (0.022, 0.016), (0.021, 0.017), (0.016, 0.016)],
        cross,
        n=0.55,
    )
    hub = d * 0.288 + V((0, 0.042, 0))
    rod(hub, hub + V((0, 0.056, 0)), graphite, 0.016)
    for s in (-1, 1):
        rod(hub + cross * (s * 0.004), hub + cross * (s * 0.031), rubber, 0.041, d, 16)
        rod(hub + cross * (s * 0.03), hub + cross * (s * 0.033), alloy, 0.015, d, 8)

# Moulded seat pan, floating adjustable arm pads and a hinge below the sacrum.
rod((0, 0.393, 0), (0, 0.435, 0), trim, (0.24, 0.216), segments=28, n=0.42)
tube([(0, 0.384, 0.089), (0, 0.38, 0.21), (0, 0.399, 0.268), (0, 0.453, 0.294)], trim, (0.055, 0.023), n=0.43)
rod((-0.073, 0.45, 0.294), (0.073, 0.45, 0.294), alloy, 0.026, (0, 1, 0))
for s in (-1, 1):
    x = s * 0.278
    tube(
        [
            (s * 0.158, 0.404, 0.055),
            (s * 0.237, 0.408, 0.055),
            (s * 0.271, 0.439, 0.055),
            (x, 0.501, 0.051),
            (x, 0.56, 0.044),
        ],
        ivory,
        (0.02, 0.035),
        (0, 0, 1),
        n=0.44,
    )
    rod((x, 0.538, 0.045), (x, 0.642, 0.039), alloy, (0.018, 0.013), n=0.36)
    rod((x, 0.624, -0.021), (x, 0.652, -0.021), ivory, (0.037, 0.122), n=0.51, segments=16)
    rod((x, 0.65, -0.021), (x, 0.67, -0.021), "A9ADA9", (0.037, 0.122), n=0.51, segments=16)
batch("Base")


def back(x, y):
    # Lumbar curve in elevation and a cupped shoulder section in plan.
    return 0.237 + 0.12 * (y - 0.54) - 0.067 * exp(-(((y - 0.708) / 0.122) ** 2)) - 0.79 * x * x


def outline(t):
    u, v = shell(t, 0.45)
    x = (0.241 + 0.014 * v + 0.009 * v * v) * u
    y = 0.805 + v * 0.277
    return x, y, back(x, y)


# Double surround, lumbar support and exposed fork on the rear of the chair.
border = [outline(i * tau / 80) for i in range(80)]
tube(border, ivory, (0.024, 0.018), (0, 0, 1), close=True, n=0.52)
tube(
    [(x * 0.936, 0.805 + (y - 0.805) * 0.941, z - 0.006) for x, y, z in border],
    alloy,
    (0.009, 0.006),
    (0, 0, 1),
    6,
    True,
)
for s in (-1, 1):
    tube(
        [
            (s * x, y, z)
            for x, y, z in [
                (0, 0.445, 0.292),
                (0.016, 0.543, 0.306),
                (0.028, 0.682, 0.291),
                (0.062, 0.768, 0.301),
                (0.144, 0.847, 0.3),
                (0.219, 0.883, 0.28),
                (0.242, 0.897, 0.248),
            ]
        ],
        ivory,
        [
            (0.048, 0.024),
            (0.04, 0.025),
            (0.029, 0.022),
            (0.024, 0.02),
            (0.021, 0.018),
            (0.02, 0.016),
            (0.016, 0.012),
        ],
        n=0.43,
    )
    rod((s * 0.067, 1.061, 0.306), (s * 0.067, 1.2, 0.339), alloy, (0.014, 0.01), n=0.45)
    rod((s * 0.067, 1.058, 0.309), (s * 0.067, 1.137, 0.326), ivory, (0.021, 0.02), n=0.48)
    rod((s * 0.132, 0.84, 0.3), (s * 0.132, 0.84, 0.32), alloy, 0.011)
tube(
    [(x, 0.707 + 0.36 * x * x, back(x, 0.707) + 0.04) for x in [i * 0.026 for i in range(-8, 9)]],
    "979A93",
    (0.048, 0.018),
    (0, 1, 0),
    n=0.65,
)
rod((0, 0.707, 0.228), (0, 0.707, 0.301), trim, (0.057, 0.032), n=0.46)
rod((-0.097, 1.193, 0.337), (0.097, 1.193, 0.337), ivory, 0.028, (0, 1, 0))
batch("Back")

# Concentric rings meet the rounded frame all around. The textile is double-sided.
rings = []
for i in range(1, 15):
    r = 0.994 * i / 14
    rings.append(
        [(x * r, 0.805 + (y - 0.805) * r, back(x * r, 0.805 + (y - 0.805) * r)) for x, y, _ in border]
    )
loft(rings, "FFFFFF", cap_end=False)
batch("Mesh", lambda x, y, z: (x, y))


def pad(center, size, head=False):
    # Rounded waterfall edge, two lines of piping, continuous warp across the crown.
    def point(t, radius, height):
        u, v = shell(t, 0.49)
        x, z = u * radius * size[0], v * radius * size[2]
        if head:
            return x, center + z + 0.28 * x * x, 0.276 - size[1] * height - 1.27 * x * x + 0.07 * z
        return x, center + size[1] * height + 0.24 * x * x - 0.012 * (z / size[2]) ** 2, z

    def ring(r, h):
        return [point(i * tau / 40, r, h) for i in range(40)]

    profile = [
        (0.46, -1),
        (0.88, -0.87),
        (0.966, -0.65),
        (1, -0.24),
        (1, 0.2),
        (0.974, 0.54),
        (0.919, 0.78),
        (0.8, 0.915),
        (0.68, 0.97),
        (0.53, 0.994),
        (0.36, 1),
        (0.18, 1),
    ]
    loft([ring(r, h) for r, h in profile], "FFFFFF")
    for height, tint in [(-0.21, "9B9B99"), (-0.12, "E6E2DE")]:
        tube(ring(1, height), tint, (0.0026, 0.0026), (0, 0, 1) if head else (0, 1, 0), 5, True)


pad(1.193, (0.163, 0.052, 0.078), True)
batch("Headrest", lambda x, y, z: (x, y + z * 0.45))
pad(0.474, (0.262, 0.062, 0.249))
cushion = batch("Cushion", lambda x, y, z: (x, z + y * 0.33))
cushion.shape_key_add(name="Basis")
loaded = cushion.shape_key_add(name="Weight")
for v in loaded.data:
    x, z, y = v.co
    pressure = exp(-((x / 0.211) ** 4 + ((z + 0.003) / 0.193) ** 4))
    top = max(0, min(1, (y - 0.421) / 0.104))
    v.co.z -= top * (0.009 + 0.018 * pressure)
    v.co.x += 0.014 * top * x

bpy.ops.export_scene.gltf(
    filepath=str(output / "chair.glb"),
    export_format="GLB",
    export_yup=True,
    export_animations=False,
    export_morph=True,
    export_morph_normal=True,
)


# Bake two small seamless swatches. Pack them in the editable file too.
def weave(name, pieces, mesh):
    size = 128
    image = bpy.data.images.new(name, size, size, alpha=True)
    pixels = []
    seed = Random(23)
    for y in range(size):
        for x in range(size):
            u, v = (x + 0.5) / 16, (y + 0.5) / 16
            if mesh:
                # Alternating rows of elongated openings between knitted ribs.
                rib = abs((u + 0.5 * int(v)) % 1 - 0.5)
                radius = (rib / 0.305) ** 2 + ((v % 1 - 0.5) / 0.383) ** 2
                alpha = max(0, min(1, 3 * (radius - 0.8)))
                value = 0.58 + 0.19 * cos(tau * rib * 2) - 0.30 * exp(-((radius - 1) ** 2))
            else:
                warp = int(u) % 2 == int(v) % 2
                value = 0.83 - 0.118 * cos(tau * (u if warp else v)) + 0.04 * sin(tau * (u + v))
                alpha = 1
            shade = value + seed.uniform(-0.052, 0.052)
            pixels.extend((shade, shade, shade, alpha))
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(output / (name + ".png"))
    image.file_format = "PNG"
    image.save()
    image.pack()
    mat = paint.copy()
    mat.name = name
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    surface = nodes.get("Principled BSDF")
    tint = nodes.new("ShaderNodeMixRGB")
    tint.blend_type = "MULTIPLY"
    tint.inputs[0].default_value = 1
    tint.inputs[2].default_value = (0.49, 0.51, 0.53, 1)
    mat.node_tree.links.new(tex.outputs["Color"], tint.inputs[1])
    mat.node_tree.links.new(tint.outputs[0], surface.inputs["Base Color"])
    mat.node_tree.links.new(tex.outputs["Alpha"], surface.inputs["Alpha"])
    surface.inputs["Roughness"].default_value = 0.9
    for piece in pieces:
        bpy.data.objects[piece].data.materials[0] = mat


weave("chair-mesh", ["Mesh"], True)
weave("chair-fabric", ["Headrest", "Cushion"], False)

# The editable scene demonstrates the same hinge and pressure range as the game.
hinge = bpy.data.objects.new("Recline", None)
scene.collection.objects.link(hinge)
hinge.location = (0, -0.294, 0.45)
hinge.empty_display_size = 0.06
for name in ("Headrest", "Back", "Mesh"):
    piece = bpy.data.objects[name]
    piece.parent = hinge
    piece.location = -hinge.location
scene.render.fps = 30
scene.frame_end = 120
loaded.slider_max = 1.45
for frame, amount in [(1, 0), (20, 0), (26, 1.4), (32, 0.91), (38, 1), (96, 1), (109, 0)]:
    loaded.value = amount
    loaded.keyframe_insert(data_path="value", frame=frame)
for frame, angle in [(1, 0), (46, 0), (63, 0.11), (80, 0.11), (96, 0)]:
    hinge.rotation_euler.x = angle
    hinge.keyframe_insert(data_path="rotation_euler", index=0, frame=frame)
scene.frame_set(1)

for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
        view.region_3d.view_location = (0, 0, 0.64)
        view.region_3d.view_distance = 1.9
        view.region_3d.view_rotation = V((2, -3, 1)).to_track_quat("Z", "Y")
bpy.ops.wm.save_as_mainfile(filepath=str(output / "chair.blend"), compress=True)
