"""Blender work clips in chair space. All return to the common seated pose."""

from math import exp, pi, sin, sqrt

from mathutils import Matrix, Vector
from motion import EYE, align, fingers, palm_rotation, pivot, rotate, smooth

DURATIONS = {'SplitTyping': 4.2, 'Trackpad': 3.8, 'Trackball': 3.9}


def pulse(t, peak, width):
    return exp(-(((t - peak) / width) ** 2))


def split_keys(t, side, target):
    # Stagger the two hands. Pause between phrases without closing the gap.
    phrase = 1 - smooth(1.81, 2.02, t) + smooth(2.21, 2.39, t)
    phase = 19 * t + 1.65 * side + 0.6 * sin(5 * t)
    tap = phrase * (0.5 + 0.5 * sin(phase))
    target.x += 0.012 * sin(5.5 * t + side)
    target.y += 0.137 + 0.012 * sin(3 * t - side)
    target.z += 0.095 - 0.006 * tap
    hand = rotate(0, 0, -side * 0.055) @ palm_rotation(side, -1.49)
    curls = {}
    for i, name in enumerate(('Index', 'Middle', 'Ring', 'Little')):
        tick = max(0, sin(phase - 0.86 * i)) ** 2
        curls[name] = phrase * (0.19 if i < 2 else 0.11) * tick
    return hand, curls


def swipe(t, target):
    # Two-finger scroll, lift, a short diagonal drag and a single tap.
    scroll = smooth(0.81, 1.34, t)
    reset = smooth(1.41, 1.76, t)
    drag = smooth(1.91, 2.55, t)
    click = pulse(t, 2.80, 0.083)
    target.x += -0.009 + 0.024 * reset - 0.045 * drag
    target.y += 0.158 - 0.049 * scroll + 0.038 * reset - 0.023 * drag
    target.z += 0.065 + 0.019 * pulse(t, 1.57, 0.118) - 0.003 * reset
    curls = {
        'Index': 0.19 + 0.065 * click,
        'Middle': 0.12 * (1 - reset),
        'Ring': -0.15,
        'Little': -0.23,
    }
    return palm_rotation(-1, -1.49), curls


def contact_points(model):
    # Each finger is rigidly bound to its own bone. Sample the actual sculpt once.
    groups = {model.vertex_groups[key].index: key for key in ('Index', 'Middle', 'Ring', 'Little')}
    return [
        (groups[g.group], v.co.copy())
        for v in model.data.vertices
        for g in v.groups
        if g.group in groups
    ]


def roll(t, target, ball, points, wrist):
    # The housing stays still. Roll over the crown of the ball with two fingers.
    sweep = sin(2 * pi * (t - 0.9) / 1.22)
    flick = sin(2 * pi * (t - 0.9) / 0.83)
    # Centre the shared clip between the bare desk and Sam's 5 mm mat.
    center = target + Vector((0, 0, ball['height'] + 0.0025))
    target.x += -0.017 + 0.014 * sweep
    target.y += 0.14 + 0.009 * flick
    hand = rotate(0, -0.065 * sweep, 0.065 * sweep) @ palm_rotation(-1, -1.49)
    curls = {
        'Index': 0.22 + 0.13 * flick,
        'Middle': 0.055 - 0.08 * flick,
        'Ring': 0.13,
        'Little': 0.31,
    }
    # Solve the palm height against the curved surface before interpolating the reach.
    palm = pivot(wrist, target, hand)
    transforms = {
        key: palm @ pivot(base, base, rotate(0, -curls[key]))
        for _, key, base, _ in fingers(-1)
        if key in curls
    }
    contact = []
    for key, point in points:
        x, y, z = transforms[key] @ point - center
        distance = ball['radius'] ** 2 - x * x - y * y
        if distance >= 0:
            contact.append(sqrt(distance) - z)
    target.z += max(contact)
    return hand, curls


def operate(gesture, t, joints, P, N, rest, targets, points):
    duration = DURATIONS[gesture]
    if t <= 0 or t >= duration:
        return rest.copy()
    split = gesture == 'SplitTyping'
    pad = gesture == 'Trackpad'
    device = targets['split' if split else 'pad' if pad else 'ball']
    reach = smooth(0, 0.74, t) * (1 - smooth(duration - 0.74, duration, t))
    look = pulse(t, 0.44, 0.24) + pulse(t, duration - 0.52, 0.27)
    nod = reach * (0.24 * look + 0.045 * sin(3 * t))
    # Move weight toward the active hand before the wrist leaves the keyboard.
    twist = 0 if split else -0.09 * reach
    chest = pivot(P, rest['Pelvis'] @ P, rotate(0.153 + 0.105 * reach, twist, -0.45 * twist))
    head = pivot(N, chest @ N, rotate(0.06 + nod, 0.25 * twist, twist * (1 + 1.4 * look)))
    blink = pulse(t, 1.98 if split else 1.55, 0.065)
    pose = {
        **rest,
        'Chest': chest,
        'Head': head,
        'Blink': head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.95 * blink, 1))),
    }
    for side, (suffix, _, _, _, S, E, W) in joints.items():
        shoulder = chest @ S
        elbow = rest['Forearm' + suffix] @ E
        wrist = rest['Hand' + suffix] @ W
        if split or side == -1:
            # Desk X points right, Blender X left. Target the finger pads, not the wrist.
            target = Vector((-device['x'], device['z'] - targets['seatOffset'], wrist.z - 0.096))
            if split:
                target.x += side * device['halfSpacing']
                rotation, curls = split_keys(t, side, target)
            elif pad:
                rotation, curls = swipe(t, target)
            else:
                rotation, curls = roll(t, target, device, points, W)
            shift = (target - wrist) * reach
            arc = sin(pi * reach)
            wrist += shift
            wrist.z += (0.026 if split else 0.066) * arc
            elbow.x += 0.68 * shift.x + 0.033 * side * arc
            elbow.y += 0.60 * shift.y
            elbow.z += 0.43 * shift.z + 0.035 * arc
            q = rest['Hand' + suffix].to_quaternion().slerp(rotation.to_quaternion(), reach)
            palm = pivot(W, wrist, q.to_matrix().to_4x4())
            pose['Hand' + suffix] = palm
            for name, key, base, _ in fingers(side):
                curl = side * curls.get(name, 0) * reach
                pose[key] = palm @ pivot(base, base, rotate(0, curl))
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
    return pose
