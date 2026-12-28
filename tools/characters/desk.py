"""Seated gestures with matching start/end poses at both desk heights."""

from math import cos, exp, pi, sin

from mathutils import Matrix, Vector
from motion import (
    EYE,
    KNUCKLES,
    align,
    keyboard_pose,
    knee_position,
    palm_rotation,
    pivot,
    rotate,
    smooth,
)

GESTURES = {'Desk': 5, 'Typing': 3.2, 'Reading': 3.8, 'DualReading': 4.8, 'Welcome': 2}


def welcome_arm(t, raised, shoulder, elbow, wrist, hand):
    # Pivot each segment through an arc so the wrist clears the keys and
    # the elbow stays outside the torso on the way up and back down.
    def arc(start, end):
        length = start.length + (end.length - start.length) * raised
        return start.lerp(end, raised).normalized() * length

    phase = 4 * pi * (t - 0.48) / 1.04
    energy = smooth(0.32, 0.58, t) * (1 - smooth(1.38, 1.64, t))
    sweep = 0.225 * energy * sin(phase)
    tilt = -0.23 + sweep
    upper = arc(elbow - shoulder, Vector((-0.208, -0.131, -0.024 + 0.041 * sweep)))
    lower = arc(wrist - elbow, Vector((0.206 * sin(tilt), -0.102, 0.206 * cos(tilt))))
    # Let the wrist follow the forearm, with the palm facing forward.
    follow = 0.155 * energy * sin(phase - 0.43)
    wave = rotate(0.075, tilt + follow) @ rotate(pi, 0, -pi / 2)
    palm = hand.to_quaternion().slerp(wave.to_quaternion(), raised)
    elbow = shoulder + upper
    return elbow, elbow + lower, palm.to_matrix().to_4x4()


def desk(gesture, t, seat_id, joints, P, N):
    def hold(start, rise, fall, end):
        return smooth(start, rise, t) * (1 - smooth(fall, end, t))

    breath = (1 - cos(2 * pi * t / GESTURES[gesture])) / 2
    first = second = glance = lift = nod = raised = 0
    if gesture == 'Welcome':
        raised = hold(0.04, 0.48, 1.52, 1.96)
        nod = 0.083 * hold(0.40, 0.63, 0.68, 0.95)
        blinks = (0.57,)
    elif gesture == 'DualReading':
        # Read each screen for a beat. The shoulders follow the head a little later.
        lift = hold(0.10, 0.76, 4.15, 4.78)
        glance = 1.76 * (hold(0.12, 0.86, 1.95, 2.63) - hold(1.95, 2.63, 4.00, 4.74))
        nod = 0.075 * hold(1.08, 1.43, 1.54, 1.84) + 0.062 * hold(3.1, 3.44, 3.51, 3.86)
        blinks = (0.24, 2.21, 4.34)
    elif gesture == 'Reading':
        # Lift the gaze, scan across the screen, then give a small nod.
        lift = hold(0.08, 0.72, 3.07, 3.76)
        glance = -0.46 * hold(0.12, 0.91, 1.44, 2.28) + 0.38 * hold(1.58, 2.36, 2.78, 3.58)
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
    # Let the backrest take a little weight while reading. Draw the elbows
    # in with the shoulders while keeping fingertips resting on the keys.
    recline = 0.13 * lift
    torso = 0.029 * glance
    if gesture == 'DualReading':
        torso = 0.073 * (hold(0.25, 1, 2.04, 2.81) - hold(2.04, 2.81, 4.08, 4.80))
    chest = pivot(P, center, rotate(0.153 - 0.014 * breath + 0.3 * nod - recline, 0, torso))
    pitch = 0.06 + nod + (-0.125 if gesture == 'Desk' else 0.09) * lift
    head = pivot(N, chest @ N, rotate(pitch, -0.035 * glance, 0.19 * glance))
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
        elbow.y += 0.21 * recline
        hand = palm_rotation(side, -1.49 + 4 * tap, tap=tap)
        if raised and side == -1:
            elbow, wrist, hand = welcome_arm(t, raised, chest @ S, elbow, wrist, hand)
        pose['Arm' + suffix] = align(S, E, chest @ S, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger, (base, spread) in KNUCKLES.items():
        pose[finger] = pose['Hand.R']
        if raised:
            unroll = 0.14 if finger == 'Thumb' else 0.41
            pose[finger] = pose['Hand.R'] @ pivot(base, base, rotate(spread * raised, unroll * raised))
    return pose
