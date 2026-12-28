// Sample the same turns, acceleration and final side-step as the live game.
// Blender keys the body in place. Three.js supplies world position and heading.
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const output = process.argv[2];
if (!output) throw new Error('Usage: node tools/characters/routes.mjs <output.json>');

const walk = new URL('../../src/office/walk.ts', import.meta.url);
registerHooks({
    resolve(specifier, context, next) {
        if (context.parentURL === walk.href && specifier === './layout') {
            return next('./layout.ts', context);
        }
        return next(specifier, context);
    }
});

const { createWalk } = await import(walk);
const { seats, desk, inputTargets } = await import('../../src/office/layout.ts');
const fps = 30;
const settleSeconds = 0.32;
const { sin, cos, PI } = Math;

function smooth(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
}

// Anchor each planted shoe in office space, even when the torso turns.
// Blender faces -Y and its positive X is the wearer's left.
function footprints(route, seat) {
    const { sample, steps, approachMs, sideMs } = route;
    const lead = -Math.sign(sample(0).lateral);
    const offset = sample(0).beat;
    const beatMs = approachMs / steps;
    function plant(i, side) {
        const { position, yaw } = sample(Math.max(0, Math.min(i, steps)) * beatMs);
        return {
            x: position.x - side * 0.123 * cos(yaw),
            z: position.z + side * 0.123 * sin(yaw),
            yaw
        };
    }
    function shoe(side, p, ms) {
        const phase = p.beat + (side === 1 ? 1 : 0);
        const f = phase % 2;
        const start = Math.round(p.beat - offset - f);
        const a = plant(start, side);
        let b = plant(start + 2, side);
        const air =
            start < 0
                ? Math.min(1, (p.beat - offset) / 0.63)
                : Math.max(0, Math.min(1, (f - 0.43) / 1.14));
        let mix = smooth(air);
        let lift = 0.118 * sin(PI * air) ** 2;
        const toe = smooth((f - 0.3) / 0.51) * (1 - smooth((f - 0.81) / 0.53));
        const heel = smooth((f - 1.08) / 0.37) * (1 - smooth((f - 1.45) / 0.31));
        let roll = (0.4 * toe - 0.235 * heel) * p.strength;

        // First step across the opening, then bring the trailing foot in.
        // Both shoes stay put while the hips lower backwards into the chair.
        if (start >= steps - 1) {
            const elapsed = ms - approachMs;
            const swing =
                side === lead
                    ? (elapsed + 0.57 * beatMs) / (0.48 * sideMs + 0.57 * beatMs)
                    : (elapsed - 0.52 * sideMs) / (0.48 * sideMs);
            mix = smooth(swing);
            lift = 0.078 * sin(PI * mix);
            roll = 0;
            b = {
                x: seat.chair[0] + side * seat.facing * 0.123,
                z: seat.chair[1] + seat.facing * 0.355,
                yaw: plant(steps, side).yaw
            };
        }
        const dx = a.x + (b.x - a.x) * mix - p.position.x;
        const dz = a.z + (b.z - a.z) * mix - p.position.z;
        return {
            x: -dx * cos(p.yaw) + dz * sin(p.yaw),
            y: dx * sin(p.yaw) + dz * cos(p.yaw),
            z: 0.109 + lift + (roll > 0 ? 0.2 : -0.1) * sin(roll),
            roll,
            yaw: a.yaw + (b.yaw - a.yaw) * mix - p.yaw
        };
    }
    return (pose, ms) => ({
        beat: pose.beat,
        feet: [-1, 1].map((side) => shoe(side, pose, ms))
    });
}

const routes = seats.map((seat) => {
    const route = createWalk(seat);
    const stride = footprints(route, seat);
    const duration = route.duration / 1000;
    const lastFrame = Math.ceil((duration + settleSeconds) * fps);
    const frames = Array.from({ length: lastFrame + 1 }, (_, frame) => {
        const t = frame / fps;
        const pose = route.sample(t * 1000);
        const { strength, turn, step, settle, lateral, headYaw } = pose;
        return { t, strength, turn, step, settle, lateral, headYaw, ...stride(pose, t * 1000) };
    });
    return { id: seat.id, duration, frames };
});
writeFileSync(
    output,
    JSON.stringify({ fps, routes, targets: { ...inputTargets, seatOffset: desk.seatOffset } })
);
