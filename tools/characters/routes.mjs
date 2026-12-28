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
const { seats } = await import('../../src/office/layout.ts');
const fps = 30;
const settleSeconds = 0.32;
const routes = seats.map((seat) => {
    const route = createWalk(seat);
    const duration = route.duration / 1000;
    const lastFrame = Math.ceil((duration + settleSeconds) * fps);
    const frames = Array.from({ length: lastFrame + 1 }, (_, frame) => {
        const t = frame / fps;
        const { distance, strength, turn, step, settle, lateral, headYaw } = route.sample(t * 1000);
        return { t, distance, strength, turn, step, settle, lateral, headYaw };
    });
    return { id: seat.id, duration, frames };
});
writeFileSync(output, JSON.stringify({ fps, routes }));
