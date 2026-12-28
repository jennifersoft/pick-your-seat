"""Bake the office walk, sit and greeting clips onto a shared Blender armature."""

import json
import os
from math import cos, exp, pi, sin, sqrt

import bpy
from mathutils import Euler, Matrix, Vector

# Knuckles are articulated on the waving hand only. The other hand stays relaxed.
KNUCKLES = {
    'Index': (Vector((-0.327, -0.111, 0.775)), -0.20),
    'Middle': (Vector((-0.322, -0.085, 0.775)), -0.06),
    'Ring': (Vector((-0.318, -0.057, 0.775)), 0.075),
    'Little': (Vector((-0.314, -0.031, 0.775)), 0.21),
    'Thumb': (Vector((-0.314, -0.094, 0.818)), -0.54),
}
STRIDE = 1.91
EYE = Vector((0, -0.229, 1.551))
FORWARD = Vector((0, -1, 0))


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


def walk(sample, duration, seat_id, joints, P, N):
    t = sample['t']
    step, seated, turn = sample['step'], sample['settle'], sample['turn']
    strength, look = sample['strength'], sample['headYaw']
    phase = sample['distance'] / STRIDE
    theta = 2 * pi * phase
    prepare = smooth(duration - 0.96, duration - 0.40, t)

    # Shift weight, lean forward and let the seat cushion absorb the landing.
    elapsed = t - duration
    spring = sin(2.1 * pi * clamp((elapsed + 0.025) / 0.46)) * exp(-max(0, elapsed) * 7)
    settle = clamp(seated + 0.042 * spring, 0, 1.022)
    typing = smooth(0.02, 0.46, elapsed)
    center = Vector(
        (
            -0.022 * sin(theta + 0.6) * strength,
            0.01 * strength * (1 - cos(2 * theta)) - 0.018 * prepare,
            P.z - strength * (0.044 - 0.031 * cos(2 * theta)) - 0.042 * prepare - 0.008 * sin(pi * step),
        )
    )
    center.z = lerp(center.z, 0.621, settle)
    pelvis = pivot(
        P, center, rotate(0.03 * strength, 0.03 * cos(theta) * strength, -0.059 * sin(theta) * strength)
    )
    tuck = sin(pi * seated)
    pitch = (
        0.103 * strength
        + 0.045 * turn
        + 0.217 * tuck
        + 0.153 * seated
        - 0.021 * spring
        + 0.008 * sin(t * 4.5) * typing
    )
    twist = 0.112 * sin(theta - 0.1) * strength + 0.11 * look + 0.021 * sin(elapsed * 2.7) * typing
    chest = pivot(P, center, rotate(pitch, 0.041 * sin(theta + 0.42) * strength, twist))
    nod = 0.053 * exp(-(((elapsed - 0.086) / 0.17) ** 2))
    head = pivot(
        N,
        chest @ N,
        rotate(
            0.008
            + 0.013 * cos(2 * theta - 0.25) * strength
            + 0.027 * turn
            + 0.087 * tuck
            + 0.078 * seated
            + nod,
            0.019 * sin(theta - 0.08) * strength + 0.017 * typing,
            look + 0.034 * sin(theta - 0.34) * strength - 0.06 * typing,
        ),
    )
    blink = max(exp(-(((t - x) / 0.052) ** 2)) for x in (1.50, 3.59, duration - 0.17))
    eyes = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.92 * blink, 1)))
    pose = {'Pelvis': pelvis, 'Chest': chest, 'Head': head, 'Blink': eyes}

    for side, (suffix, A, B, D, S, E, W) in joints.items():
        # During stance the shoe travels backward at the same speed as the route.
        f = (phase + (0.5 if side == 1 else 0) + 0.166) % 1
        air = clamp((f - 0.332) / 0.668)
        reach = (
            STRIDE * (f - 0.166)
            if f < 0.332
            else STRIDE * 0.166 * cos(pi * air) + 0.156 * sin(2 * pi * air)
        )
        lift = sin(pi * air) ** 2 * strength
        roll = lift * (0.61 - 0.86 * air)

        # Facing -Y in Blender reverses local X relative to the game's -Z facing.
        lateral = -sample['lateral']
        lead = lateral * side > 0
        slide = smooth(0 if lead else 0.25, 0.78 if lead else 1, step)
        ankle = Vector(
            (
                side * (0.123 + 0.002 * strength) + lateral * (slide - step),
                reach * strength
                - 0.119 * turn
                - 0.355 * seated
                + side * 0.036 * (1 - strength) * (1 - prepare),
                D.z + lift * (0.174 + 0.065 * cos(pi * air)) + 0.109 * sin(pi * slide),
            )
        )
        hip = pelvis @ A
        knee = knee_position(hip, ankle, (B - A).length, (D - B).length)
        pose['Thigh' + suffix] = align(A, B, hip, knee)
        pose['Shin' + suffix] = align(B, D, knee, ankle)
        pose['Shoe' + suffix] = pivot(D, ankle, rotate(roll, 0, -side * 0.08 * strength))

        # Counter-swing the arms and raise the wrists clear of the approaching desk.
        swing = sin(2 * pi * (f - 0.166) - 0.10) * strength
        shoulder = chest @ S
        a = -0.045 - 0.608 * swing - 0.14 * turn
        b = a - 0.265 - 0.405 * strength - 0.21 * turn
        elbow = shoulder + Vector((side * 0.078, 0.245 * sin(a), -0.245 * cos(a)))
        wrist = elbow + Vector((side * 0.021, 0.235 * sin(b), -0.235 * cos(b)))
        grab = smooth(-0.70, 0.063, elapsed)
        palms = smooth(-0.385, 0.11, elapsed)
        height = 0.891 if seat_id == 12 else 0.846
        tap = typing * 0.007 * sin(elapsed * 15 + side * 1.9)
        elbow = elbow.lerp(Vector((side * 0.244, -0.253, height + 0.009 + tap * 0.42)), grab)
        wrist = wrist.lerp(Vector((0.146 * side + 0.043, -0.537, height + 0.004 + tap)), grab)
        wrist.z += 0.125 * sin(pi * grab) + 0.05 * tuck
        elbow.z += 0.087 * sin(pi * grab)
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        hand = rotate(0, -side * 1.405 * palms, -side * 0.097 * palms)
        hand @= rotate(lerp(b, -1.49 + tap * 4, palms))
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger in KNUCKLES:
        pose[finger] = pose['Hand.R']
    return pose


