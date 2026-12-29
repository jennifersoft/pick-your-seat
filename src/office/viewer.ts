import {
    DirectionalLight,
    Frustum,
    HemisphereLight,
    OrthographicCamera,
    PerspectiveCamera,
    PCFShadowMap,
    Scene,
    Vector3,
    WebGLRenderer,
    MathUtils,
    MeshBasicMaterial,
    type Group,
    RingGeometry,
    Mesh,
    InstancedMesh,
    CircleGeometry,
    Matrix4
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createOfficeScale } from '@/renderScale';
import { createKit, disposeModel, group } from './model';
import { createRoom } from './room';
import { createDeskSetup, createFloorSetup } from './deskItems';
import { createDeskBatches } from './deskBatches';
import { deskPlacement } from './furniture';
import { createChairs, loadChairs } from './chairs';
import { loadCharacters, type Occupant } from './occupant';
import { loadLighting } from './lighting';
import { createWalk } from './walk';
import { planNeighbors, planWelcome, reactionAt } from './welcome';
import { renderGroupPhoto } from './groupPhoto';
import type { MemberName } from '@/components/types';
import { room, routeTo, seats, type Seat } from './layout';

export async function loadOffice() {
    const [createOccupant, lighting, chair] = await Promise.all([
        loadCharacters(),
        loadLighting(),
        loadChairs()
    ]);
    return { createOccupant, lighting, chair };
}

const revealMs = 440;

