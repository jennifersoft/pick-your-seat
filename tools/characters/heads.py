"""Member profiles, in the local coordinates of the face (-Y is forward)."""

from math import cos, pi, sin

import sculpt as sc
from sculpt import h, h2, h3, mat, oval, path, pipe


def glasses(head, name):
    # Curve the frame back at the temples, leaving the animated eyes clear.
    round_rim = name == 'potato'
    colors = {'potato': '615968', 'alvin': '988d97', 'taylor': '847d86'}
    rim = mat('Acetate', colors[name], 0.33)
    half_height = 0.075 if round_rim else 0.061
    exponent = 1 if round_rim else 0.68
    for s in (-1, 1):
        points = []
        for i in range(27):
            t = 2 * pi * i / 24
            x = 0.083 * sc.power(sin(t), exponent)
            z = half_height * sc.power(cos(t), exponent)
            points.append((s * (0.106 + x), -0.259 + 0.21 * x, z - 0.027))
        path('Spectacles • rim', points, 0.011, rim, head, 8, 0)
        path(
            'Spectacles • hinge',
            [
                (s * 0.183, -0.242, -0.008),
                (s * 0.208, -0.234, -0.007),
                (s * 0.225, -0.20, -0.003),
                (s * 0.266, -0.083, 0.004),
                (s * 0.275, -0.009, 0.009),
                (s * 0.271, 0.017, -0.008),
            ],
            0.009,
            rim,
            head,
            8,
            1,
            (0, 0, 1),
        )
        oval(
            'Spectacles • rivet',
            (s * 0.204, -0.242, -0.008),
            (0.006, 0.005, 0.006),
            sc.milk,
            head,
            n=10,
            k=6,
        )
    path(
        'Spectacles • bridge',
        [
            (-0.028, -0.276, -0.024),
            (-0.015, -0.279, -0.014),
            (0.015, -0.279, -0.014),
            (0.028, -0.276, -0.024),
        ],
        0.009,
        rim,
        head,
    )


def potato(head):
    yellow = mat('Golden potato', 'ffc330', 0.68)
    dots = mat('Dimple', 'd88a24')
    # Wrap the head in a continuous hood with a rolled edge framing the face.
    profile = [
        (-0.103, 0.194, 0.214, -0.034),
        (-0.160, 0.208, 0.222, -0.034),
        (-0.213, 0.232, 0.249, -0.027),
        (-0.221, 0.257, 0.272, -0.022),
        (-0.190, 0.298, 0.307, -0.007),
        (-0.093, 0.347, 0.351, 0.003),
        (0.011, 0.362, 0.365, 0.011),
        (0.138, 0.331, 0.323, 0.011),
        (0.251, 0.235, 0.244, 0.012),
        (0.294, 0.112, 0.151, 0.012),
        (0.307, 0.015, 0.020, 0.012),
    ]

    def point(row, t):
        y, w, d, z = row
        return (sin(t) * w * (1 - 0.14 * cos(t)), y, z + d * cos(t))

    rings = [[point(row, t) for t in sc.angles(36)] for row in profile]
    sc.shell('Potato hood', rings, yellow, head, ends=False)
    for row, t, r in [
        (4, -0.52, 0.021),
        (4, -1.06, 0.01),
        (4, -1.23, 0.013),
        (5, -1.55, 0.016),
        (4, -2.42, 0.019),
        (5, 0.82, 0.022),
        (4, 1.26, 0.017),
        (5, 1.77, 0.012),
        (4, 2.13, 0.01),
        (7, -1.23, 0.02),
        (7, 0.43, 0.017),
        (8, 1.68, 0.014),
    ]:
        x, y, z = point(profile[row], t)
        oval('Freckle', (0.979 * x, 0.979 * y, 0.979 * z), (r, r, r), dots, head, n=12, k=8)
    for s, color in [(-1, '268a41'), (1, '4bbc5b')]:
        pipe(
            'Sprout',
            [
                (0.123, 0.005, 0.321, 0.015, 0.01),
                (0.125 + s * 0.022, -0.005, 0.365, 0.042, 0.021),
                (0.142 + s * 0.067, -0.021, 0.394 - s * 0.024, 0.05, 0.025),
                (0.151 + s * 0.102, -0.026, 0.412 - s * 0.032, 0.027, 0.016),
                (0.161 + s * 0.121, -0.03, 0.431 - s * 0.042, 0.002, 0.002),
            ],
            mat('Leaf', color),
            head,
            12,
        )
    glasses(head, 'potato')


