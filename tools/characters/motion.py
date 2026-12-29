"""Bake the office walk, sit and greeting clips onto a shared Blender armature."""

import json
import os
from math import cos, exp, pi, sin, sqrt

import bpy
from mathutils import Euler, Matrix, Vector

# Right hand in bind space. Mirror across X for two-handed reactions.
KNUCKLES = {
    'Index': (Vector((-0.327, -0.111, 0.775)), -0.20),
    'Middle': (Vector((-0.322, -0.085, 0.775)), -0.06),
    'Ring': (Vector((-0.318, -0.057, 0.775)), 0.075),
    'Little': (Vector((-0.314, -0.031, 0.775)), 0.21),
    'Thumb': (Vector((-0.314, -0.094, 0.818)), -0.54),
}
EYE = Vector((0, -0.229, 1.551))
MOUTH = Vector((0, -0.227, 1.449))
FORWARD = Vector((0, -1, 0))


def fingers(side):
    for name, (base, spread) in KNUCKLES.items():
        key = name if side < 0 else name + '.L'
        yield name, key, Vector((-side * base.x, base.y, base.z)), spread


def clamp(x, low=0, high=1):
    return max(low, min(high, x))


def smooth(a, b, x):
    v = clamp((x - a) / (b - a))
    return v * v * (3 - 2 * v)


def lerp(a, b, t):
    return a + (b - a) * t


def rotate(x=0, y=0, z=0):
    return Euler((x, y, z), 'XYZ').to_matrix().to_4x4()


def pivot(origin, target, rotation):
    return Matrix.Translation(target) @ rotation @ Matrix.Translation(-origin)


def align(a, b, c, d):
    """Map a bone's rest axis a→b onto c→d in armature space."""
    rotation = (b - a).rotation_difference(d - c)
    return pivot(a, c, rotation.to_matrix().to_4x4())


def knee_position(hip, ankle, upper, lower):
    axis = ankle - hip
    distance = axis.length
    axis.normalize()
    bend = (FORWARD - axis * axis.dot(FORWARD)).normalized()
    along = clamp((upper**2 - lower**2 + distance**2) / (2 * distance), 0, upper)
    return hip + axis * along + bend * sqrt(max(0.00009, upper**2 - along**2))


def keyboard_pose(seat_id, side, tap=0, reach=0):
    # Keep the cuffs just behind the wrists and fingertips over the key rows.
    height = 0.891 if seat_id == 12 else 0.846
    elbow = Vector((side * 0.193 + 0.031, -0.314, height + 0.009 + 0.4 * tap))
    wrist = Vector((0.113 * side + 0.058 + 0.021 * reach, -0.537, height + 0.004 + tap))
    return elbow, wrist


def palm_rotation(side, pitch, palms=1, tap=0):
    tilt = rotate(0.142 * palms - 1.6 * tap, -side * 0.23 * palms)
    return tilt @ rotate(0, -side * 1.405 * palms, -side * 0.097 * palms) @ rotate(pitch)


