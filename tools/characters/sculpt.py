"""Model a member in Blender. All lengths are in metres, facing -Y."""

import functools
import math
import operator
from math import cos, exp, pi, sin

import bpy
from mathutils import Euler, Vector

scene = bpy.context.scene


def col(h):
    h = h.strip('#')

    def lin(x):
        v = int(x, 16) / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(lin(h[i : i + 2]) for i in (0, 2, 4)) + (1.0,)


def mix(a, b, f):
    return tuple(u * (1 - f) + v * f for u, v in zip(a, b))


def mat(name, h, r=0.55, s=0.31):
    m = bpy.data.materials.new(name)
    m.diffuse_color = col(h)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Roughness'].default_value = r
    if 'Specular IOR Level' in p.inputs:
        p.inputs['Specular IOR Level'].default_value = s
    return m


layer = scene.collection


def host(n, coords=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(n, None)
    layer.objects.link(o)
    o.empty_display_size = 0.065
    o.parent = parent
    o.location = coords
    return o


def mesh(name, v, f, m, parent, sub=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(v, [], f)
    data.update()
    ob = bpy.data.objects.new(name, data)
    layer.objects.link(ob)
    ob.parent = parent
    data.materials.append(m)
    for face in data.polygons:
        face.use_smooth = True
    if sub:
        md = ob.modifiers.new('Surface', 'SUBSURF')
        md.levels = 1
        md.render_levels = sub
    return ob


def shell(name, rings, m, parent, sub=1, flip=False, ends=True):
    n = len(rings[0])
    k = len(rings)
    faces = []
    for i in range(k - 1):
        for j in range(n):
            a = i * n + j
            b = i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    if ends:
        faces += [tuple(range(n - 1, -1, -1)), tuple(range((k - 1) * n, k * n))]
    if flip:
        faces = [tuple(reversed(f)) for f in faces]
    return mesh(name, [tuple(pt) for ring in rings for pt in ring], faces, m, parent, sub)


def power(x, p):
    return math.copysign(abs(x) ** p, x)


def angles(n):
    return [2 * pi * i / n for i in range(n)]


def loft(name, profile, m, parent, n=36, p=1, sub=1, fn=None):
    # z, radius x/y, optional xy offsets and superellipse exponent
    n = max(10, int(n * 0.62))
    rings = []
    for a in profile:
        z, w, d = a[:3]
        x, y = a[3:5] if len(a) > 3 else (0, 0)
        e = a[5] if len(a) > 5 else p
        r = []
        for t in angles(n):
            v = (x + w * power(sin(t), e), y - d * power(cos(t), e), z)
            if fn:
                v = fn(v, t)
            r.append(v)
        rings.append(r)
    return shell(name, rings, m, parent, sub)


def oval(name, pos, size, m, parent, rot=(0, 0, 0), n=24, k=14):
    n = max(8, int(n * 0.7))
    k = max(6, int(k * 0.7))
    mx = Euler(rot).to_matrix()
    rings = []
    for j in range(1, k):
        t = pi * (j / k - 0.5)
        rings.append(
            [
                mx @ Vector((size[0] * sin(a) * cos(t), -size[1] * cos(a) * cos(t), size[2] * sin(t)))
                + Vector(pos)
                for a in angles(n)
            ]
        )
    return shell(name, rings, m, parent, 0)


def pipe(name, profile, m, parent, n=12, sub=1, axis=(0, 1, 0)):
    # Parallel transport along a sculpted centre line. Two independent radii.
    n = max(6, int(n * 0.62))
    line = [Vector(p[:3]) for p in profile]
    rings = []
    ref = Vector(axis)
    for j, (pos, p) in enumerate(zip(line, profile)):
        tangent = (line[min(len(line) - 1, j + 1)] - line[max(0, j - 1)]).normalized()
        if abs(tangent.dot(ref)) > 0.999:
            ref = Vector((1, 0, 0))
        u = ref.cross(tangent).normalized()
        v = tangent.cross(u).normalized()
        ref = v
        a = p[3]
        b = p[4] if len(p) > 4 else a
        rings.append([pos + a * cos(t) * u + b * sin(t) * v for t in angles(n)])
    return shell(name, rings, m, parent, sub)


def path(name, coords, r, m, parent, n=8, sub=1, axis=(0, 1, 0)):
    return pipe(name, [(*v, r) for v in coords], m, parent, n, sub, axis)


def ring(name, c, a, b, r, m, parent, tilt=0, n=48, expn=1):
    rows = []
    n = 28
    for t in angles(n):
        rows.append(
            [
                (
                    c[0] + (a + r * cos(u)) * power(sin(t), expn),
                    c[1] - (b + r * cos(u)) * power(cos(t), expn),
                    c[2] + r * sin(u) - tilt * cos(t),
                )
                for u in angles(6)
            ]
        )
    faces = []
    cnt = 6
    for i in range(n):
        for j in range(cnt):
            k = (i + 1) % n
            l = (j + 1) % cnt
            faces.append((i * cnt + j, k * cnt + j, k * cnt + l, i * cnt + l))
    return mesh(name, functools.reduce(operator.iadd, rows, []), faces, m, parent)


skin = mat('Warm porcelain', 'ffccab', 0.55, 0.29)
faceMat = mat('Peach • soft cheeks', 'ffccab', 0.54, 0.27)
ear = mat('Shell', 'f09c81')
nose = mat('Apricot', 'ffad89', 0.56)
lip = mat('Smile', '7e3f41', 0.58, 0.2)
h = mat('Midnight grape', '302442', 0.42, 0.29)
h2 = mat('Damson', '3a2b50', 0.43, 0.27)
h3 = mat('Aubergine', '36284b', 0.44, 0.28)
brow = mat('Brow', '33213a', 0.56)
eye = mat('Plum • gloss', '231930', 0.23, 0.43)
milk = mat('Milk', 'fff9f3', 0.34)
jersey = mat('Carbon jersey', '252330', 0.76, 0.18)
rib = mat('Ribbed cotton', '393544', 0.68, 0.19)
stitch = mat('Piping', '413d4b', 0.61, 0.16)
pants = mat('Olive twill', '828477', 0.77, 0.21)
hems = mat('Cuff', '74766a', 0.72)
olive = mat('Olive seam', '66695e', 0.75)
sock = mat('Wool', 'faf4e6', 0.83)
shoe = mat('Blackberry', '292438', 0.52)
panel = mat('Suede', '393446', 0.72)
rubber = mat('Rubber', 'f2ebda', 0.57)
lace = mat('Laces', 'fffbf2', 0.8)


def headbuild(body, name):
    import heads

    head = host('03   /   Head', (0, -0.009, 1.625), body)
    head.rotation_euler = (0.035, -0.043, 0.042)
    # Lower cheek contour and gently flattened facial plane.
    profile = [
        (-0.273, 0.025, 0.032, 0, -0.035),
        (-0.268, 0.081, 0.083, 0, -0.030),
        (-0.252, 0.143, 0.133, 0, -0.022),
        (-0.222, 0.195, 0.179, 0, -0.014),
        (-0.188, 0.232, 0.205, 0, -0.006),
        (-0.149, 0.251, 0.22, 0, -0.002),
        (-0.111, 0.261, 0.229),
        (-0.076, 0.264, 0.234),
        (-0.049, 0.265, 0.235),
        (-0.012, 0.265, 0.236),
        (0.044, 0.264, 0.236),
        (0.10, 0.261, 0.233),
        (0.158, 0.251, 0.219),
        (0.21, 0.228, 0.20),
        (0.25, 0.192, 0.17),
        (0.28, 0.132, 0.12),
        (0.293, 0.063, 0.055),
    ]
    ob = loft('Face • sculpted cheeks', profile, faceMat, head, 96, 0.863, 2)
    color = ob.data.color_attributes.new(name='Complexion', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(ob.data.vertices):
        x, y, z = v.co
        f = 0.84 * exp(-(((abs(x) - 0.161) / 0.049) ** 2) - ((z + 0.085) / 0.031) ** 2) if y < 0 else 0
        color.data[i].color = mix(col('ffcead'), col('ff846f'), f)
    for s in (-1, 1):
        oval(
            'Ear', (s * 0.259, 0.005, -0.047), (0.05, 0.05, 0.064), skin, head, (0, -s * 0.18, 0), 32, 20
        )
        oval(
            'Ear • rosy inset',
            (s * 0.282, -0.032, -0.048),
            (0.020, 0.009, 0.033),
            ear,
            head,
            (0, s * 0.04, s * 0.51),
        )
        oval('Ear • fold', (s * 0.272, -0.044, -0.059), (0.014, 0.008, 0.017), skin, head)
        oval(
            'Eye', (s * 0.103, -0.224, -0.027), (0.025, 0.014, 0.035), eye, head, (0, 0, s * 0.26), 36, 20
        )
        oval(
            'Catchlight',
            (s * 0.103 - 0.005, -0.237 - s * 0.0017, -0.015),
            (0.0065, 0.0035, 0.0074),
            milk,
            head,
            (0, 0, s * 0.26),
            18,
            12,
        )
        oval(
            'Reflected light',
            (s * 0.103 + 0.0065, -0.236 + s * 0.002, -0.037),
            (0.0027, 0.002, 0.003),
            milk,
            head,
            n=12,
            k=8,
        )
        pipe(
            'Brow • arch',
            [
                (s * 0.055, -0.231, 0.042, 0.002),
                (s * 0.067, -0.231, 0.050, 0.009),
                (s * 0.092, -0.224, 0.057, 0.0125),
                (s * 0.116, -0.217, 0.055, 0.011),
                (s * 0.137, -0.209, 0.044, 0.006),
                (s * 0.143, -0.208, 0.040, 0.001),
            ],
            brow,
            head,
            12,
            2,
        )
    oval('Button nose', (0, -0.235, -0.073), (0.0205, 0.017, 0.016), nose, head, n=32, k=18)
    pipe(
        'Half smile',
        [
            (-0.05, -0.225, -0.115, 0.001),
            (-0.045, -0.225, -0.122, 0.0055),
            (-0.027, -0.225, -0.133, 0.006),
            (0, -0.225, -0.135, 0.006),
            (0.025, -0.225, -0.131, 0.0057),
            (0.042, -0.225, -0.12, 0.005),
            (0.048, -0.225, -0.112, 0.001),
        ],
        lip,
        head,
        12,
        2,
    )
    heads.style(name, head)
    return head


def cap(parent):
    # Full cap with a cut-in hairline at the temples and just above each ear.
    hair = host('04   /   Side sweep', parent=parent)
    rings = []
    for dv in [0, 0.024, 0.07, 0.135, 0.24, 0.36, 0.48, 0.60, 0.71, 0.81, 0.90, 0.96, 0.992]:
        row = []
        for t in angles(46):
            v = math.acos(cos(t))
            a = min(1, max(0, (v - 0.74) / 0.66))
            a = a * a * (3 - 2 * a)
            tail = min(1, max(0, (v - 1.58) / 0.76))
            tail = tail * tail * (3 - 2 * tail)
            start = 0.133 + 0.014 * sin(4 * t) - 0.117 * a - 0.163 * tail
            phi = math.asin((start - 0.079) / 0.262)
            u = phi + (pi / 2 - phi) * dv
            x = 0.293 * cos(u) * sin(t)
            y = 0.025 - 0.28 * cos(u) * cos(t)
            z = 0.079 + 0.262 * sin(u)
            row.append((x - 0.015 * dv, y, z))
        rings.append(row)
    shell('Hair • fitted cap', rings, h, hair, 2)
    for s in (-1, 1):
        pipe(
            'Hair • temples',
            [
                (s * 0.223, -0.083, 0.195, 0.045, 0.058),
                (s * 0.25, -0.089, 0.128, 0.049, 0.086),
                (s * 0.255, -0.096, 0.064, 0.037, 0.061),
                (s * 0.251, -0.092, 0.015, 0.023, 0.04),
                (s * 0.246, -0.087, -0.026, 0.012, 0.022),
                (s * 0.244, -0.086, -0.035, 0.002, 0.004),
            ],
            h,
            hair,
            18,
            2,
        )
    return hair


def hairbuild(parent):
    hair = cap(parent)
    # S-curve at the fringe with the long section sweeping to his left.
    pipe(
        'Fringe • main wave',
        [
            (-0.181, -0.123, 0.142, 0.036, 0.037),
            (-0.151, -0.184, 0.186, 0.071, 0.065),
            (-0.101, -0.207, 0.223, 0.084, 0.084),
            (-0.026, -0.215, 0.214, 0.092, 0.086),
            (0.056, -0.214, 0.188, 0.094, 0.093),
            (0.137, -0.194, 0.178, 0.098, 0.092),
            (0.215, -0.155, 0.194, 0.084, 0.074),
            (0.256, -0.114, 0.22, 0.065, 0.055),
            (0.268, -0.064, 0.246, 0.029, 0.037),
            (0.266, -0.037, 0.247, 0.006, 0.012),
        ],
        h3,
        hair,
        28,
        2,
    )
    pipe(
        'Fringe • lift',
        [
            (-0.165, -0.127, 0.17, 0.029, 0.025),
            (-0.119, -0.148, 0.256, 0.057, 0.05),
            (-0.052, -0.137, 0.293, 0.062, 0.066),
            (0.043, -0.119, 0.285, 0.071, 0.08),
            (0.145, -0.111, 0.268, 0.076, 0.086),
            (0.218, -0.089, 0.255, 0.063, 0.086),
            (0.257, -0.041, 0.258, 0.029, 0.052),
            (0.258, 0.014, 0.248, 0.002, 0.01),
        ],
        h2,
        hair,
        26,
        2,
    )
    pipe(
        'Fringe • side part',
        [
            (-0.113, -0.15, 0.204, 0.022, 0.03),
            (-0.177, -0.174, 0.175, 0.055, 0.055),
            (-0.222, -0.15, 0.146, 0.058, 0.068),
            (-0.255, -0.126, 0.098, 0.036, 0.046),
            (-0.26, -0.124, 0.046, 0.009, 0.02),
        ],
        h3,
        hair,
        22,
        2,
    )
    pipe(
        'Fringe • comma',
        [
            (-0.102, -0.236, 0.155, 0.017, 0.020),
            (-0.034, -0.254, 0.139, 0.032, 0.032),
            (0.028, -0.258, 0.122, 0.031, 0.034),
            (0.085, -0.252, 0.110, 0.026, 0.027),
            (0.127, -0.238, 0.111, 0.011, 0.012),
            (0.154, -0.222, 0.122, 0.002, 0.003),
        ],
        h3,
        hair,
        16,
        2,
    )
    pipe(
        'Hair • right tip',
        [
            (0.172, -0.136, 0.204, 0.028, 0.032),
            (0.242, -0.137, 0.169, 0.045, 0.052),
            (0.267, -0.114, 0.122, 0.033, 0.043),
            (0.272, -0.116, 0.071, 0.008, 0.014),
        ],
        h,
        hair,
        16,
        2,
    )


def tee(body):
    t = host('02   /   Cotton tee', parent=body)

    def fold(v, a):
        x, y, z = v
        w = (
            1.0
            + 0.014 * cos(9 * a + 4 * z) * exp(-(((z - 0.964) / 0.174) ** 2))
            + 0.008 * sin(14 * a - 4 * z) * exp(-(((z - 1.07) / 0.24) ** 2))
        )
        return (
            x * w,
            y * w,
            z + 0.006 * cos(4 * a + 1.3) * exp(-(((z - 0.884) / 0.1) ** 2)) + 0.004 * sin(3 * a),
        )

    shape = [
        (0.866, 0.215, 0.154),
        (0.87, 0.236, 0.163),
        (0.884, 0.24, 0.165),
        (0.904, 0.24, 0.163),
        (0.911, 0.237, 0.163),
        (0.953, 0.231, 0.159),
        (1.01, 0.244, 0.162),
        (1.066, 0.227, 0.153),
        (1.162, 0.222, 0.157),
        (1.248, 0.226, 0.156),
        (1.294, 0.238, 0.152),
        (1.345, 0.249, 0.145),
        (1.384, 0.215, 0.13),
        (1.404, 0.161, 0.111),
        (1.415, 0.118, 0.094),
        (1.412, 0.096, 0.086),
    ]
    loft('T-shirt • relaxed fit', shape, jersey, t, 52, 0.8, 2, fold)
    loft('Neck', [(1.352, 0.089, 0.085), (1.407, 0.083, 0.082), (1.491, 0.084, 0.085)], skin, t, 32)
    ring('Neck • outer rib', (0, 0, 1.409), 0.115, 0.098, 0.015, rib, t, 0.017)
    ring('Neck • inside', (0, 0, 1.415), 0.101, 0.092, 0.009, jersey, t, 0.014)
    for k in [0]:
        path(
            'Hemstitch',
            [
                fold((0.24 * power(sin(a), 0.8), -0.165 * power(cos(a), 0.8), 0.886 + k), a)
                for a in [-pi + i * pi / 24 for i in range(49)]
            ],
            0.00165,
            stitch,
            t,
            6,
            1,
            (0, 0, 1),
        )
    return t


def legs(parent, s):
    leg = host(('L' if s > 0 else 'R') + '   /   Chinos and sneaker', parent=parent)
    x = 0.132 * s
    y = 0.037 * s

    # tapered cut, slight bend at the knee, separate turnup
    def wrinkle(v, a):
        u, v, z = v
        f = 1 + 0.012 * cos(a * 5 + 1) * exp(-(((z - 0.5) / 0.28) ** 2)) + 0.01 * cos(9 * a + 3 * z)
        return ((u - x) * f + x, v * f, z + 0.013 * sin(a + s * 0.6) * exp(-(((z - 0.54) / 0.114) ** 2)))

    prof = [
        (0.193, 0.079, 0.077, x, y),
        (0.211, 0.086, 0.083, x, y),
        (0.27, 0.086, 0.086, x, y),
        (0.292, 0.082, 0.083, x + 0.004 * s, y),
        (0.307, 0.087, 0.087, x - 0.004 * s, y),
        (0.344, 0.086, 0.09, x, y),
        (0.437, 0.093, 0.097, 0.128 * s, y * 0.79 - 0.009),
        (0.481, 0.09, 0.091, 0.127 * s, y * 0.75 - 0.019),
        (0.525, 0.099, 0.107, 0.122 * s, y * 0.68 - 0.02),
        (0.57, 0.094, 0.103, 0.122 * s, y * 0.6 - 0.02),
        (0.628, 0.099, 0.103, 0.114 * s, y * 0.5 - 0.016),
        (0.755, 0.113, 0.117, 0.109 * s, y * 0.35),
        (0.845, 0.119, 0.128, 0.101 * s, y * 0.18),
        (0.928, 0.118, 0.131, 0.098 * s, y * 0.15),
        (0.954, 0.095, 0.107, 0.093 * s, 0),
    ]
    loft('Chinos • twill', prof, pants, leg, 28, 0.85, 2, wrinkle)
    loft(
        'Turnup',
        [
            (z, w, w * 0.956, x, y)
            for z, w in [
                (0.187, 0.083),
                (0.19, 0.091),
                (0.2, 0.092),
                (0.234, 0.092),
                (0.244, 0.091),
                (0.248, 0.089),
                (0.25, 0.083),
            ]
        ],
        hems,
        leg,
        32,
        0.84,
        2,
    )
    ring('Turnup • piped seam', (x, y, 0.232), 0.092, 0.088, 0.0019, pants, leg, expn=0.84)
    path(
        'Chinos • outer seam',
        [(a[3] + s * (a[1] + 0.0004), a[4], a[0]) for a in prof[2:]],
        0.002,
        hems,
        leg,
        8,
        2,
    )
    path(
        'Chinos • pocket',
        [
            (s * 0.158, -0.096, 0.89),
            (s * 0.166, -0.092, 0.86),
            (s * 0.193, -0.075, 0.812),
            (s * 0.217, -0.036, 0.789),
        ],
        0.003,
        olive,
        leg,
        8,
        2,
    )
    loft(
        'Sock',
        [(0.069, 0.064, 0.065, x, y), (0.17, 0.066, 0.065, x, y), (0.213, 0.063, 0.062, x, y)],
        sock,
        leg,
        28,
    )
    root = host('Sneaker', (x, y, 0), leg)
    root.rotation_euler.z = s * 0.14

    # broad rounded toe with a cup sole
    def shoe_profile(a):
        return [(z, w, d, 0, q) for z, w, d, q in a]

    loft(
        'Gum • sole',
        shoe_profile(
            [
                (0, 0.085, 0.147, -0.049),
                (0.002, 0.098, 0.158, -0.048),
                (0.012, 0.104, 0.167, -0.048),
                (0.044, 0.104, 0.168, -0.049),
                (0.052, 0.10, 0.164, -0.049),
                (0.055, 0.091, 0.155, -0.049),
            ]
        ),
        rubber,
        root,
        40,
        0.695,
        2,
    )
    loft(
        'Low-top • canvas',
        shoe_profile(
            [
                (0.037, 0.098, 0.164, -0.048),
                (0.053, 0.103, 0.165, -0.049),
                (0.085, 0.100, 0.159, -0.045),
                (0.097, 0.095, 0.149, -0.041),
                (0.111, 0.094, 0.125, -0.022),
                (0.142, 0.089, 0.10, -0.006),
                (0.162, 0.084, 0.085, 0.002),
                (0.165, 0.077, 0.076, 0.002),
                (0.156, 0.067, 0.064, 0.002),
            ]
        ),
        shoe,
        root,
        38,
        0.764,
        2,
    )
    ring('Welt', (0, -0.048, 0.036), 0.104, 0.167, 0.00225, milk, root, expn=0.695)
    ring('Topline', (0, 0.001, 0.154), 0.081, 0.078, 0.009, panel, root, 0.004)
    for side in (-1, 1):
        path(
            'Suede panel',
            [
                (side * 0.085, -0.163, 0.056),
                (side * 0.094, -0.121, 0.087),
                (side * 0.084, -0.061, 0.12),
                (side * 0.086, -0.021, 0.138),
                (side * 0.092, 0.014, 0.133),
                (side * 0.091, 0.063, 0.074),
            ],
            0.004,
            panel,
            root,
            8,
            2,
            (1, 0, 0),
        )
        path(
            'Heel stitch',
            [(side * 0.09, 0.073, 0.062), (side * 0.095, 0.031, 0.064), (side * 0.099, -0.008, 0.067)],
            0.0019,
            rubber,
            root,
            8,
            2,
            (1, 0, 0),
        )
    for i, (a, b, w) in enumerate(
        [(-0.146, 0.113, 0.053), (-0.124, 0.126, 0.052), (-0.102, 0.142, 0.047), (-0.081, 0.155, 0.041)]
    ):
        path(
            'Flat lace ' + str(i + 1),
            [
                (-w, a, b - 0.018),
                (-w * 0.77, a - 0.002, b - 0.001),
                (0, a - 0.004, b + 0.005),
                (w * 0.77, a - 0.002, b - 0.001),
                (w, a, b - 0.018),
            ],
            0.0062,
            lace,
            root,
            10,
            2,
        )


def hands(arm, s):
    hand = host('Palm • relaxed', (s * 0.318, -0.068, 0.871), arm)
    hand.rotation_euler = (0.035, -s * 0.029, 0.16 * s)
    loft(
        'Palm',
        [
            (-0.104, 0.027, 0.037, 0, -0.007),
            (-0.098, 0.035, 0.054, 0, -0.006),
            (-0.077, 0.04, 0.061, 0, -0.004),
            (-0.043, 0.043, 0.053),
            (-0.009, 0.04, 0.045),
            (0.023, 0.036, 0.039),
        ],
        skin,
        hand,
        22,
        0.82,
        2,
    )
    for i, (y, r, l) in enumerate(
        [(-0.047, 0.016, 0.05), (-0.018, 0.0165, 0.059), (0.012, 0.0155, 0.055), (0.04, 0.014, 0.042)]
    ):
        pipe(
            'Relaxed finger ' + str(i + 1),
            [
                (s * (0.013 - 0.031 * f * f), y - 0.003, -0.077 - 1.20 * l * f, r * g)
                for f, g in [(0, 0.98), (0.5, 1), (0.78, 0.96), (0.99, 0.66), (1.05, 0.18)]
            ],
            skin,
            hand,
            12,
            2,
            (1, 0, 0),
        )
    pipe(
        'Thumb',
        [
            (0, -0.03, -0.032, 0.021),
            (-0.005 * s, -0.057, -0.043, 0.023),
            (-0.014 * s, -0.075, -0.069, 0.018),
            (-0.016 * s, -0.071, -0.085, 0.016),
            (-0.018 * s, -0.069, -0.089, 0.005),
        ],
        skin,
        hand,
        12,
        2,
    )


def armshape(body, s):
    arm = host(('R' if s < 0 else 'L') + '   /   Arm', parent=body)
    sleeve = [
        (s * 0.171, 0, 1.367, 0.041, 0.065),
        (s * 0.205, 0, 1.348, 0.078, 0.095),
        (s * 0.227, 0.001, 1.306, 0.102, 0.115),
        (s * 0.256, 0.002, 1.25, 0.099, 0.113),
        (s * 0.278, 0.004, 1.19, 0.094, 0.106),
        (s * 0.287, 0.004, 1.16, 0.096, 0.104),
        (s * 0.289, 0.004, 1.156, 0.093, 0.103),
        (s * 0.29, 0.004, 1.154, 0.068, 0.071),
    ]
    skinprofile = [
        (s * 0.276, 0, 1.2, 0.068),
        (s * 0.299, 0.006, 1.137, 0.068),
        (s * 0.305, 0.006, 1.11, 0.067),
        (s * 0.312, 0.005, 1.089, 0.071),
        (s * 0.317, 0.002, 1.066, 0.072),
        (s * 0.321, -0.005, 1.044, 0.069),
        (s * 0.324, -0.011, 1.03, 0.066),
        (s * 0.325, -0.038, 0.965, 0.059),
        (s * 0.32, -0.056, 0.911, 0.049),
        (s * 0.317, -0.066, 0.872, 0.043),
        (s * 0.319, -0.072, 0.842, 0.038),
    ]
    pipe('Sleeve • drop shoulder', sleeve, jersey, arm, 24, 2)
    loop = Vector(sleeve[-3][:3])
    vec = (loop - Vector(sleeve[-5][:3])).normalized()
    pipe(
        'Sleeve • folded edge',
        [
            (*(loop + vec * d), sleeve[-3][3] + 0.0001, sleeve[-3][4] + 0.0001)
            for d in [-0.011, -0.009, -0.004, -0.002]
        ],
        rib,
        arm,
        24,
        1,
    )
    pipe('Arm • wrist taper', skinprofile, skin, arm, 28, 2)
    hands(arm, s)
    return arm
