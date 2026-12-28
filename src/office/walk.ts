import { MathUtils, Vector3 } from 'three';
import { dividerX, routeTo, type Seat } from './layout';

export interface WalkPose {
    position: Vector3;
    yaw: number;
    distance: number;
    /** Integer beats correspond to alternating planted feet. */
    beat: number;
    strength: number;
    settle: number;
    turn: number;
    headYaw: number;
    step: number;
    /** Signed length of the final sidestep in the character's local X axis. */
    lateral: number;
}

const { smoothstep, clamp, lerp } = MathUtils;
const walkingSpeed = 3.7; // metres per second on straight stretches

export function createWalk(seat: Seat) {
    const path = routeTo(seat);
    // The top-left desk starts just beyond the narrow gap at the door. Thread
    // through it diagonally instead of reversing for the 15 cm dogleg.
    if (seat.id === 0) {
        path[path.length - 4]![1] = seat.chair[1];
        path[path.length - 3] = [-dividerX + 0.15, seat.opening - 0.065];
    }

    const points = path.map(([x, z]) => new Vector3(x, 0, z));
    let total = 0;
    const segments = points.slice(1).map((end, i) => {
        const from = points[i]!;
        const direction = end.clone().sub(from);
        const length = direction.length();
        const start = total;
        total += length;
        // The unrotated character faces -Z.
        const yaw = Math.atan2(-direction.x, -direction.z);
        return { from, direction: direction.normalize(), length, start, end: total, yaw };
    });
    const last = segments.at(-1)!;
    const lateral = -seat.facing * last.direction.x * last.length;
    // Start tucking in the arms and shortening the stride earlier at that gap.
    const turnStart = last.start - (seat.id === 0 ? 1.25 : 1.05);
    const corners = segments.slice(1).map((next, i) => {
        const prev = segments[i]!;
        // Face the desk *before* the sideways step, even on the short end routes.
        const yaw = next === last ? (seat.facing < 0 ? 0 : Math.PI) : next.yaw;
        const delta = yaw - prev.yaw;
        return {
            at: next.start,
            bend: next.direction.clone().sub(prev.direction),
            radius: next === last ? 0 : Math.min(0.28, prev.length / 2, next.length / 2),
            angle: Math.atan2(Math.sin(delta), Math.cos(delta)),
            start: next === last ? turnStart : Math.max(0, next.start - 0.64),
            finish: Math.min(last.start, next.start + 0.64)
        };
    });

    // Give bends more of the walking time. Equal beats then land closer together
    // at the corners and the partition, while keeping the straight sections brisk.
    function effort(distance: number) {
        let cost = distance + 0.46 * smoothstep(distance, turnStart, last.start);
        for (const c of corners) {
            cost += 0.12 * Math.abs(c.angle) * smoothstep(distance, c.start, c.finish);
        }
        return cost;
    }
    const budget = effort(last.start);
    const strides = Math.round(budget / 0.94);
    const strideLength = budget / strides;
    const marks = [0];
    for (let i = 1; i < strides; i++) {
        const target = i * strideLength;
        let low = 0,
            high = last.start;
        for (let n = 0; n < 18; n++) {
            const mid = (low + high) / 2;
            if (effort(mid) < target) low = mid;
            else high = mid;
        }
        marks.push((low + high) / 2);
    }
    // Take a short closing step so neither foot is left back in the aisle.
    marks.push(last.start - 0.2, last.start);
    const steps = marks.length - 1;
    // Right foot on even beats. Finish on the supporting leg so the other
    // foot can lead into the chair, including on mirrored routes.
    const firstBeat = (steps + (lateral > 0 ? 1 : 0)) % 2;
    // Give every stride the same cruising speed, including on the longest route.
    // The short closing step takes a full beat to brake before the sidestep.
    const beatMs = (strideLength / walkingSpeed) * 1000;
    const approachMs = steps * beatMs;
    const sideMs = 550;
    const stopMs = approachMs + sideMs;
    const duration = stopMs + 485;

    // Hermite interpolation gives a continuous speed and brakes into the sidestep.
    function progress(beat: number) {
        const i = Math.min(Math.floor(beat), steps - 1);
        const u = beat - i;
        const a = marks[i]!,
            b = marks[i + 1]!;
        const v0 = i === 0 ? 0.35 * b : (b - marks[i - 1]!) / 2;
        const v1 = i === steps - 1 ? 0 : (marks[i + 2]! - a) / 2;
        return lerp(a, b, smoothstep(u, 0, 1)) + (v0 * (1 - u) - v1 * u) * u * (1 - u);
    }

    function sample(elapsedMs: number): WalkPose {
        const time = clamp(elapsedMs, 0, duration);
        const beat = steps * Math.min(time / approachMs, 1);
        const step = smoothstep(time, approachMs, stopMs);
        const distance = step === 1 ? total : progress(beat) + last.length * step;
        const segment = segments.find((s) => distance <= s.end)!;
        const position =
            distance === total
                ? points.at(-1)!.clone()
                : segment.from.clone().addScaledVector(segment.direction, distance - segment.start);
        let yaw = segments[0]!.yaw;
        let headYaw = 0;
        for (const corner of corners) {
            // Quadratic fillet tangent to both segments. Limit the radius so two
            // corners never overlap, even at the 28 cm jog by the rear shelves.
            const inset = corner.radius - Math.abs(distance - corner.at);
            if (inset > 0) position.addScaledVector(corner.bend, inset ** 2 / (4 * corner.radius));
            const body = smoothstep(distance, corner.start, corner.finish);
            const look = smoothstep(distance + 0.31, corner.start, corner.finish);
            yaw += corner.angle * body;
            headYaw += corner.angle * (look - body) * 0.61;
        }

        const strength =
            smoothstep(distance, 0, 0.64) * (1 - smoothstep(distance, turnStart, last.start));
        const settle = smoothstep(time, stopMs, duration);
        const turn = smoothstep(distance, turnStart - 0.12, last.start) * (1 - settle);
        // Move forward between desk and chair. In the tight corner at the door
        // wait until the sidestep, or the shoulder would meet the desk edge.
        const forward =
            seat.id === 0
                ? smoothstep(step, 0, 0.88)
                : smoothstep(distance, last.start - 1.04, last.start);
        position.z += seat.facing * 0.236 * forward * (1 - settle);
        return {
            position,
            yaw,
            distance,
            beat: beat + firstBeat,
            strength,
            settle,
            turn,
            headYaw,
            step,
            lateral
        };
    }

    return { duration, sample, approachMs, sideMs, steps };
}
