import {
    DirectionalLight,
    HemisphereLight,
    OrthographicCamera,
    PerspectiveCamera,
    PCFShadowMap,
    Scene,
    Vector3,
    WebGLRenderer,
    MathUtils,
    MeshBasicMaterial,
    RingGeometry,
    Mesh,
    InstancedMesh,
    CircleGeometry,
    Matrix4
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createKit, disposeModel } from './model';
import { createRoom } from './room';
import { sit } from './occupant';
import type { MemberName } from '@/components/types';
import { room, routeTo, seats, type Point, type Seat } from './layout';

const viewpoints = {
    entrance: { position: [room.entranceX + 0.19, 1.58, -6.06], target: [-1.01, 1.12, 2.2] },
    window: { position: [2.18, 1.58, -2.07], target: [4.14, 1.06, -2.18] },
    aisle: { position: [-1.975, 1.58, 3.901], target: [-2.008, 1.12, -5.97] },
    pantry: { position: [1.96, 1.53, 3.86], target: [1.975, 0.912, 6.079] },
    rear: { position: [2.07, 1.61, 5.34], target: [-2.7, 1.21, 5.63] },
    center: { position: [-2.05, 1.56, 2.93], target: [-0.07, 1.039, 1.79] }
} as const;

export type View = 'overview' | 'plan' | keyof typeof viewpoints;

