import {
    DirectionalLight,
    Frustum,
    HemisphereLight,
    OrthographicCamera,
    PerspectiveCamera,
    PCFShadowMap,
    Scene,
    Vector2,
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
import { createPetGate } from './petGate';
import { deskPlacement } from './furniture';
import { createChairs, loadChairs } from './chairs';
import { loadCharacters, type Cast, type Occupant } from './occupant';
import { loadLighting } from './lighting';
import { createWalk } from './walk';
import { createEntranceCamera, entranceEndMs, entranceLeadMs, sampleEntrance } from './entrance';
import { planNeighbors, planWelcome, reactionAt } from './welcome';
import { renderGroupPhoto } from './groupPhoto';
import { EVENT_CARD, type Card, type MemberName } from '@/components/types';
import { SEATS_CARD } from '@/stores/scene';
import { createSeatEffects, frameSeat } from './seatEffects';
import { seatEffectMs } from './seatTiming';
import { room, routeTo, seats, type Seat } from './layout';

export async function loadOffice(preview = false) {
    // A new round can paint the empty room before downloading the character rig.
    // Tours and restored games can need a character immediately on construction.
    let cast: Cast | undefined;
    async function prepareCharacters() {
        cast = await loadCharacters();
    }
    const [lighting, chair] = await Promise.all([
        loadLighting(),
        loadChairs(),
        preview ? undefined : prepareCharacters()
    ]);
    const createOccupant: Cast = (...args) => {
        if (!cast) throw new Error('Characters are not ready');
        return cast(...args);
    };
    return { createOccupant, lighting, chair, prepareCharacters };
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
    game?: {
        seats: readonly (MemberName | null)[];
        pendingSeat?: number;
        intro?: boolean;
        onFirstFrame?: () => void;
        onFinale: () => void;
        onEffect: (card: Card | null) => void;
    }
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
    let petGate: ReturnType<typeof createPetGate> | undefined;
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
    const effects = createSeatEffects(scene, kit, model, fill);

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
    const portrait = window.matchMedia('(orientation: portrait)');
    let onFirstFrame = game?.onFirstFrame;
    let introProgress = game?.intro ? 0 : 1;
    const pointer = new Vector2();
    const aim = new Vector2();
    let lastIntroTick = 0;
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
    let reveal:
        | {
              setup: DeskSetup;
              actor: Occupant;
              seat: Seat;
              card: Card;
              start: number;
          }
        | undefined;
    let trip:
        | {
              actor: Occupant;
              name: MemberName;
              route: ReturnType<typeof createWalk>;
              greetings: ReturnType<typeof planWelcome>;
              entrance?: ReturnType<typeof createEntranceCamera>;
              seat: Seat;
              start: number;
              done: () => void;
          }
        | undefined;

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

    function pointIntro(x: number, y: number) {
        if (introProgress !== 0 || reduceMotion.matches) return;
        aim.set(MathUtils.clamp(x, -1, 1), MathUtils.clamp(y, -1, 1));
        invalidate();
    }

    function frameIntro(now: number) {
        const elapsed = Math.min(64, now - lastIntroTick);
        lastIntroTick = now;
        if (!pointer.equals(aim)) {
            pointer.lerp(aim, 1 - Math.exp(-elapsed / 100));
            if (pointer.distanceToSquared(aim) < 0.000001) pointer.copy(aim);
            dirty = true;
        }
        if (!dirty) return;
        // Small offsets around the same isometric view keep the same two walls visible.
        const angle = MathUtils.degToRad(2) * (1 - introProgress);
        map.position
            .setFromSphericalCoords(
                18 * Math.sqrt(3),
                Math.acos(1 / Math.sqrt(3)) - pointer.y * angle,
                Math.PI / 4 + pointer.x * angle
            )
            .add(orbit.target);
        map.lookAt(orbit.target);
    }

    function setIntroProgress(progress: number) {
        const next = MathUtils.clamp(progress, 0, 1);
        if (!game || next === introProgress) return;
        const wasPlaying = introProgress === 1;
        introProgress = next;
        if (wasPlaying || next === 1) {
            pointer.set(0, 0);
            aim.set(0, 0);
            switchView('overview');
        } else {
            frameProjection();
            invalidate();
        }
    }

    function settleDesk() {
        if (!reveal) return;
        const { setup, actor, seat, card } = reveal;
        reveal = undefined;
        effects.play(card, seat, setup.top, 1);
        actor.reactToSeat(seat.id, card, 1);
        chairs.follow(seat.id, actor);
        setup.top.scale.setScalar(1);
        setup.floor?.scale.setScalar(1);
        // Only batch the equipment once the standing desk is back at rest.
        deskBatches?.add(setup.root);
        if (!game) working.get(actor)!.start = performance.now();
        model.walls.visible = true;
        marker.visible = trail.visible = orbit.enabled = true;
        delete canvas.dataset.revealing;
        delete canvas.dataset.effect;
        renderer.shadowMap.needsUpdate = true;
        game?.onEffect(null);
        dirty = true;
    }

    function drawSeatEffect(now: number) {
        if (!reveal) return;
        const { setup, actor, seat, card, start } = reveal;
        const elapsed = Math.max(0, now - start);
        if (elapsed >= seatEffectMs) return settleDesk();
        // The equipment springs into place before the character reacts.
        const pop = Math.min(1, elapsed / revealMs);
        const rise = 1 - (1 - pop) ** 3 * Math.cos(2 * Math.PI * pop);
        const spread = Math.min(1, rise);
        setup.top.scale.set(spread, rise, spread);
        setup.floor?.scale.set(1, rise, 1);
        if (pop === 1) delete canvas.dataset.revealing;
        const t = elapsed / seatEffectMs;
        frameSeat(effects.camera, seat, card, width / height, t);
        effects.play(card, seat, setup.top, t);
        actor.reactToSeat(seat.id, card, t);
        chairs.follow(seat.id, actor);
        dirty = true;
    }

    function clearEntrance() {
        if (!trip?.entrance) return;
        model.setEntranceOpen(0);
        delete canvas.dataset.entrance;
        trip.actor.root.visible = true;
        trip.entrance = undefined;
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
        if (introProgress < 1) frameIntro(now);
        const walkTime = trip ? Math.max(0, now - trip.start) : 0;
        if (trip) {
            const { route, actor, seat, done } = trip;
            if (walkTime >= actor.duration(seat.id)) {
                finishWalk();
                done();
                return;
            }
            const pose = route.sample(walkTime);
            petGate?.follow?.(seat, pose.position, reduceMotion.matches);
            const elapsed = now - trip.start + entranceLeadMs;
            if (trip.entrance && elapsed >= entranceEndMs) clearEntrance();
            let entryStep = 1;
            if (trip.entrance) {
                const { phase, open, step } = sampleEntrance(elapsed);
                if (phase !== canvas.dataset.entrance) {
                    if (phase) canvas.dataset.entrance = phase;
                    else delete canvas.dataset.entrance;
                }
                model.setEntranceOpen(open);
                actor.root.visible = phase !== 'approach';
                entryStep = step;
            }
            if (entryStep < 1) actor.enter(pose, seat.id, entryStep);
            else actor.pose(pose, seat.id, walkTime);
            if (pose.settle > 0 && !reduceMotion.matches) chairs.follow(seat.id, actor);
            if (game) {
                if (view === 'overview' && !reduceMotion.matches) {
                    // Follow the current player, without revealing the destination.
                    const t = MathUtils.smoothstep(walkTime, 0, 720);
                    const { x, z } = pose.position;
                    frameMap(0.9 * x * t, 0.9 * z * t, 1 + 1.55 * t);
                } else if (!trip.entrance) {
                    // A top-down figure is hard to spot at the scale of a phone.
                    marker.visible = true;
                    marker.position.copy(pose.position);
                    marker.position.y = 0.017;
                }
            }
            trip.entrance?.frame(elapsed, actor.root.position);
            frame = requestAnimationFrame(draw);
        }
        drawSeatEffect(now);
        // Cut the low gate away with the other partitions for seat close-ups.
        if (petGate) petGate.root.visible = model.walls.visible;
        const activeCamera = reveal ? effects.camera : (trip?.entrance?.camera ?? camera);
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
        if ((dirty && activeCamera === map) || trip?.entrance) {
            const dir = activeCamera.getWorldDirection(projected);
            model.left.visible = dir.x < -0.06;
            model.right.visible = dir.x > 0.06;
            model.front.visible = dir.z < -0.06;
            model.rear.visible = dir.z > 0.06;
        }
        if (dirty && activeCamera === map) {
            // Zoom only changes tiny details. Reuse the shadow map baked at seating.
            deskBatches?.update((width * map.zoom) / (map.right - map.left));
            if (introProgress > 0 && (!trip || !game)) anchorPins();
        }
        // Share the idle 20 fps budget. Snow never needs to reposition the seat labels.
        const snowing =
            !finished && !reduceMotion.matches && (model.left.visible || model.right.visible);
        const tick = Math.floor(now / 50);
        const backgroundFrame = tick !== lastBackgroundTick;
        lastBackgroundTick = tick;
        const atWork =
            !finished &&
            working.size > 0 &&
            !reduceMotion.matches &&
            reveal?.card !== EVENT_CARD.INDEPENDENT;
        if (atWork && dirty) {
            activeCamera.updateMatrixWorld();
            frustum.setFromProjectionMatrix(
                projection.multiplyMatrices(
                    activeCamera.projectionMatrix,
                    activeCamera.matrixWorldInverse
                )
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
            renderer.render(scene, activeCamera);
            if (frame) lastRender = now;
            dirty = false;
            if (onFirstFrame && !renderer.getContext().isContextLost()) {
                onFirstFrame();
                onFirstFrame = undefined;
            }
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
        if (reduceMotion.matches) {
            if (trip?.entrance) {
                trip.start = Math.min(trip.start, performance.now());
                clearEntrance();
            }
            pointer.set(0, 0);
            aim.set(0, 0);
            restAtDesks();
        } else invalidate();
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
    function frameProjection() {
        const plan = view === 'plan';
        // Fit the room between the header and controls, keeping the full canvas for zooming.
        const padding = game ? Math.min(110, height * 0.18) : 0;
        const usableHeight = height - padding;
        const units = Math.max((plan ? 11.65 : 17.9) / width, (plan ? 14.3 : 15.4) / usableHeight);
        // Match the centered poster first. Only the projection changes during entry.
        if (introProgress < 1) {
            map.zoom = MathUtils.lerp(portrait.matches ? 0.99 : 0.78, 1, introProgress);
        }
        map.top = (usableHeight / 2 + padding * MathUtils.lerp(0.5, 0.34, introProgress)) * units;
        map.bottom = map.top - height * units;
        map.right = (width * units) / 2;
        map.left = -map.right;
        map.updateProjectionMatrix();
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
        frameProjection();
        const aspect = width / height;
        eye.aspect = aspect;
        eye.fov = aspect < 1 ? 87 : 68;
        eye.updateProjectionMatrix();
        invalidate();
    }

    function stop() {
        clearEntrance();
        petGate?.follow?.();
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
        orbit.enabled = camera === map;
    }
    function switchView(next: View) {
        if (introProgress < 1 && next !== 'overview') return;
        stop();
        view = next;
        const inside = next !== 'overview' && next !== 'plan';
        // Recompute static shadows when the dividers change height.
        if (model.roof.visible !== inside) renderer.shadowMap.needsUpdate = true;
        model.roof.visible = inside;
        sun.intensity = inside ? 0.82 : 1.7;
        fill.intensity = inside ? 0.86 : 0.78;
        model.walls.scale.y = inside ? 1 : 0.55;
        orbit.enabled = !inside && introProgress === 1;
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
    function walk(seat: Seat, name: MemberName, done: () => void, resuming = false) {
        clearNeighbors();
        const entrance =
            game && !resuming && !reduceMotion.matches && !game.seats.some(Boolean)
                ? createEntranceCamera(map, orbit.target)
                : undefined;
        switchView(view === 'plan' ? 'plan' : 'overview');
        select(game ? undefined : seat);
        orbit.enabled = !game;
        // The tour reuses one David rig across retries and cancellations.
        const actor = preview ?? createOccupant(scene, name, kit);
        if (!game) preview = actor;
        actor.root.visible = !entrance;
        const route = createWalk(seat);
        actor.pose(route.sample(0), seat.id, 0);
        const greetings = game && !reduceMotion.matches ? planWelcome(route, game.seats, name) : [];
        const start = performance.now() + (entrance ? entranceLeadMs : 0);
        trip = { actor, name, route, seat, greetings, entrance, start, done };
        if (entrance) canvas.dataset.entrance = 'approach';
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
        if (name === 'aiden') {
            petGate = createPetGate(kit, seat);
            scene.add(petGate.root);
        }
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
        const pending = game
            ? walk !== undefined || game.pendingSeat === seat.id
            : walk && !reduceMotion.matches;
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
        clearEntrance();
        petGate?.follow?.();
        const { route, actor, name, seat } = trip;
        trip = undefined;
        lastBackgroundTick = -1;
        delete canvas.dataset.walker;
        const setup = sit(actor, name, seat, route);
        const now = performance.now();
        if (game) {
            const [x, z] = seat.chair;
            marker.position.set(x, 0.017, z);
            marker.visible = orbit.enabled = true;
            if (!reduceMotion.matches) {
                if (view === 'overview') frameMap(0, 0, 1);
                else frameMap(x * 0.52, z * 0.52, 1.32);
            }
        }
        if (!reduceMotion.matches) {
            const card = SEATS_CARD[seat.id]!;
            reveal = { setup, actor, seat, card, start: now };
            canvas.dataset.revealing = name;
            canvas.dataset.effect = card;
            // Cut away aisle partitions between the camera and the seated character.
            model.walls.visible = false;
            marker.visible = trail.visible = orbit.enabled = false;
            model.left.visible =
                model.right.visible =
                model.front.visible =
                model.rear.visible =
                    true;
            deskBatches?.setDetail(true);
            game?.onEffect(card);
            const plan = game && planNeighbors(seat, game.seats);
            if (plan) {
                neighbors = { plan, start: now };
                canvas.dataset.neighbors = plan.cues.map((cue) => cue.seatId).join(',');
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
        if (introProgress < 1) return;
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
        setIntroProgress,
        pointIntro,
        switchView,
        select,
        walk,
        finishWalk,
        skipEffect() {
            settleDesk();
            invalidate();
        },
        celebrate,
        endCelebration,
        finishGame,
        groupPhoto,
        zoom,
        dispose() {
            observer.disconnect();
            clearEntrance();
            delete canvas.dataset.revealing;
            delete canvas.dataset.effect;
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