def greet(t, joints, P, N):
    """One-second seamless wave with the right wrist beside the face."""
    pose = {name: Matrix.Identity(4) for name in ('Pelvis', 'Chest', 'Head', 'Blink')}
    swing = sin(2 * pi * t)
    chest = pivot(P, P, rotate(-0.025, -0.03 + 0.018 * swing, 0.04))
    head = pivot(N, chest @ N, rotate(0.018, 0.036 - 0.027 * swing, 0.10))
    pose.update(Chest=chest, Head=head, Blink=head)
    for side, (suffix, _, _, _, S, E, W) in joints.items():
        for part in ('Thigh', 'Shin', 'Shoe'):
            pose[part + suffix] = Matrix.Identity(4)
        shoulder = chest @ S
        if side == -1:
            angle = -0.13 + 0.26 * swing
            elbow = shoulder + Vector((-0.24, -0.093, 0.026 + 0.014 * swing))
            wrist = elbow + Vector((0.22 * sin(angle), -0.076, 0.22 * cos(angle)))
            hand = rotate(0.08, angle + 0.17 * sin(2 * pi * t - 0.45)) @ rotate(pi, 0, pi / 2)
        else:
            elbow, wrist = chest @ E, chest @ W
            hand = chest.to_3x3().to_4x4()
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger, (base, spread) in KNUCKLES.items():
        unroll = 0.15 if finger == 'Thumb' else 0.43
        pose[finger] = pose['Hand.R'] @ pivot(base, base, rotate(spread, unroll))
    return pose


def animate(obj, joints, P, N):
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
                if key == 'Blink':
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
    bake('Greet', (greet(i / fps, joints, P, N) for i in range(fps + 1)))
    obj.animation_data.action = actions[0]
    scene.frame_set(0)
    return actions
