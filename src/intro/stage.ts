import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { disposeModel } from '@/office/model';
import { pixelRatioLimit } from '@/renderScale';
import { makeLamp } from './lamp';
import type { IntroLayout } from './layout';
import { makeBlocks, makeKeys } from './toys';
import { makeVase } from './vase';

export function createIntroStage(canvas: HTMLCanvasElement) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.5, 2600);
    camera.position.z = 1200;
    const key = new DirectionalLight(0xfff9f5, 2.18);
    key.position.set(-4, 6, 5);
    const edge = new DirectionalLight(0xe3ebff, 1.85);
    edge.position.set(4, 2, -3);
    const front = new DirectionalLight(0xfffbe6, 0.55);
    front.position.set(0.1, 0, 5);
    scene.add(key, edge, front, new HemisphereLight(0xfff9ef, 0xc1c6d8, 0.88));

    const lamp = makeLamp();
    const vase = makeVase();
    const blocks = makeBlocks();
    const keys = makeKeys();
    const parts = { lamp: lamp.root, vase: vase.root, blocks, keys };
    const caps = keys.children.map((cap) => ({
        cap,
        base: cap.position.y,
        roll: cap.rotation.z,
        tip: cap.rotation.x
    }));
    scene.add(...Object.values(parts));

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous: number | undefined;
    let seconds = 0;
    let blocksY = 0;
    let x = 0,
        y = 0,
        targetX = 0,
        targetY = 0,
        power = 1,
        targetPower = 1;

    function wave(period: number, phase = 0) {
        return reduced.matches ? 0 : Math.sin((seconds * 2 * Math.PI) / period + phase);
    }

    function pose() {
        lamp.tilt(
            x + 0.28 * wave(8.7, 0.45),
            y + 0.14 * wave(7.7, 1.2),
            power * (1 + 0.09 * wave(6.6, -0.18))
        );
        vase.root.rotation.y = x * 0.155;
        vase.sprigs.forEach((stem, i) => {
            stem.rotation.z = 0.026 * wave(7.4, 0.28 * i) + 0.008 * wave(4.9 + i * 0.36, 0.75 * i);
            stem.rotation.x = 0.012 * wave(6.3, 0.5 * i);
        });
        blocks.position.y = blocksY + 5.5 * blocks.scale.y * wave(5.8, -0.35);
        blocks.rotation.set(
            0.17 * y + 0.064 * wave(6.4, 0.2),
            0.36 * x + 0.12 * wave(8.3, 0.64),
            -0.04 * x + 0.042 * wave(6.9, -0.56)
        );
        keys.rotation.set(0.115 * y, 0.25 * x, 0.025 * y);
        caps.forEach(({ cap, base, roll, tip }, i) => {
            cap.position.y = base + 3.3 * wave(5.25 + i * 0.59, i * 1.7 + 1.8);
            cap.rotation.z = roll + 0.034 * wave(6.9 + i * 0.52, i * 1.3);
            cap.rotation.x = tip + 0.049 * wave(5.8 + i * 0.6, i * 1.5 + 0.35);
        });
    }

    function draw(now: number) {
        frame = 0;
        if (document.hidden) return;
        if (!reduced.matches) frame = requestAnimationFrame(draw);
        const elapsed = previous === undefined ? 0 : now - previous;
        // Limit ambient rendering to about 30 fps, but respond immediately to the pointer.
        const moving =
            Math.abs(targetX - x) + Math.abs(targetY - y) + Math.abs(targetPower - power);
        if (previous !== undefined && elapsed < 32 && moving < 0.003) return;
        previous = now;
        const dt = Math.min(elapsed, 100);
        seconds += dt / 1000;
        const ease = 1 - Math.exp(-dt / 86);
        x += (targetX - x) * ease;
        y += (targetY - y) * ease;
        power += (targetPower - power) * ease;
        pose();
        renderer.render(scene, camera);
    }

    function sync() {
        cancelAnimationFrame(frame);
        previous = undefined;
        if (document.hidden || reduced.matches) {
            targetX = targetY = x = y = 0;
            targetPower = power = 1;
        }
        draw(performance.now());
    }
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);

    return {
        resize(width: number, height: number, layout: IntroLayout) {
            // Bound the full-screen drawing buffer on large, high-density displays.
            const ratio = Math.min(pixelRatioLimit(), Math.sqrt(3_600_000 / (width * height)));
            renderer.setDrawingBufferSize(width, height, ratio);
            camera.left = -width / 2;
            camera.right = width / 2;
            camera.top = height / 2;
            camera.bottom = -height / 2;
            camera.updateProjectionMatrix();
            for (const name of Object.keys(parts) as (keyof IntroLayout)[]) {
                const place = layout[name];
                parts[name].position.set(place.x - width / 2, height / 2 - place.y, 0);
                parts[name].scale.setScalar(place.scale);
            }
            blocksY = blocks.position.y;
            sync();
        },
        point(px: number, py: number) {
            targetX = px;
            targetY = py;
        },
        highlight(on: boolean) {
            targetPower = on ? 1.39 : 1;
        },
        dispose() {
            cancelAnimationFrame(frame);
            reduced.removeEventListener('change', sync);
            document.removeEventListener('visibilitychange', sync);
            disposeModel(scene);
            renderer.dispose();
        }
    };
}