interface DeskSetup {
    root: Group;
    top: Group;
    floor?: Group;
}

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
    { createOccupant, lighting, chair }: Awaited<ReturnType<typeof loadOffice>>,
    game?: { seats: readonly (MemberName | null)[]; pendingSeat?: number; onFinale: () => void }
) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new Scene();
    const kit = createKit(lighting);
    const model = createRoom(scene, kit);
    const chairs = createChairs(scene, chair);
    const deskBatches = game ? createDeskBatches(scene) : undefined;
    const sun = new DirectionalLight(0xffeed9);
    sun.position.set(-7, 9, -3.3);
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
    sun.shadow.radius = 4.4;
    sun.shadow.intensity = 0.68;
    const fill = new DirectionalLight(0xe5f1ff);
    fill.position.set(6, 4, 4);
    scene.add(sun, fill, new HemisphereLight(0xe9f2ff, 0xffe5d0, 1.84));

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
    const scale = createOfficeScale();
    const frustum = new Frustum();
    const projection = new Matrix4();
    let lastRender: number | undefined;
    let width = 1,
        height = 1,
        frame = 0,
        dirty = true;
    let selected: Seat | undefined;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const working = new Map<Occupant, { seatId: number; start: number | null }>();
    let celebration: { actor: Occupant; seatId: number; start: number } | undefined;
    let neighbors:
        | {
              plan: NonNullable<ReturnType<typeof planNeighbors>>;
              start: number;
              resumed?: number;
          }
        | undefined;
    let finaleStart: number | undefined;
    let lastBackgroundTick = -1;
    let finished = false;
    let preview: Occupant | undefined;
    const previewDesks = new Map<number, DeskSetup>();
    const desks = seats.map(() => '');
    canvas.dataset.desks = desks.join(',');
    let reveal: { setup: DeskSetup; start: number } | undefined;
    let trip:
        | {
              actor: Occupant;
              name: MemberName;
              route: ReturnType<typeof createWalk>;
              greetings: ReturnType<typeof planWelcome>;
              seat: Seat;
              start: number;
              done: () => void;
          }
        | undefined;
    let focus: { target: Vector3; origin: Vector3; zoom: number; start: number } | undefined;

    const projected = new Vector3();
    const labels = seats.map((s) => new Vector3(s.chair[0], 1.22, s.chair[1]));
    function anchorPins() {
        const positions = pins.map((el, i) => {
            projected.copy(labels[i]!);
            // Leave room above the winner for raised hands, even when zoomed in.
            if (el.classList.contains('arrived')) projected.y += 0.24;
            projected.project(map);
            const x = ((projected.x + 1) * width) / 2;
            const y = ((1 - projected.y) * height) / 2;
            const bounds = el.getBoundingClientRect();
            return { el, x, y, width: bounds.width, height: bounds.height };
        });

        // The isometric rows are close together on small screens. Lift overlapping
        // labels by at most their height so they stay near their own seats.
        positions.sort((a, b) => b.y - a.y);
        positions.forEach((pin, i) => {
            const limit = pin.y - pin.height;
            for (let j = 0; j < i; j++) {
                const below = positions[j]!;
                if (Math.abs(pin.x - below.x) < (pin.width + below.width) / 2) {
                    pin.y = Math.max(limit, Math.min(pin.y, below.y - below.height - 2));
                }
            }
            pin.el.style.left = pin.x + 'px';
            pin.el.style.top = pin.y + 'px';
        });
    }

    function frameMap(x: number, z: number, zoom: number) {
        map.position.x += x - orbit.target.x;
        map.position.z += z - orbit.target.z;
        orbit.target.x = x;
        orbit.target.z = z;
        map.zoom = zoom;
        map.updateProjectionMatrix();
        map.updateMatrixWorld();
        dirty = true;
    }

    function settleDesk() {
        if (!reveal) return;
        reveal.setup.top.scale.setScalar(1);
        reveal.setup.floor?.scale.setScalar(1);
        deskBatches?.add(reveal.setup.root);
        reveal = undefined;
        delete canvas.dataset.revealing;
        renderer.shadowMap.needsUpdate = true;
        dirty = true;
    }

    function draw(now: number) {
        frame = 0;
        if (document.hidden) {
            lastRender = undefined;
            return;
        }
        if (lastRender !== undefined) {
            const ratio = scale.sample(now - lastRender);
            if (ratio !== renderer.getPixelRatio()) {
                renderer.setDrawingBufferSize(width, height, ratio);
                dirty = true;
            }
            lastRender = undefined;
        }
        const walkTime = trip ? Math.max(0, now - trip.start) : 0;
        if (trip) {
            const { route, actor, seat, done } = trip;
            if (walkTime >= actor.duration(seat.id)) {
                finishWalk();
                done();
                return;
            }
            const pose = route.sample(walkTime);
            actor.pose(pose, seat.id, walkTime);
            if (pose.settle > 0 && !reduceMotion.matches) chairs.follow(seat.id, actor);
            if (game) {
                if (view === 'overview' && !reduceMotion.matches) {
                    // Follow the current player, without revealing the destination.
                    const t = MathUtils.smoothstep(walkTime, 0, 720);
                    const { x, z } = pose.position;
                    frameMap(0.9 * x * t, 0.9 * z * t, 1 + 1.55 * t);
                } else {
                    // A top-down figure is hard to spot at the scale of a phone.
                    marker.visible = true;
                    marker.position.copy(pose.position);
                    marker.position.y = 0.017;
                }
            }
            frame = requestAnimationFrame(draw);
        }
        if (reveal) {
            const t = MathUtils.clamp((now - reveal.start) / revealMs, 0, 1);
            if (t === 1) settleDesk();
            else {
                // Spring up from the tabletop. Keep the footprint inside its edges.
                const height = 1 - (1 - t) ** 3 * Math.cos(2 * Math.PI * t);
                const spread = Math.min(1, height);
                reveal.setup.top.scale.set(spread, height, spread);
                // Floor props rise in place to keep clear of the chair and legs.
                reveal.setup.floor?.scale.set(1, height, 1);
                dirty = true;
            }
        }
        if (focus) {
            const t = reduceMotion.matches ? 1 : MathUtils.smoothstep(now - focus.start, 0, 400);
            const { x, z } = projected.lerpVectors(focus.origin, focus.target, t);
            frameMap(x, z, MathUtils.lerp(focus.zoom, view === 'overview' ? 1 : 1.32, t));
            if (t === 1) {
                focus = undefined;
                orbit.enabled = true;
            } else frame = requestAnimationFrame(draw);
        }
        let deskChanged = false;
        // Start the group wave after the winner's own animation, even if the
        // player waits on the last confirmation screen before opening results.
        if (celebration) {
            const { actor, seatId, start } = celebration;
            const playing = actor.celebrate(seatId, (now - start) / 1000);
            chairs.follow(seatId, actor);
            deskChanged = true;
            if (!playing) {
                endCelebration();
                if (working.size === seats.length) finishGame(true);
            }
        }
        if (finaleStart !== undefined) {
            deskChanged = true;
            if (poseGroup(now - finaleStart)) {
                if (!frame) frame = requestAnimationFrame(draw);
            } else restAtDesks();
        }
        if (dirty && camera === map) {
            const dir = map.getWorldDirection(projected);
            model.left.visible = dir.x < -0.06;
            model.right.visible = dir.x > 0.06;
            model.front.visible = dir.z < -0.06;
            model.rear.visible = dir.z > 0.06;
            // Zoom only changes tiny details. Reuse the shadow map baked at seating.
            deskBatches?.update((width * map.zoom) / (map.right - map.left));
            if ((!trip && !reveal) || !game) anchorPins();
        }
        // Share the idle 20 fps budget. Snow never needs to reposition the seat labels.
        const snowing =
            !finished && !reduceMotion.matches && (model.left.visible || model.right.visible);
        const tick = Math.floor(now / 50);
        const backgroundFrame = tick !== lastBackgroundTick;
        lastBackgroundTick = tick;
        const atWork = !finished && working.size > 0 && !reduceMotion.matches;
        if (atWork && dirty) {
            camera.updateMatrixWorld();
            frustum.setFromProjectionMatrix(
                projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            );
        }
        if (atWork && backgroundFrame) {
            const greetingTime = neighborTime(now);
            for (const [actor, { seatId, start }] of working) {
                // Desk routines use absolute time, so a returning member immediately
                // resumes the current pose without replaying offscreen frames.
                if (start === null || !frustum.intersectsObject(actor.mesh)) continue;
                const elapsed = Math.max(0, now - start);
                const reaction = trip
                    ? reactionAt(trip.greetings, seatId, walkTime, trip.actor.root.position)
                    : neighbors &&
                      reactionAt(neighbors.plan.cues, seatId, greetingTime, neighbors.plan.target);
                if (!actor.work(seatId, elapsed, reaction)) continue;
                chairs.follow(seatId, actor);
                deskChanged = true;
            }
        }
        if ((reveal || snowing || atWork) && !frame) frame = requestAnimationFrame(draw);
        if (dirty || trip || deskChanged || (snowing && backgroundFrame)) {
            if (snowing) model.snowTime.value = now / 1000;
            renderer.render(scene, camera);
            if (frame) lastRender = now;
            dirty = false;
        }
    }
    function invalidate() {
        dirty = true;
        if (!frame) frame = requestAnimationFrame(draw);
    }
    function clearNeighbors() {
        neighbors = undefined;
        delete canvas.dataset.neighbors;
    }
    function neighborTime(now: number) {
        if (!neighbors) return 0;
        // Hold the greeting while the seat card covers the desks.
        const elapsed =
            neighbors.resumed === undefined
                ? Math.min(now - neighbors.start, 650)
                : 650 + Math.max(0, now - neighbors.resumed);
        if (elapsed >= neighbors.plan.duration) clearNeighbors();
        return elapsed;
    }
    function celebrate(seatId: number, start: number) {
        if (neighbors) neighbors.resumed = start;
        for (const [actor, routine] of working) {
            if (routine.seatId !== seatId) continue;
            if (reduceMotion.matches) {
                routine.start = performance.now();
                return;
            }
            routine.start = null;
            celebration = { actor, seatId, start };
            canvas.dataset.celebrating = desks[seatId]!;
            invalidate();
            return;
        }
    }
    function endCelebration() {
        if (!celebration) return;
        const { actor, seatId } = celebration;
        celebration = undefined;
        delete canvas.dataset.celebrating;
        working.get(actor)!.start = performance.now();
        actor.work(seatId, 0);
        chairs.follow(seatId, actor);
        invalidate();
    }
    function poseGroup(elapsed: number) {
        let playing = false;
        for (const [actor, { seatId }] of working) {
            // Stagger the hands without consuming any of the seat draw's randomness.
            const delay = ((seatId * 7) % seats.length) * 18;
            if (actor.finale(seatId, (elapsed - delay) / 1000)) playing = true;
            chairs.follow(seatId, actor);
        }
        return playing;
    }
    function neutralPose() {
        for (const [actor, { seatId }] of working) {
            actor.atDesk(seatId, 0);
            chairs.set(seatId, 1, 0);
        }
    }
    function restAtDesks() {
        finaleStart = undefined;
        delete canvas.dataset.finale;
        clearNeighbors();
        endCelebration();
        settleDesk();
        // Static results can use the full resolution even on a slower phone.
        lastRender = undefined;
        const ratio = scale.reset();
        if (ratio !== renderer.getPixelRatio()) renderer.setDrawingBufferSize(width, height, ratio);
        neutralPose();
        invalidate();
    }
    function motionChanged() {
        if (reduceMotion.matches) restAtDesks();
        else invalidate();
    }
    function finishGame(animate = false) {
        if (finished) return invalidate();
        finished = true;
        restAtDesks();
        if (!animate || !game || working.size !== seats.length) return;
        switchView('overview');
        game.onFinale();
        if (!reduceMotion.matches) {
            finaleStart = performance.now();
            canvas.dataset.finale = String(working.size);
        }
    }
    function groupPhoto(year: number) {
        if (
            !finished ||
            !deskBatches ||
            working.size !== seats.length ||
            renderer.getContext().isContextLost()
        )
            return;
        const walls = [model.left, model.front, model.right, model.rear];
        const visible = walls.map((wall) => wall.visible);
        const detail = deskBatches.setDetail(true);
        const ratio = renderer.getPixelRatio();
        try {
            model.left.visible = model.front.visible = true;
            model.right.visible = model.rear.visible = false;
            poseGroup(1410);
            return renderGroupPhoto(renderer, scene, year);
        } finally {
            walls.forEach((wall, i) => (wall.visible = visible[i]!));
            deskBatches.setDetail(detail);
            renderer.setDrawingBufferSize(width, height, ratio);
            if (finaleStart === undefined) neutralPose();
            else poseGroup(performance.now() - finaleStart);
            renderer.render(scene, camera);
        }
    }
    function resize() {
        const w = Math.max(1, canvas.clientWidth);
        const h = Math.max(1, canvas.clientHeight);
        const ratio = scale.resize();
        if (w !== width || h !== height || renderer.getPixelRatio() !== ratio) {
            width = w;
            height = h;
            renderer.setDrawingBufferSize(width, height, ratio);
            lastRender = undefined;
        }
        const aspect = width / height;
        const plan = view === 'plan';
        // Fit the room between the header and controls, keeping the full canvas for zooming.
        const padding = game ? Math.min(110, height * 0.18) : 0;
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
        settleDesk();
        if (preview) {
            if (selected) chairs.set(selected.id, 0, 0);
            for (const desk of previewDesks.values()) {
                if (desk.root.visible) renderer.shadowMap.needsUpdate = true;
                desk.root.visible = false;
            }
            canvas.dataset.desks = desks.fill('').join(',');
            working.delete(preview);
            preview.root.visible = false;
        }
        if (selected) labels[selected.id]!.y = 1.22;
        delete canvas.dataset.walker;
        trip = undefined;
        focus = undefined;
        orbit.enabled = camera === map;
    }
    function switchView(next: View) {
        stop();
        view = next;
        const inside = next !== 'overview' && next !== 'plan';
        // Recompute static shadows when the dividers change height.
        if (model.roof.visible !== inside) renderer.shadowMap.needsUpdate = true;
        model.roof.visible = inside;
        sun.intensity = inside ? 0.82 : 1.7;
        fill.intensity = inside ? 0.86 : 0.78;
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
            if (next === 'plan') {
                orbit.target.set(0, 0, 0);
                map.position.set(0, 27, 0.003);
            } else {
                // Equal offsets from the target give X, Y and Z the same projected scale.
                orbit.target.set(0, 1.1, 0);
                map.position.copy(orbit.target).addScalar(18);
            }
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
    function walk(seat: Seat, name: MemberName, done: () => void) {
        clearNeighbors();
        switchView(view === 'plan' ? 'plan' : 'overview');
        select(game ? undefined : seat);
        orbit.enabled = !game;
        // The tour reuses one David rig across retries and cancellations.
        const actor = preview ?? createOccupant(scene, name, kit);
        if (!game) preview = actor;
        actor.root.visible = true;
        const route = createWalk(seat);
        actor.pose(route.sample(0), seat.id, 0);
        const greetings = game && !reduceMotion.matches ? planWelcome(route, game.seats, name) : [];
        trip = { actor, name, route, seat, greetings, start: performance.now(), done };
        canvas.dataset.walker = name;
        invalidate();
    }

    function sit(
        actor: Occupant,
        name: MemberName,
        seat: Seat,
        walk?: ReturnType<typeof createWalk>
    ) {
        const route = walk ?? createWalk(seat);
        actor.sit(route.sample(route.duration), seat.id);
        chairs.set(seat.id, 1, 0);
        const { x, y, z, yaw, side } = deskPlacement(seat);
        // Reuse David's setup for either drawer orientation in the tour.
        let setup = previewDesks.get(side);
        if (!setup) {
            const root = group(scene);
            const top = createDeskSetup(kit, name);
            const floor = createFloorSetup(kit, name, side);
            root.add(top);
            if (floor) root.add(floor);
            setup = { root, top, floor };
            if (!game) previewDesks.set(side, setup);
        }
        setup.root.position.set(x, 0, z);
        setup.root.rotation.y = yaw;
        setup.top.position.y = y + 0.009;
        setup.root.visible = true;
        desks[seat.id] = name;
        canvas.dataset.desks = desks.join(',');
        labels[seat.id]!.y = 1.78;
        // Hold the seated pose until the card closes, including on a restored board.
        const pending = game && (walk !== undefined || game.pendingSeat === seat.id);
        working.set(actor, { seatId: seat.id, start: pending ? null : performance.now() });
        if (deskBatches) {
            actor.mesh.castShadow = true;
            actor.mesh.updateWorldMatrix(true, false);
            // Foot and body contact shadows no longer move after seating.
            // Keep the tour's reusable walking rig intact.
            kit.bake(actor.contacts, false);
            setup.root.attach(actor.contacts);
            if (!walk || reduceMotion.matches) deskBatches.add(setup.root);
        }
        renderer.shadowMap.needsUpdate = true;
        return setup;
    }

    function finishWalk() {
        if (!trip) return;
        const { route, actor, name, seat } = trip;
        trip = undefined;
        lastBackgroundTick = -1;
        delete canvas.dataset.walker;
        const setup = sit(actor, name, seat, route);
        const now = performance.now();
        if (!reduceMotion.matches) {
            canvas.dataset.revealing = name;
            reveal = { setup, start: now };
            const plan = game && planNeighbors(seat, game.seats);
            if (plan) {
                neighbors = { plan, start: now };
                canvas.dataset.neighbors = plan.cues.map((cue) => cue.seatId).join(',');
            }
        }
        if (game) {
            const [x, z] = seat.chair;
            marker.position.set(x, 0.017, z);
            marker.visible = true;
            if (reduceMotion.matches) orbit.enabled = true;
            else {
                // Also frame the correct desk if the player skipped the approach.
                if (view === 'overview') frameMap(0.9 * x, 0.9 * z, 2.55);
                focus = {
                    target:
                        view === 'overview' ? new Vector3() : new Vector3(x * 0.52, 0, z * 0.52),
                    origin: orbit.target.clone(),
                    zoom: map.zoom,
                    start: now + 380
                };
            }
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
    // Rebuild seated characters after WebGL context loss without replaying their turns.
    if (game) {
        for (const seat of seats) {
            const name = game.seats[seat.id];
            if (name) sit(createOccupant(scene, name, kit), name, seat);
        }
    }
    reduceMotion.addEventListener('change', motionChanged);
    document.addEventListener('visibilitychange', invalidate);
    orbit.addEventListener('change', invalidate);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    pins.forEach((pin) => observer.observe(pin));
    switchView('overview');

    return {
        switchView,
        select,
        walk,
        finishWalk,
        celebrate,
        endCelebration,
        finishGame,
        groupPhoto,
        zoom,
        dispose() {
            observer.disconnect();
            delete canvas.dataset.revealing;
            delete canvas.dataset.celebrating;
            clearNeighbors();
            delete canvas.dataset.finale;
            delete canvas.dataset.desks;
            delete canvas.dataset.walker;
            if (frame) cancelAnimationFrame(frame);
            reduceMotion.removeEventListener('change', motionChanged);
            document.removeEventListener('visibilitychange', invalidate);
            orbit.removeEventListener('change', invalidate);
            orbit.dispose();
            canvas.removeEventListener('pointerdown', down);
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('lostpointercapture', up);
            canvas.removeEventListener('wheel', wheel);
            disposeModel(scene);
            lighting?.dispose();
            sun.shadow.dispose();
            renderer.dispose();
        }
    };
}
