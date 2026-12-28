"""Seated gestures with matching start/end poses at both desk heights."""

from math import cos, exp, pi, sin

from mathutils import Matrix, Vector

from motion import EYE, KNUCKLES, align, keyboard_pose, knee_position, palm_rotation, pivot, rotate, smooth

GESTURES = {'Desk': 5, 'Typing': 3.2, 'Reading': 3.8}


def desk(gesture, t, seat_id, joints, P, N):
    def hold(start, rise, fall, end):
        return smooth(start, rise, t) * (1 - smooth(fall, end, t))

    breath = (1 - cos(2 * pi * t / GESTURES[gesture])) / 2
    first = second = glance = lift = nod = 0
    if gesture == 'Reading':
        # Lift the gaze, scan across the screen, then give a small nod.
        lift = hold(0.08, 0.72, 3.07, 3.76)
        glance = -1.35 * hold(0.12, 0.91, 1.44, 2.28) + 0.61 * hold(1.58, 2.36, 2.78, 3.58)
        nod = 0.085 * hold(2.45, 2.73, 2.78, 3.13)
        blinks = (0.41, 2.71)
    elif gesture == 'Typing':
        # Look down for the first phrase, pause, then finish with a shorter one.
        first = hold(0.15, 0.38, 1.63, 1.91)
        second = hold(2.01, 2.20, 2.85, 3.13)
        nod = 0.11 * hold(0.01, 0.52, 1.05, 1.71) + 0.054 * second
        blinks = (1.86,)
    else:
        first = hold(0.04, 0.24, 1.19, 1.41)
        second = hold(2.64, 2.91, 3.72, 4.03)
        glance = lift = hold(1.30, 1.83, 2.43, 2.89)
        blinks = (1.47, 4.33)

    blink = max(exp(-(((t - at) / 0.062) ** 2)) for at in blinks)
    center = Vector((0, -0.018, 0.621))
    pelvis = Matrix.Translation(center - P)
    chest = pivot(P, center, rotate(0.153 - 0.014 * breath + 0.3 * nod - 0.035 * lift, 0, 0.029 * glance))
    head = pivot(N, chest @ N, rotate(0.06 - 0.125 * lift + nod, -0.035 * glance, 0.19 * glance))
    eyes = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.95 * blink, 1)))
    pose = {'Pelvis': pelvis, 'Chest': chest, 'Head': head, 'Blink': eyes}

    for side, (suffix, A, B, D, S, E, W) in joints.items():
        hip = pelvis @ A
        ankle = Vector((side * 0.123, -0.355, 0.109))
        knee = knee_position(hip, ankle, (B - A).length, (D - B).length)
        pose['Thigh' + suffix] = align(A, B, hip, knee)
        pose['Shin' + suffix] = align(B, D, knee, ankle)
        pose['Shoe' + suffix] = Matrix.Translation(ankle - D)

        phase = 20 * t + 1.68 * side + 0.4 * sin(6 * t)
        tap = 0.011 * (first * sin(phase) + second * sin(0.84 * phase))
        reach = (first + second) * sin(5 * t + side)
        elbow, wrist = keyboard_pose(seat_id, side, tap, reach)
        pose['Arm' + suffix] = align(S, E, chest @ S, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        hand = palm_rotation(side, -1.49 + 4 * tap, tap=tap)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger in KNUCKLES:
        pose[finger] = pose['Hand.R']
    return pose
