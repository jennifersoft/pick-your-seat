"""Individual greetings for the character panel, with both feet planted."""

from math import cos, exp, pi, sin
from typing import NamedTuple

from mathutils import Matrix, Vector

from motion import EYE, KNUCKLES, align, pivot, rotate, smooth

GREET_SECONDS = 3.6


class Wave(NamedTuple):
    hz: float
    arc: float  # Signed angle. Some members start by waving outwards.
    elbow: float
    tilt: float
    nod: float


STYLES = {
    'aaron': Wave(0.88, 0.24, 0.03, 0.03, 0.14),
    'aiden': Wave(1.28, -0.31, 0.21, -0.05, 0.08),
    'albert': Wave(0.82, -0.22, -0.09, 0.06, 0.17),
    'alvin': Wave(1.09, 0.21, -0.02, -0.04, 0.12),
    'arnold': Wave(0.94, -0.23, 0.07, -0.02, 0.18),
    'chalse': Wave(1.36, 0.30, 0.19, 0.10, 0.10),
    'david': Wave(1.02, 0.26, 0.11, 0.04, 0.11),
    'kevin': Wave(0.91, 0.28, -0.07, -0.06, 0.13),
    'potato': Wave(1.46, -0.30, 0.22, 0.07, 0.09),
    'ryan': Wave(1.15, -0.24, -0.04, 0.02, 0.16),
    'sam': Wave(1.24, 0.32, 0.14, -0.03, 0.07),
    'taylor': Wave(1.18, -0.29, 0.09, 0.08, 0.12),
    'yoha': Wave(0.98, 0.23, 0.16, 0.10, 0.09),
}


def greet(name, t, joints, P, N):
    style = STYLES[name]
    # Start mid-wave so the still frame also reads as a greeting. Fade the
    # swing to zero around the nod, where each member's beat can restart.
    t %= GREET_SECONDS
    beat = t if t < GREET_SECONDS / 2 else t - GREET_SECONDS
    phase = 2 * pi * style.hz * beat
    energy = 1 - smooth(0.73, 1.46, abs(beat))
    swing = style.arc * energy * sin(phase)
    cycle = 2 * pi * t / GREET_SECONDS
    rest = 0.5 - 0.5 * cos(cycle)
    dip = t - (1.83 - style.elbow)
    nod = style.nod * exp(-((dip / 0.24) ** 2))
    blink = exp(-(((dip + 0.063) / 0.064) ** 2))
    chest = pivot(P, P, rotate(-0.025 + 0.35 * nod, -0.03 + 0.07 * swing, 0.055 - 0.03 * rest))
    tilt = style.tilt * (1 - 0.72 * rest) - 0.10 * swing
    head = pivot(N, chest @ N, rotate(0.012 + nod, tilt, 0.11 + 0.045 * sin(cycle)))
    eyes = head @ pivot(EYE, EYE, Matrix.Diagonal((1, 1, 1 - 0.94 * blink, 1)))
    pose = {'Pelvis': Matrix.Identity(4), 'Chest': chest, 'Head': head, 'Blink': eyes}
    for side, (suffix, _, _, _, S, E, W) in joints.items():
        for part in ('Thigh', 'Shin', 'Shoe'):
            pose[part + suffix] = Matrix.Identity(4)
        shoulder = chest @ S
        if side == -1:
            lift = style.elbow + 0.17 * swing - 0.43 * rest
            elbow = shoulder + Vector((-0.237 * cos(lift), -0.086, 0.237 * sin(lift)))
            # Keep the palm outside the hood and let the wrist trail the forearm.
            angle = (-0.30 if name == 'potato' else -0.16) + swing
            wrist = elbow + Vector((0.217 * sin(angle), -0.078, 0.217 * cos(angle)))
            follow = 0.53 * style.arc * energy * sin(phase - 0.46)
            # Turn the right palm toward the viewer (-Y), with the thumb toward the face (+X).
            hand = rotate(0.08 + 0.08 * rest, angle + follow) @ rotate(pi, 0, -pi / 2)
        else:
            elbow, wrist = chest @ E, chest @ W
            hand = chest.to_3x3().to_4x4()
        pose['Arm' + suffix] = align(S, E, shoulder, elbow)
        pose['Forearm' + suffix] = align(E, W, elbow, wrist)
        pose['Hand' + suffix] = pivot(W, wrist, hand)
    for finger, (base, spread) in KNUCKLES.items():
        unroll = (0.15 if finger == 'Thumb' else 0.43) * (1 - 0.33 * rest)
        curl = rotate(spread * (1 - 0.24 * rest), unroll)
        pose[finger] = pose['Hand.R'] @ pivot(base, base, curl)
    return pose
