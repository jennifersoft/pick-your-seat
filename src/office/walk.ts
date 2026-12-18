import { MathUtils, Vector3 } from 'three';
import { dividerX, routeTo, type Seat } from './layout';

export interface WalkPose {
    position: Vector3;
    yaw: number;
    distance: number;
    strength: number;
    settle: number;
    turn: number;
    headYaw: number;
    step: number;
    /** Signed length of the final sidestep in the character's local X axis. */
    lateral: number;
}

const { smoothstep, clamp } = MathUtils;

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
    const turnStart = last.start - (seat.id === 0 ? 1.12 : 0.8);
    const corners = segments.slice(1).map((next, i) => {
        const prev = segments[i]!;
        // Face the desk *before* the sideways step, even on the short end routes.
        const yaw = next === last ? (seat.facing < 0 ? 0 : Math.PI) : next.yaw;
        const delta = yaw - prev.yaw;
        return {
            at: next.start,
            bend: next.direction.clone().sub(prev.direction),
            radius: Math.min(0.28, prev.length / 2, next.length / 2),
            angle: Math.atan2(Math.sin(delta), Math.cos(delta)),
            start: next === last ? turnStart : next.start - 0.46,
            finish: Math.min(last.start, next.start + 0.46)
        };
    });

    const travelMs = Math.min(6300, total * 285);
    const duration = travelMs + 550;
    const stopMs = travelMs + 180;
    const speed = total / travelMs;

    function sample(elapsedMs: number): WalkPose {
        const time = clamp(elapsedMs, 0, duration);
        // Brake linearly over the last 360 ms, with no change in velocity at the join.
        const remaining = Math.max(0, stopMs - time);
        const distance = remaining < 360 ? total - (speed * remaining ** 2) / 720 : speed * time;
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
            const look = smoothstep(distance + 0.22, corner.start, corner.finish);
            yaw += corner.angle * body;
            headYaw += corner.angle * (look - body) * 0.54;
        }

        const strength =
            smoothstep(distance, 0, 0.64) * (1 - smoothstep(distance, turnStart, last.start));
        const settle = smoothstep(time, stopMs, duration);
        // Begin shifting the feet just ahead of the torso to clear the partition.
        const turn = smoothstep(distance, turnStart - 0.12, last.start) * (1 - settle);
        const step = clamp(1 - (total - distance) / last.length, 0, 1);
        // Step in front of the chair, then lower onto its centre.
        position.z += seat.facing * 0.236 * smoothstep(step, 0, 0.84) * (1 - settle);
        return { position, yaw, distance, strength, settle, turn, headYaw, step, lateral };
    }

    return { duration, sample };
}
