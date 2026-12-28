"""Matching one-shot reactions for the portrait and the seated character."""

from math import cos, exp, sin

from mathutils import Matrix, Vector
from motion import (
    EYE,
    MOUTH,
    align,
    fingers,
    keyboard_pose,
    knee_position,
    palm_rotation,
    pivot,
    rotate,
    smooth,
)

CONFIRM_SECONDS = 1.8


def hold(t, start, peak, release, end):
    return smooth(start, peak, t) * (1 - smooth(release, end, t))


def pulse(t, peak, width):
    return exp(-(((t - peak) / width) ** 2))


def cheer(t, side, seated):
    """David's two staggered fist pumps, with a little follow-through at the wrists."""
    beat = t - (0.065 if side == 1 else 0)
    up = hold(beat, 0.177, 0.545, 0.88, 1.47)
    accent = pulse(beat, 0.517, 0.158)
    relax = pulse(beat, 1.39, 0.132)
    angle = (
        -0.058
        + 0.16 * pulse(t, 0.255, 0.103)
        - 0.47 * up
        - 0.30 * accent
        + 0.167 * pulse(t, 0.735, 0.122)
        + 0.066 * relax
    )
    outer = 0.079 + 0.052 * up + 0.035 * accent + 0.055 * pulse(beat, 0.355, 0.133) + 0.015 * relax
    arm = Vector((side * outer, 0.241 * sin(angle), -0.241 * cos(angle)))
    # At a desk, start with the forearms already pointing forward.
    fore = (-1.53 if seated else -0.328) * (1 - up) - 2.573 * up - 0.058 * accent + 0.06 * relax
    lower = Vector((side * (0.016 - 0.087 * up), 0.232 * sin(fore), -0.232 * cos(fore)))
    hand = rotate(0, side * 0.07 * up, -side * 0.35 * up) @ rotate(fore - 0.05 * up)
    return arm, lower, hand, 'fist', hold(beat, 0.11, 0.38, 1.05, 1.48)


