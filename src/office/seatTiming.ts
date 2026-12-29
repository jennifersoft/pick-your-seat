import { MathUtils } from 'three';

// The desktop, its equipment and the seated member's hands follow the same motor.
export function deskLift(t: number) {
    return 0.28 * MathUtils.smoothstep(t, 0.2, 0.47) * (1 - MathUtils.smoothstep(t, 0.62, 0.865));
}

export const seatEffectMs = 2400;