export function createViewer(
    canvas: HTMLCanvasElement,
    pins: HTMLElement[],
    walker: HTMLElement,
    mode: 'tour' | 'game' = 'tour'
) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new Scene();
    const kit = createKit();
    const model = createRoom(scene, kit);
    const sun = new DirectionalLight(0xfff4de, 1.57);
    sun.position.set(-5, 11, -4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
        left: -9,
        right: 9,
        top: 9,
        bottom: -9,
        near: 0.3,
        far: 25
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.014;
    sun.shadow.bias = -0.00015;
    sun.shadow.radius = 3.25;
    const fill = new DirectionalLight(0xeff5ff, 0.74);
    fill.position.set(6, 4, 4);
    scene.add(sun, fill, new HemisphereLight(0xf9fbff, 0xfff3e6, 1.9));

    const marker = new Mesh(
        new RingGeometry(0.34, 0.414, 48),
        new MeshBasicMaterial({ color: 0xff9528 })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.visible = false;
    const trail = new InstancedMesh(
        new CircleGeometry(0.049, 10),
        new MeshBasicMaterial({ color: 0x186e63 }),
        180
    );
    trail.count = 0;
    trail.frustumCulled = false;
    scene.add(marker, trail);
    const map = new OrthographicCamera(-9, 9, 9, -9, 0.1, 90);
    const eye = new PerspectiveCamera(68, 1, 0.04, 48);
    const orbit = new OrbitControls(map, canvas);
    orbit.minPolarAngle = 0.0001;
    orbit.maxPolarAngle = 1.38;
    orbit.minZoom = 0.68;
    orbit.maxZoom = 4.2;
    orbit.zoomToCursor = true;
    orbit.rotateSpeed = 0.65;
    orbit.panSpeed = 0.75;

    let view: View = 'overview';
    let camera: OrthographicCamera | PerspectiveCamera = map;
    let width = 1,
        height = 1,
        frame = 0,
        dirty = true;
    let selected: Seat | undefined;
    let trip: { points: Vector3[]; distance: number; start: number; done: () => void } | undefined;
    let focus: { offset: Vector3; origin: Vector3; start: number } | undefined;

    const projected = new Vector3();
    function anchor(el: HTMLElement, pos: Vector3) {
        projected.copy(pos).project(camera);
        const x = ((projected.x + 1) * width) / 2;
        const y = ((1 - projected.y) * height) / 2;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
    }
    const labels = seats.map((s) => new Vector3(s.chair[0], 1.22, s.chair[1]));
    const traveler = new Vector3();
    function draw(now: number) {
        frame = 0;
        if (focus) {
            const t = MathUtils.smoothstep(now - focus.start, 0, 420);
            const delta = projected
                .copy(focus.origin)
                .addScaledVector(focus.offset, t)
                .sub(orbit.target);
            orbit.target.add(delta);
            map.position.add(delta);
            map.zoom = 1 + 0.32 * t;
            map.updateProjectionMatrix();
            map.updateMatrixWorld();
            dirty = true;
            if (t === 1) {
                focus = undefined;
                orbit.enabled = true;
            } else frame = requestAnimationFrame(draw);
        }
        if (dirty && camera === map) {
            const dir = map.getWorldDirection(projected);
            model.left.visible = dir.x < -0.06;
            model.right.visible = dir.x > 0.06;
            model.front.visible = dir.z < -0.06;
            model.rear.visible = dir.z > 0.06;
            pins.forEach((pin, i) => anchor(pin, labels[i]!));
        }
        if (dirty) {
            renderer.render(scene, camera);
            dirty = false;
        }
        if (trip) {
            const t = Math.min(1, (now - trip.start) / Math.min(6300, trip.distance * 285));
            let run = t * trip.distance;
            for (let i = 1; i < trip.points.length; i++) {
                const a = trip.points[i - 1]!,
                    b = trip.points[i]!;
                const length = a.distanceTo(b);
                if (run <= length || i === trip.points.length - 1) {
                    traveler.lerpVectors(a, b, MathUtils.clamp(run / length, 0, 1));
                    const direction = projected
                        .subVectors(b, a)
                        .transformDirection(camera.matrixWorldInverse);
                    walker.dataset.direction =
                        Math.abs(direction.x) > Math.abs(direction.y)
                            ? direction.x > 0
                                ? 'right'
                                : 'left'
                            : direction.y > 0
                              ? 'back'
                              : 'straight';
                    break;
                }
                run -= length;
            }
            anchor(walker, traveler);
            if (t >= 1) {
                const done = trip.done;
                stop();
                done();
            } else frame = requestAnimationFrame(draw);
        }
    }
    function invalidate() {
        dirty = true;
        if (!frame) frame = requestAnimationFrame(draw);
    }
    function resize() {
        const w = Math.max(1, canvas.clientWidth);
        const h = Math.max(1, canvas.clientHeight);
        const ratio = Math.min(window.devicePixelRatio, 2);
        if (w !== width || h !== height || renderer.getPixelRatio() !== ratio) {
            width = w;
            height = h;
            if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
            renderer.setSize(width, height, false);
        }
        const aspect = width / height;
        const plan = view === 'plan';
        // Fit the room between the header and controls, keeping the full canvas for zooming.
        const padding = mode === 'game' ? Math.min(110, height * 0.18) : 0;
        const usableHeight = height - padding;
        const units = Math.max((plan ? 11.65 : 17.9) / width, (plan ? 14.3 : 15.4) / usableHeight);
        map.top = (usableHeight / 2 + padding * 0.34) * units;
        map.bottom = map.top - height * units;
        map.right = (width * units) / 2;
        map.left = -map.right;
        map.updateProjectionMatrix();
        eye.aspect = aspect;
        eye.fov = aspect < 1 ? 87 : 68;
        eye.updateProjectionMatrix();
        invalidate();
    }

    function stop() {
        trip = undefined;
        focus = undefined;
        orbit.enabled = camera === map;
    }
    function switchView(next: View) {
        stop();
        view = next;
        const inside = next !== 'overview' && next !== 'plan';
        // Only a change in divider height or adding an occupant changes the shadow map.
        if (model.roof.visible !== inside) renderer.shadowMap.needsUpdate = true;
        model.roof.visible = inside;
        sun.intensity = inside ? 0.82 : 1.48;
        fill.intensity = inside ? 0.86 : 0.74;
        model.walls.scale.y = inside ? 1 : 0.55;
        orbit.enabled = !inside;
        orbit.enableRotate = next === 'overview';
        if (inside) {
            model.front.visible =
                model.rear.visible =
                model.left.visible =
                model.right.visible =
                    true;
            camera = eye;
            const preset = viewpoints[next];
            eye.position.fromArray(preset.position);
            eye.lookAt(new Vector3(...preset.target));
            eye.rotation.reorder('YXZ');
            eye.zoom = 1;
        } else {
            camera = map;
            orbit.target.set(0, next === 'plan' ? 0 : 0.66, 0);
            map.position.fromArray(next === 'plan' ? [0, 27, 0.003] : [10, 22, 18]);
            map.zoom = 1;
            orbit.update();
        }
        marker.visible = !!selected && !inside;
        resize();
    }
    function select(seat?: Seat) {
        stop();
        selected = seat;
        marker.visible = !!seat && camera === map;
        trail.count = 0;
        if (seat) {
            marker.position.set(seat.chair[0], 0.017, seat.chair[1]);
            const path = routeTo(seat);
            const matrix = new Matrix4().makeRotationX(-Math.PI / 2);
            for (let i = 1; i < path.length; i++) {
                const [x, z] = path[i - 1]!;
                const [toX, toZ] = path[i]!;
                const steps = Math.ceil(Math.hypot(toX - x, toZ - z) / 0.224);
                for (let k = 0; k < steps; k++) {
                    matrix.setPosition(
                        x + ((toX - x) * k) / steps,
                        0.015,
                        z + ((toZ - z) * k) / steps
                    );
                    trail.setMatrixAt(trail.count++, matrix);
                }
            }
            trail.instanceMatrix.needsUpdate = true;
        }
        invalidate();
    }
    function walk(seat: Seat, done: () => void) {
        delete walker.dataset.direction;
        switchView(view === 'plan' ? 'plan' : 'overview');
        select(mode === 'tour' ? seat : undefined);
        orbit.enabled = mode === 'tour';
        const points = routeTo(seat).map(([x, z]: Point) => new Vector3(x, 0, z));
        const distance = points.reduce(
            (sum, b, i) => (i ? sum + b.distanceTo(points[i - 1]!) : 0),
            0
        );
        trip = { points, distance, start: performance.now(), done };
        invalidate();
    }
    function seatMember(seat: Seat, name: MemberName) {
        stop();
        sit(scene, kit, seat, name);
        labels[seat.id]!.y = 1.67;
        const [x, z] = seat.chair;
        marker.position.set(x, 0.017, z);
        marker.visible = true;
        renderer.shadowMap.needsUpdate = true;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            orbit.enabled = false;
            focus = {
                offset: new Vector3(x, 0, z).multiplyScalar(0.52),
                origin: orbit.target.clone(),
                start: performance.now()
            };
        }
        invalidate();
    }

    // Keep the camera at a fixed eye height inside each aisle.
    let drag: { x: number; y: number; id: number } | undefined;
    function down(e: PointerEvent) {
        if (camera !== eye) return;
        canvas.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    }
    function move(e: PointerEvent) {
        if (!drag || drag.id !== e.pointerId || camera !== eye) return;
        eye.rotation.y += (e.clientX - drag.x) * 0.0035;
        eye.rotation.x = MathUtils.clamp(
            eye.rotation.x + (e.clientY - drag.y) * 0.0035,
            -1.36,
            1.36
        );
        drag.x = e.clientX;
        drag.y = e.clientY;
        invalidate();
    }
    function up() {
        drag = undefined;
    }
    function zoom(factor: number) {
        camera.zoom = MathUtils.clamp(
            camera.zoom * factor,
            camera === map ? 0.68 : 0.85,
            camera === map ? 4.2 : 2.2
        );
        camera.updateProjectionMatrix();
        invalidate();
    }
    function wheel(e: WheelEvent) {
        if (camera === eye) {
            e.preventDefault();
            zoom(Math.exp(-e.deltaY * 0.001));
        }
    }
    orbit.addEventListener('change', invalidate);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    switchView('overview');

    return {
        switchView,
        select,
        walk,
        seatMember,
        zoom,
        dispose() {
            observer.disconnect();
            if (frame) cancelAnimationFrame(frame);
            orbit.removeEventListener('change', invalidate);
            orbit.dispose();
            canvas.removeEventListener('pointerdown', down);
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('lostpointercapture', up);
            canvas.removeEventListener('wheel', wheel);
            disposeModel(scene);
            sun.shadow.dispose();
            renderer.dispose();
        }
    };
}