def gesture(name, t, side, seated):
    """Arm directions in shoulder space. Positive X means outward on either side."""
    if name == 'david':
        return cheer(t, side, seated)
    right = side == -1
    up = hold(t, 0.10, 0.54, 0.99, 1.55)
    shape = 'relaxed'
    tilt = twist = 0
    arm = (0.079, -0.014, -0.241)
    lower = (0.016, -0.075, -0.22)
    pitch = -0.328

    if name == 'aaron':  # Fold both hands at the waist for a polite bow.
        up = hold(t, 0.055, 0.42, 1.08, 1.62)
        arm = (0.029, -0.087, -0.233)
        lower = (-0.175, -0.121, -0.102 if right else -0.047)
        pitch, tilt, twist = -0.60, 1.25, -1.15
        if seated:
            lower = (-0.175, -0.146, 0.088 if right else 0.138)
            pitch = -1.84
    elif name == 'aiden':  # Two Vs framing the face.
        up = hold(t, 0.09 if right else 0.17, 0.51 if right else 0.61, 1.08, 1.49)
        arm = (0.211, -0.12, -0.074 if right else -0.035)
        lower = (-0.066, -0.1, 0.201)
        pitch, tilt, twist = -2.98, 0.21 + 0.13 * sin(12 * t), -1.43
        shape = 'peace'
    elif name == 'albert' and right:  # Thumbs up, extended towards the viewer.
        reach = pulse(t, 0.64, 0.15)
        arm = (0.096, -0.17 - 0.07 * reach, -0.15 + 0.06 * reach)
        lower = (-0.055, -0.17, 0.143 - 0.05 * reach)
        pitch, tilt, shape = -1.68, 0.14, 'thumb'
    elif name == 'alvin':  # Two separate palm contacts.
        clap = pulse(t, 0.59, 0.094) + pulse(t, 0.93, 0.094)
        up = hold(t, 0.06, 0.41, 1.10, 1.54)
        arm = (0.078 - 0.078 * clap, -0.182, -0.175)
        lower = (-0.112 - 0.05 * clap, -0.152, 0.092 - 0.033 * clap)
        pitch, tilt = -2.62, 0.086 - 0.113 * clap
    elif name == 'arnold' and right:  # Two-finger salute, then flick away.
        flick = smooth(0.68, 1.09, t)
        arm = (0.204, -0.139, 0.032 + 0.043 * flick)
        lower = (-0.055 + 0.22 * flick, -0.084, 0.214)
        pitch, tilt, twist = -3.00, -1.02 + 1.60 * flick, -0.92
        shape = 'salute'
    elif name == 'chalse':  # Open both palms, with a small shrug.
        arm = (0.188, -0.026, -0.161 + 0.143 * pulse(t, 0.64, 0.16))
        lower = (0.137, -0.135, 0.104)
        pitch, tilt, twist, shape = -2.42, 1.20, -0.18, 'open'
    elif name == 'kevin' and right:  # One raised fist, then pull it down.
        punch = hold(t, 0.31, 0.56, 0.68, 0.96)
        arm = (0.167, -0.121, -0.14 + 0.31 * punch)
        lower = (-0.041 + 0.113 * punch, -0.101, 0.211)
        pitch, tilt, shape = -2.88, -0.15 + 0.52 * punch, 'fist'
    elif name == 'potato':  # Arms sweep out in a wide V during the hop.
        up = hold(t, 0.23, 0.58, 0.72, 1.37)
        arm = (0.218, -0.044, 0.127)
        lower = (0.144, -0.05, 0.183)
        pitch, tilt, twist, shape = -2.99, 0.46, -1.46, 'open'
    elif name == 'ryan' and not right:  # Hand on hip under the cap nod.
        arm = (0.175, 0.035, -0.181)
        lower = (-0.152, -0.129, -0.113)
        pitch, tilt, shape = -0.69, 0.35, 'fist'
        if seated:
            lower, pitch = (-0.144, -0.158, 0.036), -1.88
    elif name == 'sam':  # Diagonal disco point.
        if right:
            arm = (0.181, -0.085, -0.156)
            lower = (-0.178, -0.118, -0.091)
            pitch, tilt = -0.76, 0.72
            if seated:
                lower, pitch = (-0.152, -0.135, 0.058), -1.85
        else:
            arm = (0.196, -0.067, 0.143)
            lower = (0.151, -0.021, 0.175)
            pitch, tilt, twist, shape = -2.99, 0.61, -1.13, 'point'
    elif name == 'taylor' and right:  # Touch the outer rim of the glasses.
        tap = pulse(t, 0.78, 0.116)
        arm = (0.109, -0.221, -0.064 + 0.031 * tap)
        lower = (-0.109, -0.081, 0.187)
        pitch, tilt, shape = -3.15, -0.19, 'point'
    elif name == 'yoha':  # Open palms below the cheeks.
        arm = (-0.044, -0.137, -0.205)
        lower = (-0.1, -0.117, 0.17)
        pitch, tilt, twist, shape = -3.14, 1.02, -1.48, 'open'
    elif seated:
        # Keep the inactive hand on the desk for one-handed gestures.
        up = 0

    def arc(rest, target):
        # Keep the wrists in front of the body on the way up and down.
        start = Vector(rest)
        end = Vector((target[0] * side, *target[1:]))
        return end if seated else start.slerp(end, up)

    upper = arc((side * 0.079, -0.014, -0.241), arm)
    forearm = arc((side * 0.016, -0.075, -0.22), lower)
    goal = rotate(pitch, side * tilt) @ rotate(0, 0, side * twist)
    if not seated:
        palm = rotate(-0.328).to_quaternion().slerp(goal.to_quaternion(), up)
        goal = palm.to_matrix().to_4x4()
    return upper, forearm, goal, shape, up


