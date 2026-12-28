import {
    AnimationMixer,
    AnimationClip,
    AnimationUtils,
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
import { NAMES, type MemberName } from '@/components/types';
import { seats } from './layout';
import { group, type Kit } from './model';
import type { WalkPose } from './walk';
import castUrl from './members.glb?url';

let pending: Promise<Cast> | undefined;

// Scale the shared clock for the path and the skeleton together to keep foot contact.
const pace: Record<MemberName, number> = {
    aaron: 0.98,
    aiden: 1.035,
    albert: 0.965,
    alvin: 0.99,
    arnold: 1.005,
    chalse: 1.04,
    david: 1,
    kevin: 0.975,
    potato: 1.055,
    ryan: 0.985,
    sam: 1.025,
    taylor: 1.05,
    yoha: 0.995
};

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

// Each phrase starts and ends in the same seated pose. Use a local sequence so
// even members restored together have different rhythms, independent of the draw.
function deskRoutine(name: MemberName, phrases: { normal: AnimationClip; high: AnimationClip }[]) {
    let seed = (NAMES.indexOf(name) + 1) * 7919;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const offset = Math.floor(random() * phrases.length);
    let period = 0;
    const cues = phrases.map((_, i) => {
        const { normal, high } = phrases[(i + offset) % phrases.length]!;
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
    const reading = pair('Reading');
    const phrases = [typing, reading, desk, reading, typing, desk];
    const members = new Map(
        NAMES.map((name) => {
            const member = scene.getObjectByName(name);
            if (!(member instanceof SkinnedMesh)) throw new Error(`Missing character: ${name}`);
            const wave = clip('Greet_' + name);
            // Convert just once, before sharing these tracks between viewports.
            const gait = AnimationUtils.makeClipAdditive(clip('Gait_' + name));
            return [name, { member, wave, gait, routine: deskRoutine(name, phrases) }] as const;
        })
    );
    // Blender actions are keyed by physical seat ID, independent of its display number.
    const walks = seats.map(({ id }) => clip('Seat' + String(id).padStart(2, '0')));

    return function createOccupant(parent: Scene, name: MemberName, kit?: Kit) {
        const root = group(parent);
        // Blender faces +Z after glTF conversion. The office routes face -Z.
        const rig = group(root, 0, 0, 0, Math.PI);
        const { member, wave, gait, routine } = members.get(name)!;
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
        let current: AnimationClip | undefined;

        function sample(animation: AnimationClip, seconds: number, walk?: WalkPose) {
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
            // The route clock owns playback, including seeking directly to the last frame.
            action.time = Math.min(seconds, animation.duration);
            mixer.update(0);
        }

        const shadow = group(root);
        kit?.contact(shadow, 0, 0, 1.17, 0.88, 0.009);
        const feet = kit
            ? ['ShoeL', 'ShoeR'].map((key) => {
                  const mark = group(root);
                  kit.contact(mark, 0, 0, 0.43, 0.52, 0.012);
                  return { mark, bone: mesh.skeleton.getBoneByName(key)! };
              })
            : [];
        const point = new Vector3();

        function pose(state: WalkPose, seatId: number, elapsedMs: number) {
            root.position.copy(state.position);
            root.rotation.y = state.yaw;
            sample(walks[seatId]!, elapsedMs / 1000, state);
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

        let active = false;
        function work(seatId: number, elapsedMs: number) {
            const t = (elapsedMs / 1000) % routine.period;
            const cue = routine.cues.find(({ start, end }) => start <= t && t < end);
            if (cue) {
                sample(seatId === 12 ? cue.high : cue.normal, (t - cue.start) * cue.rate);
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

        return { root, mesh, pose, sit, duration, greet, atDesk, work, pace: pace[name] };
    };
}