def walk(sample, duration, seat_id, joints, P, N):
    t = sample['t']
    step, seated, turn = sample['step'], sample['settle'], sample['turn']
    strength, look = sample['strength'], sample['headYaw']
    theta = pi * sample['beat']
    lead = 1 if sample['lateral'] < 0 else -1
    elapsed = t - duration
    prepare = smooth(-1.45, -0.54, elapsed)
    # Transfer weight onto the trailing leg first, then onto the leading leg.
    balance = -lead * 0.032 * sin(2 * pi * step)
    center = Vector(
        (
            -0.04 * cos(theta - 0.12) * strength + balance,
            -0.018 * prepare - 0.01 * sin(2 * theta) * strength,
            P.z
            - (0.053 - 0.023 * cos(2 * theta)) * strength
            - 0.042 * prepare
            - 0.058 * sin(pi * step) ** 2,
        )
    )
    # Respect the leg length on the outside of bends and during the wide sidestep.
    for side, foot in zip((-1, 1), sample['feet']):
        dx = foot['x'] - (center.x + side * 0.103)
        dy = foot['y'] - center.y
        center.z = min(center.z, foot['z'] + sqrt(max(0, 0.785**2 - dx**2 - dy**2)))

    # Cushion compression, a small rebound, then the exact resting pose of Desk.
    spring = sin(2 * pi * clamp((elapsed + 0.08) / 0.40)) * exp(-max(0, elapsed) * 6)
    center.z = lerp(center.z, 0.621, seated + 0.060 * spring)
    pelvis = pivot(
        P,
        center,
        rotate(0.045 * strength, 0.044 * cos(theta + 0.24) * strength, -0.11 * sin(theta) * strength),
    )
    tuck = sin(pi * seated)
    check = sin(pi * smooth(-1.32, -0.37, elapsed)) * lead
    pitch = (
        0.078 * strength
        + 0.058 * turn
        + 0.29 * tuck
        + 0.153 * seated
        - 0.036 * spring
        + 0.023 * sin(2 * theta - 0.2) * strength
    )
    twist = 0.165 * sin(theta - 0.24) * strength + 0.43 * look - 0.115 * check
    chest = pivot(P, center, rotate(pitch, 0.044 * cos(theta - 0.5) * strength + 0.52 * balance, twist))
    nod = 0.091 * exp(-(((elapsed - 0.07) / 0.15) ** 2)) * (1 - smooth(0.12, 0.32, elapsed))
    head = pivot(
        N,
        chest @ N,
        rotate(
            0.01
            + 0.026 * cos(2 * theta - 0.45) * strength
            + 0.135 * abs(check)
            + 0.116 * tuck
            + 0.05 * seated
            + nod,
            0.031 * sin(theta - 0.1) * strength + 0.061 * check,
            look + 0.046 * sin(theta - 0.5) * strength - 0.27 * check,
        ),
    )
    blink = max(exp(-(((t - x) / 0.064) ** 2)) for x in (1.42, duration - 1.16, duration + 0.086))
    eyes = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.96 * blink, 1)))
    pose = {'Pelvis': pelvis, 'Chest': chest, 'Head': head, 'Blink': eyes}

    for side, (suffix, A, B, D, S, E, W) in joints.items():
        foot = sample['feet'][int(side == 1)]
        ankle = Vector((foot['x'], foot['y'], foot['z']))
        hip = pelvis @ A
        knee = knee_position(hip, ankle, (B - A).length, (D - B).length)
        pose['Thigh' + suffix] = align(A, B, hip, knee)
        pose['Shin' + suffix] = align(B, D, knee, ankle)
        pose['Shoe' + suffix] = pivot(
            D, ankle, rotate(foot['roll'], 0, foot['yaw'] - side * 0.08 * strength)
        )

        # Counter-swing and reach over the desk with the leading hand first.
        swing = -side * sin(theta - 0.16) * strength
        shoulder = chest @ S
        a = -0.058 - 0.54 * swing - 0.145 * turn
        b = a - 0.27 - 0.29 * strength - 0.15 * turn + 0.11 * strength * cos(theta) * side
        elbow = shoulder + Vector((side * (0.079 + 0.017 * abs(swing)), 0.241 * sin(a), -0.241 * cos(a)))
        wrist = elbow + Vector((side * (0.016 - 0.035 * swing), 0.232 * sin(b), -0.232 * cos(b)))
        lag = 0 if side == lead else 0.115
        grab = smooth(-0.73 + lag, 0.105 + lag, elapsed)
        palms = smooth(-0.39 + lag, 0.10 + lag, elapsed)
        desk_elbow, desk_wrist = keyboard_pose(seat_id, side)
        elbow = elbow.lerp(desk_elbow, grab)
        wrist = wrist.lerp(desk_wrist, grab)
        wrist.z += 0.099 * sin(pi * grab) + 0.048 * tuck
        elbow.z += 0.065 * sin(pi * grab)
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        hand = palm_rotation(side, lerp(b, -1.49, palms), palms)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger in KNUCKLES:
        pose[finger] = pose['Hand.R']
    return pose


