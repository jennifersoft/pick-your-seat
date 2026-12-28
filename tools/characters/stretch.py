"""Short seated breaks. Both actions keep the pelvis and shoes planted."""

from math import cos, pi, sin

from mathutils import Matrix, Vector
from motion import EYE, align, fingers, lerp, pivot, rotate, smooth

DURATIONS = {'Stretch': 4.4, 'ShoulderRoll': 3.6}


def hold(t, start, rise, fall, end):
    return smooth(start, rise, t) * (1 - smooth(fall, end, t))


def reach(side, t, shoulder, elbow, wrist, hand):
    # One elbow opens first. Sweep outside the cheeks before unrolling the fingers.
    lead = t - 0.11 * side
    up = hold(lead, 0.25, 1.56, 2.76, 4.13)
    extend = hold(lead, 0.98, 1.79, 2.51, 3.44)
    upper = Vector((side * (0.231 - 0.034 * extend), -0.082, 0.056 + 0.08 * extend))
    lower = Vector((side * (0.006 + 0.052 * extend), -0.063, 0.218))
    forearm = (wrist - elbow).slerp(lower, up) * lerp((wrist - elbow).length, 0.233, up)
    arm = (elbow - shoulder).slerp(upper, up)
    arm.x += side * 0.08 * sin(pi * up)
    elbow = shoulder + arm.normalized() * lerp((elbow - shoulder).length, 0.254, up)
    palm = rotate(-2.96, side * (0.08 + 0.24 * extend), side * 1.27)
    turn = hand.to_quaternion().slerp(palm.to_quaternion(), up)
    return elbow, elbow + forearm, turn.to_matrix().to_4x4(), extend


def stretch(gesture, t, seat_id, joints, P, N):
    from desk import desk

    pose = desk('Desk', 0, seat_id, joints, P, N)
    if t <= 0 or t >= DURATIONS[gesture]:
        return pose

    reaching = gesture == 'Stretch'
    if reaching:
        # Inhale, lean first to one side then the other, exhale into the keyboard pose.
        inhale = hold(t, 0.22, 1.54, 2.69, 4.19)
        sway = hold(t, 1.14, 1.71, 1.85, 2.40) - hold(t, 2.00, 2.55, 2.70, 3.28)
        nod = 0.11 * (hold(t, 0, 0.24, 0.29, 0.75) + hold(t, 3.29, 3.88, 3.93, 4.4))
        blink = hold(t, 1.06, 1.26, 2.41, 2.66)
    else:
        inhale = hold(t, 0, 0.94, 2.45, 3.6)
        sway = hold(t, 0.04, 0.73, 0.95, 1.67) - hold(t, 1.42, 2.14, 2.33, 3.31)
        nod = 0.115 * (hold(t, 0, 0.42, 0.56, 1.18) + hold(t, 1.45, 1.86, 2.0, 2.62))
        blink = hold(t, 0.32, 0.44, 0.54, 0.69) + hold(t, 1.75, 1.87, 1.98, 2.13)

    pitch = 0.153 - (0.122 if reaching else 0.078) * inhale + 0.24 * nod
    chest = pivot(P, pose['Pelvis'] @ P, rotate(pitch, 0.058 * sway, -0.05 * sway))
    head = pivot(N, chest @ N, rotate(0.06 - 0.16 * inhale + nod, 0.13 * sway, -0.093 * sway))
    pose['Chest'] = chest
    pose['Head'] = head
    pose['Blink'] = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.96 * blink, 1)))

    for side, (suffix, _, _, _, S, E, W) in joints.items():
        shoulder = chest @ S
        elbow = pose['Forearm' + suffix] @ E
        if reaching:
            shoulder.z += 0.022 * inhale
            hand = pose['Hand' + suffix]
            elbow, wrist, turn, extend = reach(side, t, shoulder, elbow, hand @ W, hand)
            palm = pivot(W, wrist, turn)
            pose['Hand' + suffix] = palm
            for name, key, base, spread in fingers(side):
                curl = 0.12 if name == 'Thumb' else 0.40
                pose[key] = palm @ pivot(base, base, rotate(spread * extend, -side * curl * extend))
        else:
            # Roll each shoulder forward, up, then back. Leave the hands on the desk.
            phase = 2 * pi * smooth(0.04, 2.04, t - (1.48 if side == 1 else 0))
            roll = Vector((0, -0.033 * sin(phase), 0.022 * (1 - cos(phase))))
            shoulder += roll
            elbow += 0.68 * roll
            elbow.y += 0.019 * inhale
            wrist = pose['Hand' + suffix] @ W
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
    return pose
