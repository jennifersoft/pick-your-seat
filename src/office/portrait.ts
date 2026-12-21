import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { MemberName } from '@/components/types';
import { createShapeKit, disposeModel } from './model';
import { createOccupant } from './occupant';

// One small, transparent viewport for the whole draw. The office camera can move
// independently, and batching a seated member never freezes this copy of the rig.
export function createPortrait(canvas: HTMLCanvasElement) {
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene = new Scene();
    const camera = new OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 12);
    camera.position.set(0, 1.82, -6);
    camera.lookAt(0, 0.97, 0);
    const key = new DirectionalLight(0xfff1dc, 2.1);
    key.position.set(3, 5, -4);
    const rim = new DirectionalLight(0xffe5bf, 3.8);
    rim.position.set(-3, 4, 3);
    scene.add(key, rim, new HemisphereLight(0xfffaff, 0xd4d9ed, 1.5));

    let member: MemberName | null = null;
    let actor: ReturnType<typeof createOccupant> | undefined;
    let waving = false;
    let start = 0;
    let frame = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    function draw(now: number) {
        if (!actor) return;
        const animate = waving && !reduced.matches;
        actor.greet(waving, animate ? (now - start) / 1000 : 0);
        renderer.render(scene, camera);
        if (animate) frame = requestAnimationFrame(draw);
    }

    function refresh() {
        cancelAnimationFrame(frame);
        const size = canvas.clientWidth;
        if (!actor || !size || document.hidden || renderer.getContext().isContextLost()) return;
        const ratio = Math.min(devicePixelRatio, 2);
        if (canvas.width !== canvas.height || canvas.width !== Math.floor(size * ratio)) {
            renderer.setDrawingBufferSize(size, size, ratio);
        }
        draw(performance.now());
    }

    const observer = new ResizeObserver(refresh);
    observer.observe(canvas);
    reduced.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);

    function clearActor() {
        if (!actor) return;
        actor.root.removeFromParent();
        disposeModel(actor.root);
        actor = undefined;
    }

    return {
        show(name: MemberName | null, animate: boolean) {
            if (name !== member) {
                clearActor();
                if (name) actor = createOccupant(scene, createShapeKit(2), name);
                start = performance.now();
                member = name;
            }
            waving = animate;
            refresh();
        },
        dispose() {
            cancelAnimationFrame(frame);
            observer.disconnect();
            reduced.removeEventListener('change', refresh);
            document.removeEventListener('visibilitychange', refresh);
            clearActor();
            renderer.dispose();
        }
    };
}
