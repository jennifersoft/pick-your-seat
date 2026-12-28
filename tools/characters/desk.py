"""Seated work cycle shared by the two desk heights."""

from math import cos, exp, pi, sin

from mathutils import Matrix, Vector

from motion import EYE, KNUCKLES, align, knee_position, pivot, rotate, smooth

DESK_SECONDS = 5


def desk(t, seat_id, joints, P, N):
    # Pause between phrases to look up at the monitor. All gestures ease
    # back to the resting pose before the loop wraps.
    breath = (1 - cos(2 * pi * t / DESK_SECONDS)) / 2
    glance = smooth(1.30, 1.83, t) * (1 - smooth(2.43, 2.89, t))
    blink = max(exp(-(((t - at) / 0.062) ** 2)) for at in (1.47, 4.33))
    center = Vector((0, -0.018, 0.621))
    pelvis = Matrix.Translation(center - P)
    chest = pivot(P, center, rotate(0.153 - 0.014 * breath, 0, 0.029 * glance))
    head = pivot(N, chest @ N, rotate(0.06 - 0.082 * glance, -0.035 * glance, 0.17 * glance))
    eyes = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.95 * blink, 1)))
    pose = {'Pelvis': pelvis, 'Chest': chest, 'Head': head, 'Blink': eyes}

    first = smooth(0.04, 0.24, t) * (1 - smooth(1.19, 1.41, t))
    second = smooth(2.64, 2.91, t) * (1 - smooth(3.72, 4.03, t))
    height = 0.891 if seat_id == 12 else 0.846
    for side, (suffix, A, B, D, S, E, W) in joints.items():
        hip = pelvis @ A
        ankle = Vector((side * 0.123, -0.355, 0.109))
        knee = knee_position(hip, ankle, (B - A).length, (D - B).length)
        pose['Thigh' + suffix] = align(A, B, hip, knee)
        pose['Shin' + suffix] = align(B, D, knee, ankle)
        pose['Shoe' + suffix] = Matrix.Translation(ankle - D)

        phase = 20 * t + 1.68 * side + 0.4 * sin(6 * t)
        tap = 0.012 * (first * sin(phase) + second * sin(0.84 * phase))
        reach = (first + second) * sin(5 * t + side)
        elbow = Vector((side * 0.244, -0.253, height + 0.009 + 0.4 * tap))
        wrist = Vector((0.146 * side + 0.043 + 0.014 * reach, -0.537, height + 0.004 + tap))
        pose['Arm' + suffix] = align(S, E, chest @ S, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        hand = rotate(0, -side * 1.405, -side * 0.097) @ rotate(-1.49 + 4 * tap)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger in KNUCKLES:
        pose[finger] = pose['Hand.R']
    return pose
