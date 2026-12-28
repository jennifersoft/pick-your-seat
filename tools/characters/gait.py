"""One two-step accent per member, blended over the route while walking."""

from math import pi, sin
from typing import NamedTuple

from mathutils import Matrix
from motion import KNUCKLES, pivot, rotate


class Gait(NamedTuple):
    swing: float  # extra shoulder sweep (radians)
    bend: float  # extra elbow flex
    kick: float  # heel lift during swing
    sway: float  # lateral torso tilt


GAITS = {
    'aaron': Gait(-0.10, 0.06, -0.04, -0.032),
    'aiden': Gait(0.13, -0.11, 0.08, 0.030),
    'albert': Gait(-0.14, -0.05, -0.06, 0.045),
    'alvin': Gait(-0.06, -0.14, 0.04, -0.025),
    'arnold': Gait(0.08, 0.07, -0.01, -0.043),
    'chalse': Gait(0.15, -0.08, 0.12, 0.048),
    'david': Gait(0.03, -0.02, 0.03, 0.010),
    'kevin': Gait(-0.08, 0.08, -0.03, 0.056),
    'potato': Gait(0.17, -0.16, 0.16, 0.064),
    'ryan': Gait(-0.12, 0.04, 0.04, -0.012),
    'sam': Gait(0.11, -0.15, 0.10, -0.015),
    'taylor': Gait(0.06, -0.19, 0.14, 0.018),
    'yoha': Gait(-0.04, -0.06, 0.06, 0.039),
}


def gait(name, t, joints, P, N):
    # Frame zero is the rest pose, used as Three.js's additive reference.
    style = GAITS[name]
    swing = sin(2 * pi * t)
    chest = pivot(P, P, rotate(0, style.sway * swing))
    head = chest @ pivot(N, N, rotate(0, -0.6 * style.sway * swing))
    pose = {'Pelvis': Matrix.Identity(4), 'Chest': chest, 'Head': head, 'Blink': head}
    for side, (suffix, _, knee, _, shoulder, elbow, _) in joints.items():
        # Only bend the knee while the shoe is airborne. Never shift a planted foot.
        phase = (2 * t + (0 if side < 0 else 1)) % 2
        kick = sin(pi * (phase - 0.5) * 2) ** 2 if 0.5 < phase < 1 else 0
        shin = pivot(knee, knee, rotate(style.kick * kick))
        pose['Thigh' + suffix] = Matrix.Identity(4)
        pose['Shin' + suffix] = pose['Shoe' + suffix] = shin
        arm = chest @ pivot(shoulder, shoulder, rotate(side * style.swing * swing))
        forearm = arm @ pivot(elbow, elbow, rotate(style.bend * swing**2))
        pose['Arm' + suffix] = arm
        pose['Forearm' + suffix] = pose['Hand' + suffix] = forearm
    for finger in KNUCKLES:
        pose[finger] = pose['Hand.R']
    return pose