def baseball_cap(head):
    # Tuck the top of each sideburn under the cap without clipping the tip.
    for piece in head.children:
        if piece.name.startswith('Hair • temples'):
            for vertex in piece.data.vertices:
                scale = 1 - 0.114 * min(1, max(0, vertex.co.z / 0.075))
                vertex.co.x *= scale
                vertex.co.y *= scale
    blue = mat('Powder blue', 'a8b7d8', 0.75)
    seam = mat('Visor binding', '8296bc', 0.71)
    crown = [
        (0.079, 0.308, 0.299, 0, 0.013),
        (0.083, 0.317, 0.305, 0, 0.013),
        (0.128, 0.317, 0.305, 0, 0.013),
        (0.234, 0.288, 0.277, 0, 0.012),
        (0.329, 0.193, 0.182, 0, 0.011),
        (0.359, 0.105, 0.096, 0, 0.011),
        (0.366, 0.033, 0.033, 0, 0.011),
    ]
    sc.loft('Six-panel cap', crown, blue, head, 36)
    for t in sc.angles(6):
        path(
            'Crown stitching',
            [
                ((x + 0.001) * sin(t), y0 - (y + 0.001) * cos(t), z + 0.001)
                for z, x, y, _, y0 in crown[1:]
            ],
            0.002,
            seam,
            head,
            6,
        )
    oval('Top button', (0, 0.011, 0.365), (0.034, 0.034, 0.015), seam, head, n=16, k=8)

    # A shallow arch across the visor, tapering down towards its front.
    def arch(v, angle):
        x, y, z = v
        return x, y, z - 0.53 * x * x + 0.115 * (y + 0.29)

    sc.loft(
        'Peaked visor',
        [
            (0.090, 0.217, 0.15, 0, -0.27),
            (0.092, 0.259, 0.189, 0, -0.27),
            (0.102, 0.26, 0.19, 0, -0.27),
            (0.112, 0.257, 0.189, 0, -0.27),
            (0.114, 0.22, 0.17, 0, -0.27),
        ],
        blue,
        head,
        32,
        0.78,
        1,
        arch,
    )


def parted(hair, name):
    # The fringe splits at a different point, exposing a different amount of brow.
    part, fall = {
        'aaron': (0.060, 0.042),
        'alvin': (-0.082, 0.030),
        'kevin': (0.081, -0.006),
        'yoha': (-0.108, -0.068),
    }[name]
    for s in (-1, 1):
        tip_x = 0.259 if name != 'kevin' else 0.292
        pipe(
            'Curtain',
            [
                (part - s * 0.036, -0.111, 0.257, 0.044, 0.037),
                (part + s * 0.012, -0.181, 0.232, 0.077, 0.080),
                (part * 0.68 + s * 0.104, -0.219, 0.182, 0.078, 0.075),
                (part * 0.32 + s * 0.174, -0.208, 0.151 + fall * 0.48, 0.074, 0.068),
                (s * 0.23, -0.165, 0.083 + fall, 0.054, 0.056),
                (s * tip_x, -0.141, 0.024 + fall, 0.007, 0.012),
            ],
            h3 if s == 1 else h2,
            hair,
            16,
        )
    if name == 'aaron':
        pipe(
            'Loose bang',
            [
                (-0.038, -0.221, 0.18, 0.022),
                (-0.086, -0.247, 0.137, 0.05),
                (-0.156, -0.219, 0.107, 0.042),
                (-0.198, -0.192, 0.043, 0.005),
            ],
            h3,
            hair,
            12,
        )
    if name == 'kevin':
        pipe(
            'Windblown part',
            [
                (0.129, -0.076, 0.356, 0.004),
                (0.101, -0.129, 0.285, 0.09),
                (-0.048, -0.199, 0.247, 0.091),
                (-0.178, -0.218, 0.162, 0.093),
                (-0.258, -0.194, 0.083, 0.066),
                (-0.353, -0.164, 0.064, 0.003),
            ],
            h2,
            hair,
            16,
        )


def long_hair(hair):
    # Taper under the shoulders at the back and frame both cheeks in front.
    sc.loft(
        'Bob • nape',
        [
            (-0.437, 0.191, 0.063, 0, 0.187),
            (-0.421, 0.271, 0.109, 0, 0.184),
            (-0.384, 0.296, 0.12, 0, 0.173),
            (-0.262, 0.283, 0.143, 0, 0.166),
            (-0.109, 0.291, 0.155, 0, 0.143),
            (0.094, 0.288, 0.171, 0, 0.119),
            (0.212, 0.226, 0.119, 0, 0.103),
        ],
        h,
        hair,
        24,
        0.83,
    )
    for s in (-1, 1):
        pipe(
            'Bob • side',
            [
                (s * 0.201, -0.064, 0.206, 0.046, 0.09),
                (s * 0.258, -0.042, 0.098, 0.056, 0.146),
                (s * 0.281, -0.011, -0.041, 0.063, 0.176),
                (s * 0.273, -0.022, -0.183, 0.057, 0.18),
                (s * 0.288, -0.02, -0.304, 0.048, 0.154),
                (s * 0.292, -0.055, -0.374, 0.036, 0.119),
                (s * 0.255, -0.094, -0.415, 0.009, 0.052),
            ],
            h3,
            hair,
            16,
        )
    pipe(
        'Bob • face frame',
        [
            (0.084, -0.179, 0.183, 0.047),
            (0.195, -0.167, 0.133, 0.065),
            (0.247, -0.147, -0.048, 0.046),
            (0.244, -0.148, -0.173, 0.048),
            (0.216, -0.157, -0.251, 0.03),
            (0.173, -0.162, -0.269, 0.003),
        ],
        h2,
        hair,
        14,
    )