def animate(obj, joints, P, N, names):
    from confirm import CONFIRM_SECONDS, confirm
    from desk import GESTURES, desk
    from devices import DURATIONS as devices
    from devices import contact_points, operate
    from finale import FINALE_SECONDS, finale
    from gait import gait
    from greetings import GREET_SECONDS, greet
    from stretch import DURATIONS as breaks
    from stretch import stretch

    with open(os.environ['CHARACTER_ROUTES'], encoding='utf8') as file:
        samples = json.load(file)
    fps = samples['fps']
    scene = bpy.context.scene
    scene.render.fps = fps
    scene.render.fps_base = 1
    scene.frame_start = 0
    scene.frame_end = max(len(route['frames']) - 1 for route in samples['routes'])
    obj.animation_data_create()
    actions = []

    def bake(name, frames):
        obj.animation_data.action = None
        previous = {}
        for i, pose in enumerate(frames):
            # Non-reaction clips leave these joints at rest relative to their parents.
            pose.setdefault('Smile', pose['Head'])
            pose.setdefault('Brow', pose['Head'])
            for finger in KNUCKLES:
                pose.setdefault(finger + '.L', pose['Hand.L'])
            for bone in obj.pose.bones:
                key = bone.name
                bind = bone.bone.matrix_local
                # Convert global displacements into Blender's parent-relative rest axes.
                delta = pose[key]
                if bone.parent:
                    delta = pose[bone.parent.name].inverted() @ delta
                position, rotation, scale = (bind.inverted() @ delta @ bind).decompose()
                if key in previous and rotation.dot(previous[key]) < 0:
                    rotation.negate()
                previous[key] = rotation
                bone.rotation_mode = 'QUATERNION'
                bone.location = position
                bone.rotation_quaternion = rotation
                bone.keyframe_insert(data_path='rotation_quaternion', frame=i, group=key)
                bone.keyframe_insert(data_path='location', frame=i, group=key)
                if key in ('Blink', 'Smile'):
                    bone.scale = scale
                    bone.keyframe_insert(data_path='scale', frame=i, group=key)
        action = obj.animation_data.action
        action.name = name
        action.use_fake_user = True
        actions.append(action)

    for route in samples['routes']:
        seat_id = route['id']
        bake(
            f'Seat{seat_id:02d}',
            (walk(frame, route['duration'], seat_id, joints, P, N) for frame in route['frames']),
        )

    def loop(seconds):
        return (i / fps for i in range(round(fps * seconds) + 1))

    first = samples['routes'][0]
    rest = walk(first['frames'][0], first['duration'], first['id'], joints, P, N)
    for name in names:
        bake('Gait_' + name, (gait(name, t, joints, P, N) for t in loop(1)))
        bake('Greet_' + name, (greet(name, t, joints, P, N) for t in loop(GREET_SECONDS)))
        bake('Confirm_' + name, (confirm(name, t, joints, P, N, rest) for t in loop(CONFIRM_SECONDS)))
    for gesture, seconds in GESTURES.items():
        for suffix, seat in [('', 0), ('High', 12)]:
            bake(gesture + suffix, (desk(gesture, t, seat, joints, P, N) for t in loop(seconds)))
    points = contact_points(bpy.data.objects['alvin'])
    for suffix, seat in [('', 0), ('High', 12)]:
        seated = desk('Desk', 0, seat, joints, P, N)
        for facing in ((1, -1) if seat == 0 else (-1,)):
            clip = 'Finale' if facing == 1 else 'FinaleTurn' + suffix
            bake(
                clip,
                (finale(t, facing, seat, joints, P, N, seated) for t in loop(FINALE_SECONDS)),
            )
        for gesture, seconds in devices.items():
            bake(
                gesture + suffix,
                (
                    operate(gesture, t, joints, P, N, seated, samples['targets'], points)
                    for t in loop(seconds)
                ),
            )
        for gesture, seconds in breaks.items():
            bake(gesture + suffix, (stretch(gesture, t, seat, joints, P, N) for t in loop(seconds)))
        for name in names:
            bake(
                'Seated_' + name + suffix,
                (confirm(name, t, joints, P, N, seated, seat) for t in loop(CONFIRM_SECONDS)),
            )
    obj.animation_data.action = actions[0]
    scene.frame_set(0)
    return actions
