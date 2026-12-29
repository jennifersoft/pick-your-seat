import {
    AnimationMixer,
    AnimationClip,
    AnimationUtils,
    type AnimationAction,
    Euler,
    Quaternion,
    SkinnedMesh,
    Skeleton,
    Sphere,
    type Bone,
    LoopOnce,
    MathUtils,
    Vector3,
    type Scene
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EVENT_CARD, NAMES, type Card, type MemberName } from '@/components/types';
import { seats } from './layout';
import { deskProfiles } from './deskProfiles';
import { group, type Kit } from './model';
import type { WalkPose } from './walk';
import type { Reaction } from './welcome';
import { createSeatGesture } from './seatGesture';
import { createEntranceStep } from './entranceStep';
import castUrl from './members.glb?url';

let pending: Promise<Cast> | undefined;

// Defer the download until the first visit to the office. Both viewports use
// the same decoded geometry and tracks. A failed request can be retried.
export function loadCharacters() {
    return (pending ??= fetch(castUrl)
        .then((res) => {
            if (!res.ok) throw new Error(`Character download failed (${res.status})`);
            return res.arrayBuffer();
        })
        .then(parseCharacters)
        .catch((error) => {
            pending = undefined;
            throw error;
        }));
}

export type Cast = Awaited<ReturnType<typeof parseCharacters>>;
export type Occupant = ReturnType<Cast>;

type ClipPair = { normal: AnimationClip; high: AnimationClip };

// Sample independent clocks so restoring the office never synchronizes workers
// or consumes randomness from the seat draw.
function deskRoutine(name: MemberName, tasks: ClipPair[], breaks: ClipPair[]) {
    let seed = (NAMES.indexOf(name) + 1) * 7919;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const phrases: ClipPair[] = [];
    let task = 0;
    for (const pause of breaks) {
        const count = 5 + Math.floor(random() * 4);
        for (let j = 0; j < count; j++) phrases.push(tasks[task++ % tasks.length]!);
        phrases.push(pause);
    }
    let period = 0;
    const cues = phrases.map(({ normal, high }, i) => {
        const rate = 0.88 + random() * 0.24;
        const start = period + (i ? 0.8 + random() * 2.6 : 0.2 + random() * 1.4);
        period = start + normal.duration / rate;
        return { normal, high, rate, start, end: period };
    });
    return { cues, period };
}