def from_keyboard(seat_id, side, shoulder, elbow, wrist, hand, up):
    """Sweep around the desk edge, lifting the palms before pulling them in."""
    def arc(start, end):
        length = start.length + (end.length - start.length) * up
        return start.slerp(end, up).normalized() * length

    initial, keys = keyboard_pose(seat_id, side)
    bend = 4 * up * (1 - up)
    forearm = arc(keys - initial, wrist - elbow)
    elbow = shoulder + arc(initial - shoulder, elbow - shoulder)
    elbow.z += 0.04 * bend
    wrist = elbow + forearm
    wrist.z += 0.035 * bend
    palm = palm_rotation(side, -1.49).to_quaternion().slerp(hand.to_quaternion(), up)
    return elbow, wrist, palm.to_matrix().to_4x4()


def finger_angles(shape, finger, spread):
    # Fan and curl at the knuckles. A positive curl closes a mirrored hand.
    if shape == 'relaxed':
        return 0, 0
    if shape == 'open':
        return spread, -0.15 if finger == 'Thumb' else -0.43
    if shape == 'peace' and finger in ('Index', 'Middle'):
        return (0.30 if finger == 'Middle' else -0.34), -0.44
    if shape == 'salute' and finger in ('Index', 'Middle'):
        return 0, -0.44
    if shape == 'point' and finger == 'Index':
        return 0, -0.46
    if finger == 'Thumb':
        return (-0.84, -0.18) if shape == 'thumb' else (0.133, 0.47)
    return 0, 1.16


