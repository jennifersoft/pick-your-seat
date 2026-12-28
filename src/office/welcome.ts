import type { Vector3 } from 'three';
import { NAMES, type MemberName } from '@/components/types';
import { seats } from './layout';
import type { createWalk } from './walk';

export interface Reaction {
    wave: boolean;
    progress: number;
    target: Vector3;
}

interface Cue {
    seatId: number;
    start: number;
    duration: number;
    wave: boolean;
}

// Pick once per entrance, using the walk clock. Restoring WebGL or skipping
// frames should never reroll a greeting or consume randomness from seat draws.
export function planWelcome(
    route: ReturnType<typeof createWalk>,
    occupied: readonly (MemberName | null)[],
    entrant: MemberName
) {
    const plan: Cue[] = [];
    const seated = seats.filter(({ id }) => occupied[id]);
    let seed = (NAMES.indexOf(entrant) + 1) * 19013 + seated.length * 7349;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (!seated.length || random() > 0.55) return plan;

    // Only react to a close pass across the front or side of a desk.
    const nearby = new Map<number, { first: number; last: number }>();
    for (let ms = 0; ms < route.approachMs; ms += 80) {
        const { x, z } = route.sample(ms).position;
        for (const { id, chair, facing } of seated) {
            const forward = (z - chair[1]) * facing;
            if (forward < -0.12 || Math.hypot(x - chair[0], forward) > 4.1) continue;
            const pass = nearby.get(id);
            if (!pass) nearby.set(id, { first: ms, last: ms });
            else if (ms - pass.last === 80) pass.last = ms;
        }
    }

    const candidates = Array.from(nearby).filter(([, { first, last }]) => last - first >= 320);
    const limit = random() < 0.3 ? 2 : 1;
    while (candidates.length && plan.length < limit) {
        const [seatId, { first, last }] = candidates.splice(
            Math.floor(random() * candidates.length),
            1
        )[0]!;
        const start = first + 100 + random() * 170;
        if (plan.some((cue) => Math.abs(cue.start - start) < 320)) continue;
        // Leave time to lower the hand after the walker has gone past.
        const remaining = route.duration - 120 - start;
        const pass = last - start;
        const wave =
            pass >= 670 && remaining >= 1450 && !plan.some((cue) => cue.wave) && random() < 0.46;
        const duration = Math.min(remaining, wave ? 1750 : 1150, pass + (wave ? 780 : 460));
        if (duration >= 650) plan.push({ seatId, start, duration, wave });
    }
    return plan;
}

export function reactionAt(
    plan: Cue[],
    seatId: number,
    elapsed: number,
    target: Vector3
): Reaction | undefined {
    const cue = plan.find((cue) => cue.seatId === seatId);
    if (!cue) return;
    const progress = (elapsed - cue.start) / cue.duration;
    if (progress > 0 && progress < 1) return { wave: cue.wave, progress, target };
}