def quiff(hair, name):
    s = 1 if name == 'albert' else -1
    pipe(
        'Quiff',
        [
            (-s * 0.210, -0.116, 0.148, 0.041, 0.04),
            (-s * 0.14, -0.198, 0.186, 0.061, 0.063),
            (-s * 0.039, -0.211, 0.182, 0.069, 0.081),
            (s * 0.076, -0.202, 0.184, 0.077, 0.082),
            (s * 0.166, -0.17, 0.229, 0.109, 0.105),
            (s * 0.171, -0.104, 0.268, 0.117, 0.11),
            (s * 0.12, -0.028, 0.272, 0.076, 0.091),
        ],
        h3,
        hair,
        16,
    )
    oval('Pompadour', (s * 0.157, -0.153, 0.257), (0.126, 0.141, 0.121), h2, hair, n=20, k=12)
    if name == 'sam':
        oval('Second curl', (-0.052, -0.19, 0.226), (0.112, 0.108, 0.093), h3, hair, n=18, k=12)
    else:
        for side in (-1, 1):
            pipe(
                'Moustache',
                [
                    (0, -0.235, -0.09, 0.009),
                    (side * 0.021, -0.239, -0.089, 0.019),
                    (side * 0.049, -0.233, -0.093, 0.019),
                    (side * 0.074, -0.227, -0.112, 0.013),
                    (side * 0.083, -0.217, -0.12, 0.002),
                ],
                h,
                hair,
            )
        oval('Goatee', (0, -0.196, -0.206), (0.056, 0.033, 0.046), h, hair, (-0.53, 0, 0), n=16, k=12)


def curls(hair, name):
    for i in range(-2, 3):
        lift = 0.024 if i in (-1, 1) else 0
        oval(
            'Curl',
            (0.102 * i, -0.184 + 0.019 * i * i, 0.235 - 0.022 * i * i + lift),
            (0.105, 0.117, 0.103),
            h3 if i % 2 else h2,
            hair,
            n=18,
            k=12,
        )
    if name == 'taylor':
        for x, y, z, r in [
            (-0.236, -0.108, 0.08, 0.08),
            (-0.263, -0.063, 0.006, 0.063),
            (-0.272, -0.01, -0.077, 0.051),
            (0.18, -0.16, 0.225, 0.107),
        ]:
            oval('Side curl', (x, y, z), (r, r, r), h3, hair, n=16, k=12)
        pipe(
            'Cowlick',
            [
                (0.055, -0.13, 0.279, 0.05),
                (0.11, -0.108, 0.327, 0.056),
                (0.137, -0.118, 0.365, 0.026),
                (0.121, -0.117, 0.394, 0.002),
            ],
            h2,
            hair,
        )
    else:
        for i in range(-2, 3):
            oval(
                'Fringe curl',
                (0.106 * i, -0.231 + 0.021 * i * i, 0.152 + 0.008 * (i % 2)),
                (0.082, 0.078, 0.063),
                h3,
                hair,
                n=14,
                k=10,
            )


def style(name, head):
    if name == 'david':
        return sc.hairbuild(head)
    if name == 'potato':
        return potato(head)
    hair = sc.cap(head)
    if name == 'ryan':
        baseball_cap(hair)
    elif name in ('aaron', 'kevin', 'alvin', 'yoha'):
        parted(hair, name)
        if name == 'yoha':
            long_hair(hair)
    elif name in ('sam', 'albert'):
        quiff(hair, name)
    elif name in ('chalse', 'taylor'):
        curls(hair, name)
    elif name == 'aiden':
        pipe(
            'Low fringe',
            [
                (-0.258, -0.084, 0.04, 0.008, 0.012),
                (-0.22, -0.162, 0.114, 0.069, 0.071),
                (-0.119, -0.201, 0.157, 0.083, 0.079),
                (0.039, -0.214, 0.16, 0.082, 0.086),
                (0.182, -0.188, 0.153, 0.085, 0.086),
                (0.247, -0.152, 0.181, 0.043, 0.052),
                (0.248, -0.102, 0.216, 0.003, 0.006),
            ],
            h3,
            hair,
            18,
        )
    elif name == 'arnold':
        pipe(
            'High fade',
            [
                (-0.264, -0.109, 0.054, 0.015),
                (-0.227, -0.159, 0.159, 0.078),
                (-0.136, -0.211, 0.214, 0.096),
                (0.026, -0.20, 0.235, 0.106),
                (0.143, -0.177, 0.219, 0.103),
                (0.218, -0.137, 0.184, 0.093),
                (0.23, -0.073, 0.173, 0.049),
            ],
            h2,
            hair,
            18,
        )
        pipe(
            'Temple accent',
            [
                (-0.249, -0.127, -0.008, 0.003),
                (-0.262, -0.153, 0.052, 0.022),
                (-0.246, -0.199, 0.089, 0.025),
                (-0.205, -0.231, 0.114, 0.026),
                (-0.155, -0.242, 0.127, 0.007),
            ],
            mat('Violet streak', '705495'),
            hair,
            12,
        )
    else:
        raise ValueError(f'Unknown profile {name}')
    if name in ('alvin', 'taylor'):
        glasses(head, name)