def confirm(name, t, joints, P, N, rest, seat_id=None):
    # Ease into and out of the matching rest pose, including gaze and fingertips.
    if t <= 0 or t >= CONFIRM_SECONDS:
        return rest.copy()

    joy = hold(t, 0.13, 0.41, 0.85, 1.54)
    turn = hold(t, 0.18, 0.60, 0.92, 1.54)
    lean = pulse(t, 0.255, 0.103)
    nod = pulse(t, 0.735, 0.122)
    lift = pulse(t, 0.50, 0.153)
    blink = max(pulse(t, 0.732, 0.071), 0.38 * pulse(t, 0.24, 0.061))
    smile = hold(t, 0.18, 0.49, 0.99, 1.68)
    jump = 0
    bow, tilt, sway, yaw = 0, -0.074 * joy, -0.019 * turn, 0.05 * turn
    if name == 'aaron':
        bow = 0.34 * hold(t, 0.29, 0.71, 0.84, 1.34)
        tilt = sway = yaw = 0
        blink = hold(t, 0.46, 0.595, 0.92, 1.1)
    elif name == 'aiden':
        tilt, sway = 0.20 * turn, 0.052 * turn
        nod *= 0.24
        blink = pulse(t, 1.02, 0.065)
    elif name == 'albert':
        yaw, tilt = 0.24 * joy, 0.064 * turn
        blink = pulse(t, 0.375, 0.067)
    elif name == 'alvin':
        nod = pulse(t, 0.62, 0.10) + 0.85 * pulse(t, 0.96, 0.11)
        blink = pulse(t, 0.94, 0.065)
        tilt = yaw = sway = 0
    elif name == 'arnold':
        nod = 0.45 * pulse(t, 0.63, 0.112)
        yaw, tilt = 0.095 * turn, 0.058 * turn
        blink = pulse(t, 0.57, 0.06)
    elif name == 'chalse':
        tilt = 0.19 * turn
        nod = 0.35 * pulse(t, 1.05, 0.094)
        yaw = -0.12 * turn
        blink = pulse(t, 1.13, 0.07)
    elif name == 'kevin':
        tilt, sway, yaw = 0.12 * joy, -0.058 * turn, 0.195 * joy
        nod = pulse(t, 0.91, 0.118)
        blink = pulse(t, 0.89, 0.07)
    elif name == 'potato':
        # Parabolic flight between compression and landing. Keep the hair in frame.
        phase = (t - 0.39) / 0.32
        jump = max(0, 4 * phase * (1 - phase)) * 0.102
        dip = 0.116 * pulse(t, 0.254, 0.105) + 0.084 * pulse(t, 0.804, 0.093)
        nod = pulse(t, 0.827, 0.115)
        blink = pulse(t, 0.806, 0.072)
        tilt = yaw = sway = 0
    elif name == 'ryan':
        lean, lift = 0, 0.6 * pulse(t, 0.37, 0.15)
        nod = 1.25 * pulse(t, 0.86, 0.237)
        blink = hold(t, 0.66, 0.80, 0.89, 1.02)
        tilt, sway, yaw = -0.06 * turn, 0.032 * turn, -0.075 * turn
        dip = 0.016 * nod
    elif name == 'sam':
        tilt, sway, yaw = -0.22 * turn, -0.061 * turn, -0.183 * turn
        nod *= 0.17
        blink = pulse(t, 0.33, 0.068)
    elif name == 'taylor':
        nod *= 0.26
        yaw = tilt = 0
    elif name == 'yoha':
        tilt = -0.21 * turn
        blink = hold(t, 0.61, 0.70, 0.87, 1.01)
        nod *= 0.22

    if name not in ('potato', 'ryan'):
        dip = 0.038 * lean + 0.019 * nod - 0.006 * lift
    seated = seat_id is not None
    pitch = bow + 0.12 * lean - 0.065 * lift + 0.088 * nod
    center = P + Vector((sway, -0.017 * lean, jump - dip))
    if seated:
        # Convert Potato's jump into a spring through the shoulders. No root
        # translation, even at the peak of the celebration.
        center = rest['Pelvis'] @ P
        pitch = 0.153 + 0.75 * pitch - 0.109 * joy - 0.48 * jump
    chest = pivot(P, center, rotate(pitch, 0.32 * tilt, yaw))
    head = pivot(
        N,
        chest @ N,
        rotate(
            (0.06 if seated else 0.01) + bow + 0.137 * lean - 0.085 * lift + 0.221 * nod,
            tilt + 0.062 * nod,
            (0 if seated else 0.1434) - 0.028 * joy + 0.031 * lift,
        ),
    )
    eyes = Matrix.Diagonal((1, 1, (1 - 0.965 * blink) * (1 - 0.14 * smile), 1))
    grin = Matrix.Diagonal((1 + 0.365 * smile, 1, 1 + 0.59 * smile, 1))
    pose = {
        **rest,
        'Pelvis': Matrix.Translation(center - P),
        'Chest': chest,
        'Head': head,
        'Blink': head @ pivot(EYE, EYE, eyes),
        'Smile': head @ pivot(MOUTH, MOUTH + Vector((0, -0.002 * smile, 0.003 * smile)), grin),
        'Brow': head @ Matrix.Translation((0, 0, 0.012 * lift + 0.005 * joy - 0.004 * nod)),
    }
    for side, (suffix, A, B, D, S, E, W) in joints.items():
        if not seated:
            ankle = Vector((side * (0.123 + 0.28 * jump), 0, 0.109 + jump))
            hip = pose['Pelvis'] @ A
            knee = knee_position(hip, ankle, (B - A).length, (D - B).length)
            pose['Thigh' + suffix] = align(A, B, hip, knee)
            pose['Shin' + suffix] = align(B, D, knee, ankle)
            pose['Shoe' + suffix] = pivot(D, ankle, rotate(1.4 * jump, 0, side * jump))

        arm, lower, hand, shape, amount = gesture(name, t, side, seated)
        shoulder = chest @ S
        elbow = shoulder + arm.normalized() * 0.2536
        wrist = elbow + lower.normalized() * 0.23255
        if seated:
            elbow, wrist, hand = from_keyboard(seat_id, side, shoulder, elbow, wrist, hand, amount)
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        palm = pivot(W, wrist, hand)
        pose['Hand' + suffix] = palm
        for finger, key, base, spread in fingers(side):
            fan, curl = finger_angles(shape, finger, spread)
            pose[key] = palm @ pivot(base, base, rotate(fan * amount, side * curl * amount))
    return pose