export async function parseCharacters(buffer: ArrayBuffer) {
    const { scene, animations } = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(buffer, '');
    function clip(name: string) {
        const animation = AnimationClip.findByName(animations, name);
        if (!animation) throw new Error(`Missing animation: ${name}`);
        return animation;
    }
    const pair = (name: string) => ({ normal: clip(name), high: clip(name + 'High') });
    const desk = pair('Desk');
    const typing = pair('Typing');
    const split = pair('SplitTyping');
    const pad = pair('Trackpad');
    const ball = pair('Trackball');
    const reading = pair('Reading');
    const dual = pair('DualReading');
    const stretch = pair('Stretch');
    const shoulders = pair('ShoulderRoll');
    const welcome = pair('Welcome');
    const frontWave = clip('Finale');
    const turnWave = pair('FinaleTurn');

    function routineFor(name: MemberName) {
        const { input, screens } = deskProfiles[name];
        const read = screens.monitors === 2 ? dual : reading;
        if (input.keyboard === 'none') return deskRoutine(name, [read], [shoulders, shoulders]);
        const keys = input.keyboard.startsWith('split-') ? split : typing;
        // Only pads beside the keyboard are reachable with the side-swipe clip.
        const pointer =
            input.pointer === 'dark-pad' || input.pointer === 'white-pad'
                ? pad
                : input.pointer.endsWith('-trackball')
                  ? ball
                  : null;
        const tasks = pointer
            ? [pointer, read, keys, pointer, keys, read]
            : [keys, read, keys, keys, read];
        const breaks = NAMES.indexOf(name) % 2 ? [stretch, shoulders] : [shoulders, stretch];
        return deskRoutine(name, tasks, breaks);
    }
    const members = new Map(
        NAMES.map((name) => {
            const member = scene.getObjectByName(name);
            if (!(member instanceof SkinnedMesh)) throw new Error(`Missing character: ${name}`);
            const wave = clip('Greet_' + name);
            const confirmation = clip('Confirm_' + name);
            const seated = pair('Seated_' + name);
            // Convert just once, before sharing these tracks between viewports.
            const gait = AnimationUtils.makeClipAdditive(clip('Gait_' + name));
            const routine = routineFor(name);
            return [name, { member, wave, confirmation, seated, gait, routine }] as const;
        })
    );
    // Blender actions are keyed by physical seat ID, independent of its display number.
    const walks = seats.map(({ id }) => clip('Seat' + String(id).padStart(2, '0')));

    return function createOccupant(parent: Scene, name: MemberName, kit?: Kit) {
        const root = group(parent);
        // Blender faces +Z after glTF conversion. The office routes face -Z.
        const rig = group(root, 0, 0, 0, Math.PI);
        const { member, wave, confirmation, seated, gait, routine } = members.get(name)!;
        const mesh = member.clone();
        // Clone only this member's skeleton, so the greeting never moves a seated member.
        const source = mesh.skeleton;
        const pelvis = source.getBoneByName('Pelvis')!.clone();
        const bones = source.bones.map(({ name }) => pelvis.getObjectByName(name) as Bone);
        mesh.bind(new Skeleton(bones, source.boneInverses), mesh.bindMatrix);
        // The bounding volume includes both the seated pose and raised hand.
        // Avoid recomputing it from every skinned vertex during a walk.
        mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 1.35);
        mesh.receiveShadow = true;
        rig.add(mesh, pelvis);
        const mixer = new AnimationMixer(rig);
        const accent = mixer.clipAction(gait);
        const head = mesh.skeleton.getBoneByName('Head')!;
        const wrist = mesh.skeleton.getBoneByName('HandR')!;
        const forearm = wrist.parent!;
        const originalHead = new Quaternion();
        const originalWrist = new Quaternion();
        const originalForearm = new Quaternion();
        const parentRotation = new Quaternion();
        const aim = new Quaternion();
        const angles = new Euler(0, 0, 0, 'YXZ');
        let looking = false;
        let gesture: ReturnType<typeof createSeatGesture> | undefined;
        let entrance: ReturnType<typeof createEntranceStep> | undefined;
        let waving: AnimationAction | undefined;
        let current: AnimationClip | undefined;

        function sample(
            animation: AnimationClip,
            seconds: number,
            walk?: WalkPose,
            overlay?: { clip: AnimationClip; progress: number; weight: number }
        ) {
            // The mixer can skip unchanged keys. Always start from the baked pose.
            entrance?.restore();
            gesture?.restore();
            if (looking) {
                head.quaternion.copy(originalHead);
                forearm.quaternion.copy(originalForearm);
                wrist.quaternion.copy(originalWrist);
                looking = false;
            }
            const action = mixer.clipAction(animation);
            if (current !== animation) {
                mixer.stopAllAction();
                current = animation;
                action.reset().setLoop(LoopOnce, 1).play();
                action.clampWhenFinished = true;
                action.paused = true;
            }
            if (walk?.strength) {
                // One cycle spans two steps. Fade it out before the chair sidestep.
                if (!accent.isScheduled()) {
                    accent.reset().play();
                    accent.paused = true;
                }
                accent.time = ((walk.beat % 2) / 2) * gait.duration;
                accent.setEffectiveWeight(walk.strength);
            } else if (accent.isScheduled()) accent.stop();
            if (overlay) {
                waving = mixer.clipAction(overlay.clip);
                if (!waving.isScheduled()) {
                    waving.reset().play();
                    waving.paused = true;
                }
                waving.time = overlay.progress * overlay.clip.duration;
                waving.setEffectiveWeight(overlay.weight);
            } else if (waving) {
                waving.stop();
                waving = undefined;
            }
            action.setEffectiveWeight(1 - (overlay?.weight ?? 0));
            // The route clock owns playback, including seeking directly to the last frame.
            action.time = Math.min(seconds, animation.duration);
            mixer.update(0);
        }

        const contacts = group(root);
        const shadow = group(contacts);
        kit?.contact(shadow, 0, 0, 1.17, 0.88, 0.009);
        const feet = kit
            ? ['ShoeL', 'ShoeR'].map((key) => {
                  const mark = group(contacts);
                  kit.contact(mark, 0, 0, 0.43, 0.52, 0.012);
                  return { mark, bone: mesh.skeleton.getBoneByName(key)! };
              })
            : [];
        const point = new Vector3();

        function pose(state: WalkPose, seatId: number, elapsedMs: number, entry = 1) {
            root.position.copy(state.position);
            root.rotation.y = state.yaw;
            sample(walks[seatId]!, elapsedMs / 1000, state);
            if (entry < 1) {
                entrance ??= createEntranceStep(mesh.skeleton);
                entrance.play(root, entry, state.beat);
            }
            shadow.scale.setScalar(1 - state.settle * 0.45);
            for (const { mark, bone } of feet) {
                root.worldToLocal(bone.getWorldPosition(point));
                mark.position.set(point.x, 0, point.z);
                const strength = MathUtils.clamp(1 - (point.y - 0.11) * 2.8, 0.3, 1);
                mark.scale.setScalar(strength * (1 - state.settle * 0.59));
            }
        }

        // The body settles a little longer than the travel of the seat route.
        function duration(seatId: number) {
            return walks[seatId]!.duration * 1000;
        }

        function sit(state: WalkPose, seatId: number) {
            pose(state, seatId, duration(seatId));
        }

        function atDesk(seatId: number, elapsedMs: number) {
            const clip = seatId === 12 ? desk.high : desk.normal;
            sample(clip, elapsedMs / 1000);
            return elapsedMs < clip.duration * 1000;
        }

        function faceGuest(
            seatId: number,
            { target, progress, seated }: Reaction,
            waveWeight: number
        ) {
            originalHead.copy(head.quaternion);
            originalForearm.copy(forearm.quaternion);
            originalWrist.copy(wrist.quaternion);
            looking = true;

            const { chair, facing } = seats[seatId]!;
            // Chairs in a row are exactly aligned. Look around the monitor on
            // the open aisle side, even for a neighbor directly behind us.
            const offset = seated && target.x === chair[0] ? -Math.sign(chair[0]) * 0.74 : 0;
            const dx = (target.x + offset - chair[0]) * facing;
            const dz = (target.z - chair[1]) * facing;
            const yaw = MathUtils.clamp(Math.atan2(dx, Math.max(0, dz)), -1.08, 1.08);
            // Nod once at seated eye level. A walking guest is about 26 cm taller.
            const pitch = seated
                ? 0.05 - 0.2 * Math.sin(Math.PI * MathUtils.smoothstep(progress, 0.24, 0.69)) ** 2
                : Math.min(0.2, Math.atan2(0.26, Math.hypot(dx, dz)));
            const weight =
                MathUtils.smoothstep(progress, 0, 0.24) *
                (1 - MathUtils.smoothstep(progress, 0.65, 1));
            angles.set(-pitch, (facing === 1 ? 0 : Math.PI) + yaw, 0);
            head.parent!.getWorldQuaternion(parentRotation);
            aim.setFromEuler(angles).premultiply(parentRotation.invert());
            head.quaternion.slerp(aim, weight * 0.94);

            if (waveWeight > 0) {
                // Aim from the wrist directly at the guest.
                // Match the lift and return of the two-second Welcome clip.
                const raised =
                    MathUtils.smoothstep(progress, 0.08, 0.24) *
                    (1 - MathUtils.smoothstep(progress, 0.76, 0.92));
                wrist.getWorldPosition(point);
                const side = (target.x - point.x) * facing;
                const forward = (target.z - point.z) * facing;
                // Turn at most 60° and avoid flipping as a guest passes behind the desk.
                const turn =
                    Math.atan2(side, Math.max(0.25, forward)) * (2 / 3) * raised * waveWeight;

                // Apply the world yaw in the wrist's parent space. Share the twist
                // along the forearm axis without moving the wrist or changing the wave.
                forearm.getWorldQuaternion(parentRotation);
                point.set(0, 1, 0).applyQuaternion(parentRotation.invert());
                wrist.quaternion.premultiply(aim.setFromAxisAngle(point, turn));
                aim.setFromAxisAngle(point.copy(wrist.position).normalize(), turn * 0.7);
                forearm.quaternion.multiply(aim);
                wrist.quaternion.premultiply(aim.invert());
            }
        }

        let active = false;
        function reactToSeat(seatId: number, card: Card, t: number) {
            active = t > 0 && t < 1;
            if (active && card === EVENT_CARD.INDEPENDENT) {
                sample(stretch.normal, t * stretch.normal.duration);
                return;
            }
            atDesk(seatId, 0);
            if (!active) return;
            gesture ??= createSeatGesture(mesh.skeleton);
            gesture.play(card, seats[seatId]!.facing, t);
        }

        function finale(seatId: number, seconds: number) {
            const turn = seatId === 12 ? turnWave.high : turnWave.normal;
            const clip = seats[seatId]!.facing === 1 ? frontWave : turn;
            sample(clip, Math.max(0, seconds));
            return seconds < clip.duration;
        }

        function celebrate(seatId: number, seconds: number) {
            const clip = seatId === 12 ? seated.high : seated.normal;
            sample(clip, Math.max(0, seconds));
            // If interrupted, work() must restore the hands even during a rest cue.
            active = seconds < clip.duration;
            return active;
        }

        function work(seatId: number, elapsedMs: number, reaction?: Reaction) {
            const t = (elapsedMs / 1000) % routine.period;
            const cue = routine.cues.find(({ start, end }) => start <= t && t < end);
            if (cue || reaction) {
                const base = cue ?? desk;
                const progress = reaction?.progress ?? 0;
                const seconds = cue ? (t - cue.start) * cue.rate : 0;
                // When both hands are stretched overhead, greet with a glance only.
                const handsFree =
                    base.normal === stretch.normal
                        ? 1 -
                          MathUtils.smoothstep(
                              Math.min(seconds, base.normal.duration - seconds),
                              0,
                              0.35
                          )
                        : 1;
                const overlay =
                    reaction?.wave && handsFree > 0
                        ? {
                              clip: seatId === 12 ? welcome.high : welcome.normal,
                              progress,
                              weight:
                                  handsFree *
                                  MathUtils.smoothstep(progress, 0, 0.14) *
                                  (1 - MathUtils.smoothstep(progress, 0.86, 1))
                          }
                        : undefined;
                sample(seatId === 12 ? base.high : base.normal, seconds, undefined, overlay);
                if (reaction) faceGuest(seatId, reaction, overlay?.weight ?? 0);
                active = true;
                return true;
            }
            // Render the return to neutral just once during a break.
            if (!active) return false;
            atDesk(seatId, 0);
            active = false;
            return true;
        }

        function greet(waving: boolean, seconds: number) {
            root.rotation.y = -0.22;
            sample(waving ? wave : walks[0]!, waving ? seconds % wave.duration : 0);
        }

        function confirm(seconds: number) {
            root.rotation.y = -0.22;
            sample(confirmation, Math.max(0, seconds));
            return seconds < confirmation.duration;
        }

        return {
            root,
            mesh,
            contacts,
            pose,
            enter(state: WalkPose, seatId: number, t: number) {
                pose(state, seatId, 0, t);
            },
            sit,
            duration,
            greet,
            confirm,
            reactToSeat,
            celebrate,
            finale,
            atDesk,
            work
        };
    };
}
