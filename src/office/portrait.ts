import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { MemberName } from '@/components/types';
import { pixelRatioLimit } from '@/renderScale';
import type { Cast, Occupant } from './occupant';
export { loadCharacters } from './occupant';

export interface PortraitMotion {
    kind: 'idle' | 'wave' | 'confirm';
    start: number;
}

export function createPortrait(canvas: HTMLCanvasElement, createOccupant: Cast) {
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
    let actor: Occupant | undefined;
    let motion: PortraitMotion = { kind: 'idle', start: 0 };
    let frame = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    function draw(now: number) {
        if (!actor) return;
        const elapsed = Math.max(0, now - motion.start) / 1000;
        let animate = false;
        if (motion.kind === 'confirm' && !reduced.matches) {
            animate = actor.confirm(elapsed);
        } else {
            const waving = motion.kind === 'wave';
            animate = waving && !reduced.matches;
            actor.greet(waving, animate ? elapsed : 0);
        }
        renderer.render(scene, camera);
        if (animate) frame = requestAnimationFrame(draw);
    }

    function refresh() {
        cancelAnimationFrame(frame);
        const size = canvas.clientWidth;
        if (!actor || !size || document.hidden || renderer.getContext().isContextLost()) return;
        const ratio = pixelRatioLimit();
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
        actor.mesh.skeleton.dispose();
        actor = undefined;
    }

    return {
        show(name: MemberName | null, next: PortraitMotion) {
            if (name !== member) {
                clearActor();
                if (name) {
                    actor = createOccupant(scene, name);
                    // Leave room for the sprout at the top of Potato's jump.
                    if (name === 'potato') actor.root.scale.setScalar(0.95);
                }
                member = name;
            }
            motion = next;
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
