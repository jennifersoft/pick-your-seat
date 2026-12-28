"""Sewn details from public/animate, leaving the chest clear for the team print."""

import sculpt as sc
from mathutils.bvhtree import BVHTree

# Main cloth, short sleeve, trousers (sRGB). David keeps the study materials.
palette = {
    'aaron': ('faf8f4', 'faf8f4', '3e2967'),
    'aiden': ('74e0c1', '74e0c1', '3e2967'),
    'albert': ('633ca0', '633ca0', '5b6d5b'),
    'alvin': ('a4b2d3', 'a4b2d3', '3e2967'),
    'arnold': ('4d6059', '4d6059', '3e2967'),
    'chalse': ('5dc9a8', '74e0c1', '3e2967'),
    'kevin': ('9a9a99', '9a9a99', '3e2967'),
    'potato': ('3e2967', '3e2967', '42568e'),
    'ryan': ('4d6059', '4d6059', '3e2967'),
    'sam': ('fcc31e', 'fcc31e', '3e2967'),
    'taylor': ('ea5041', 'ea5041', '3e2967'),
    'yoha': ('5280dd', '5280dd', '3e2967'),
}


def long_sleeves(name, arms):
    color = 'a4b2d3' if name == 'yoha' else palette[name][1]
    fabric = sc.mat(name + ' • knit', color, 0.76, 0.19)
    # The elbow and cuff share the skin weights underneath. Gather the fabric
    # just above the hand, leaving the wrist free to pivot over the keys.
    for s, arm in arms.items():
        sc.pipe(
            'Knit • long sleeve',
            [
                (s * 0.276, 0.002, 1.205, 0.078),
                (s * 0.293, 0.004, 1.145, 0.088),
                (s * 0.304, 0.006, 1.111, 0.089),
                (s * 0.312, 0.005, 1.080, 0.080),
                (s * 0.323, -0.011, 1.036, 0.087),
                (s * 0.324, -0.026, 1.008, 0.077),
                (s * 0.325, -0.038, 0.970, 0.079),
                (s * 0.324, -0.043, 0.956, 0.073),
                (s * 0.323, -0.046, 0.947, 0.076),
                (s * 0.322, -0.048, 0.938, 0.071),
                (s * 0.322, -0.050, 0.932, 0.055),
            ],
            fabric,
            arm,
            16,
        )
        sc.pipe(
            'Knit • fitted cuff',
            [
                (s * 0.322, -0.048, 0.940, 0.057),
                (s * 0.322, -0.049, 0.937, 0.065),
                (s * 0.321, -0.051, 0.928, 0.064),
                (s * 0.320, -0.057, 0.905, 0.061),
                (s * 0.320, -0.058, 0.901, 0.060),
                (s * 0.320, -0.058, 0.900, 0.046),
            ],
            fabric,
            arm,
            16,
        )


def dress(name, body, tee, arms):
    if name == 'david':
        return
    if name not in ('aiden', 'taylor'):
        long_sleeves(name, arms)

    if name == 'taylor':
        gold = sc.mat('Golden piping', 'ffd415', 0.68)
        sc.ring('Sport collar', (0, 0, 1.402), 0.127, 0.110, 0.016, gold, tee, 0.018)
        for s, arm in arms.items():
            sc.pipe(
                'Sleeve • golden piping',
                [
                    (s * 0.283, 0.004, 1.176, 0.098, 0.108),
                    (s * 0.287, 0.004, 1.164, 0.098, 0.108),
                    (s * 0.291, 0.004, 1.154, 0.098, 0.108),
                ],
                gold,
                arm,
                16,
            )

    colors = {'aaron': 'dfd9d2', 'arnold': '2e423a', 'kevin': 'ffffff'}
    if name not in colors and name not in ('alvin', 'chalse'):
        return

    # Keep the front trims above the print, which reaches z=1.238.
    surface = next(ob.data for ob in tee.children if ob.name.startswith('T-shirt'))
    cloth = BVHTree.FromPolygons(
        [v.co for v in surface.vertices], [p.vertices[:] for p in surface.polygons]
    )

    def front(x, z, relief=0.004):
        point = cloth.ray_cast((x, -0.35, z), (0, 1, 0))[0]
        return x, point.y - relief, z

    def panel(label, rows, color, relief=0.005):
        # Rows run bottom to top and span left to right.
        verts, faces = [], []
        for row, (z, left, right) in enumerate(rows):
            for j in range(5):
                verts.append(front(left + (right - left) * j / 4, z, relief))
                k = row * 5 + j
                if row and j:
                    faces.append((k - 6, k - 5, k, k - 1))
        sc.mesh(label, verts, faces, color, tee)

    if name in colors:
        trim = sc.mat(name + ' • collar', colors[name], 0.69)
        for s in (-1, 1):
            rows = []
            for z, inner, outer in [
                (1.269, 0.091, 0.098),
                (1.289, 0.060, 0.114),
                (1.332, 0.009, 0.123),
                (1.369, 0.034, 0.115),
                (1.398, 0.081, 0.103),
            ]:
                rows.append((z, *sorted((s * inner, s * outer))))
            panel('Fold-down collar', rows, trim, 0.010)
        if name != 'kevin':
            for z in (1.275, 1.314):
                sc.oval('Button', front(0, z, 0.007), (0.009, 0.004, 0.009), trim, tee, n=12, k=8)

    elif name == 'alvin':
        lining = sc.mat('Hood lining', '899bc0', 0.77)
        sc.oval('Folded hood', (0, 0.127, 1.318), (0.212, 0.122, 0.132), lining, tee)
        sc.ring('Hood rim', (0, 0.025, 1.377), 0.174, 0.153, 0.028, lining, tee, 0.038)
        for s in (-1, 1):
            x = s * 0.063
            cord = [
                front(x, 1.346, 0.013),
                front(x - 0.005, 1.322, 0.013),
                front(x - 0.003, 1.297, 0.013),
                front(x, 1.276, 0.013),
            ]
            sc.path('Drawstring', cord, 0.008, sc.milk, tee, 8)
            sc.oval('Aglet', cord[-1], (0.010, 0.010, 0.014), sc.milk, tee, n=12, k=8)

    elif name == 'chalse':
        panel(
            'V-neck insert',
            [
                (1.267, -0.002, 0.002),
                (1.304, -0.035, 0.035),
                (1.338, -0.059, 0.059),
                (1.386, -0.095, 0.095),
            ],
            sc.milk,
        )
