"""A seated wave toward the isometric camera, with a photo pose at 1.3 s."""

from math import cos, pi, sin, sqrt

from mathutils import Matrix, Vector
from confirm import finger_angles, from_keyboard, hold, pulse
from motion import EYE, MOUTH, align, fingers, keyboard_pose, pivot, rotate

FINALE_SECONDS = 2.6


def finale(t, facing, seat_id, joints, P, N, rest):
    if t <= 0 or t >= FINALE_SECONDS:
        return rest.copy()

    # Lead with the eyes, turn through the shoulders, then raise the hand.
    look = hold(t, 0, 0.53, 2.09, 2.60)
    turn = hold(t, 0.05, 0.63, 2.02, 2.55)
    raised = hold(t, 0.14, 0.67, 1.93, 2.46)
    smile = hold(t, 0.19, 0.57, 1.98, 2.43)
    nod = pulse(t, 0.75, 0.13) + 0.54 * pulse(t, 2.03, 0.12)
    blink = max(pulse(t, 0.26, 0.061), pulse(t, 2.24, 0.072))
    phase = 4 * pi * (t - 1.30)
    sway = 0.018 * raised * cos(phase - 0.6)

    # Keep hips, feet and the free hand planted. Members facing away look
    # back over the right shoulder instead of twisting through a full 135°.
    yaw = 0.33 if facing == 1 else -0.70
    chest = pivot(
        P, rest['Pelvis'] @ P,
        rotate(0.153 - 0.11 * turn + 0.043 * nod, facing * sway, yaw * turn),
    )
    head = pivot(
        N, chest @ N,
        rotate(
            0.06 - 0.595 * look + 0.133 * nod,
            -0.088 * look + sway,
            (pi / 4 if facing == 1 else -1.94) * look,
        ),
    )
    eyes = Matrix.Diagonal((1, 1, (1 - 0.965 * blink) * (1 - 0.14 * smile), 1))
    grin = Matrix.Diagonal((1 + 0.365 * smile, 1, 1 + 0.59 * smile, 1))
    pose = {
        **rest,
        'Chest': chest,
        'Head': head,
        'Blink': head @ pivot(EYE, EYE, eyes),
        'Smile': head @ pivot(MOUTH, MOUTH + Vector((0, -0.002 * smile, 0.003 * smile)), grin),
        'Brow': head @ Matrix.Translation((0, 0, 0.012 * smile - 0.004 * nod)),
    }
    for side, (suffix, _, _, _, S, E, W) in joints.items():
        shoulder = chest @ S
        if side != facing:
            elbow = rest['Forearm' + suffix] @ E
            pose['Arm' + suffix] = align(S, E, shoulder, elbow)
            continue

        # The forearm sweeps across the camera plane. Let the wrist trail
        # each change of direction, with the palm and open fingers in view.
        upper = (0.198, 0.042, 0.156) if facing == 1 else (-0.176, -0.164, 0.086)
        elbow = shoulder + Vector(upper).normalized() * (S - E).length
        tilt = 0.32 + 0.30 * cos(phase) if facing == 1 else 0.33 + 0.27 * cos(phase)
        offset = side * sin(tilt) / sqrt(2)
        wrist = elbow + Vector((offset, offset, cos(tilt))) * (W - E).length
        azimuth = pi / 4 if facing == 1 else -3 * pi / 4
        follow = (0.23 if facing == 1 else 0.135) * cos(phase - 0.46)
        hand = rotate(-0.22, tilt + follow, azimuth) @ rotate(pi, 0, side * pi / 2)
        elbow, wrist, hand = from_keyboard(seat_id, side, shoulder, elbow, wrist, hand, raised)
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        # Start from the keyboard to avoid a 180° flip from the bind axis.
        # Roll with the upper arm so the sleeve stays full at the elbow.
        initial, keys = keyboard_pose(seat_id, side)
        forearm = 'Forearm' + suffix
        roll = Matrix.Rotation((3.0 if facing == 1 else -2.8) * raised, 4, wrist - elbow)
        pose[forearm] = pivot(elbow, elbow, roll) @ align(initial, keys, elbow, wrist) @ rest[forearm]
        palm = pivot(W, wrist, hand)
        pose['Hand' + suffix] = palm
        for finger, key, base, spread in fingers(side):
            fan, curl = finger_angles('open', finger, spread)
            pose[key] = palm @ pivot(base, base, rotate(fan * raised, side * curl * raised))
    return pose
