import { MathUtils, Vector3, type Group, type Mesh, type Scene } from 'three';
import type { MemberName } from '@/components/types';
import { createHead, dressTorso, outfit } from './appearance';
import { group, type ShapeKit } from './model';
import type { WalkPose } from './walk';

const up = new Vector3(0, 1, 0);
const stride = 2.01; // metres per full left/right cycle
const legLength = 0.441; // hip to knee and knee to ankle
const { lerp, smoothstep, clamp } = MathUtils;

// Orient the mesh's long axis between two moving joints. Rounded trouser legs
// overlap slightly at the joints, while sleeves end at the elbow.
function link(mesh: Mesh, leg = false) {
    const axis = new Vector3();
    return (from: Vector3, to: Vector3) => {
        axis.subVectors(to, from);
        const length = axis.length();
        mesh.position.copy(from).lerp(to, 0.5);
        mesh.quaternion.setFromUnitVectors(up, axis.normalize());
        mesh.scale.y = leg ? (length + 0.095) / 0.435 : length;
    };
}

function createSide(root: Group, kit: ShapeKit, colors: ReturnType<typeof outfit>, side: number) {
    const { oval, box, cylinder } = kit;
    const { shoes, pants, sleeve, forearm, skin } = colors;
    const foot = group(root);
    box(foot, shoes, 0, 0.043, -0.047, 0.162, 0.118, 0.286, 0.049);
    box(foot, 0xece6d9, 0, 0.001, -0.046, 0.166, 0.038, 0.289, 0.017);
    const shade = group(root);
    kit.contact(shade, 0, -0.04, 0.43, 0.52, 0.012);

    const knee = oval(root, pants, 0, 0, 0, 0.079, 0.08, 0.079);
    const leg = (r: number) =>
        link(box(root, pants, 0, 0, 0, 2 * r, 0.435, 1.94 * r, 0.72 * r), true);
    const thigh = leg(0.085);
    const calf = leg(0.074);
    const shoulder = oval(root, sleeve, 0, 0, 0, 0.088, 0.09, 0.095);
    const elbow = oval(root, sleeve, 0, 0, 0, 0.066, 0.066, 0.066);
    const hand = oval(root, skin, 0, 0, 0, 0.068, 0.067, 0.084);
    const upper = link(cylinder(root, sleeve, 0, 0, 0, 0.076, 1));
    const lower = link(cylinder(root, forearm, 0, 0, 0, 0.055, 1));

    const hip = new Vector3(side * 0.101, 0, 0);
    const ankle = new Vector3();
    const axis = new Vector3();
    const bend = new Vector3();
    const rest = new Vector3();

    function moveLeg(height: number, cycle: number, pose: WalkPose) {
        const { strength, turn, settle, step, lateral } = pose;
        // During stance the foot moves backwards by the distance travelled.
        // During swing it clears the floor and comes forward for the next step.
        const f = (cycle + (side === 1 ? 0.5 : 0) + 0.17) % 1;
        const air = clamp((f - 0.34) / 0.66, 0, 1);
        const reach =
            f < 0.34
                ? (f - 0.17) * stride
                : stride * 0.17 * (1 - 2 * smoothstep(air, 0, 1)) +
                  0.112 * Math.sin(2 * Math.PI * air);
        const lift = Math.sin(Math.PI * air) ** 2 * strength;
        // Take the last step sideways, leading with the foot nearest the chair.
        const lead = Math.sign(lateral) === side;
        const slide = smoothstep(step, lead ? 0 : 0.22, lead ? 0.78 : 1);
        hip.y = height;
        ankle.set(
            side * (0.11 + 0.022 * turn) + lateral * (slide - step),
            0.078 +
                0.21 * lift * (1 + 0.39 * Math.cos(Math.PI * air)) +
                0.102 * Math.sin(Math.PI * slide),
            reach * strength - 0.375 * settle - 0.135 * turn
        );
        placeLeg(lift, -0.63 * lift * (1 - air), settle);
    }

    function placeLeg(lift: number, pitch: number, settle: number) {
        // Solve the isosceles hip–knee–ankle triangle, bending towards local -Z.
        axis.subVectors(ankle, hip);
        bend.set(0, -axis.z, axis.y).normalize();
        const offset = Math.sqrt(Math.max(0, legLength ** 2 - axis.lengthSq() / 4));
        knee.position.copy(hip).lerp(ankle, 0.5).addScaledVector(bend, offset);
        thigh(hip, knee.position);
        calf(knee.position, ankle);
        foot.rotation.x = pitch;
        foot.position.copy(ankle);
        foot.position.y -= 0.055 + 0.19 * Math.sin(foot.rotation.x);
        shade.position.set(ankle.x, 0, ankle.z);
        shade.scale.setScalar((1 - lift * 0.55) * (1 - 0.58 * settle));
    }

    function placeShoulder(torso: Group) {
        return shoulder.position
            .set(side * 0.19, 0.43, -0.015)
            .applyEuler(torso.rotation)
            .add(torso.position);
    }

    function moveArm(torso: Group, phase: number, pose: WalkPose, wrist: number) {
        const swing = -Math.sin(phase + 0.23) * side * pose.strength;
        const a = placeShoulder(torso);
        const b = elbow.position.set(
            side * 0.248,
            a.y - 0.259 + 0.049 * Math.abs(swing),
            a.z - 0.172 * swing + 0.055
        );
        const c = hand.position.set(
            side * 0.236,
            b.y - 0.172 + 0.134 * swing,
            b.z - 0.193 - 0.085 * swing
        );
        const ease = smoothstep(pose.settle, 0, 0.81);
        b.lerp(rest.set(side * 0.248, wrist + 0.008, -0.205), ease);
        c.lerp(rest.set(side * 0.138, wrist, -0.624), ease);
        c.y += 0.04 * Math.sin(Math.PI * ease);
        hand.scale.y = lerp(0.067, 0.046, ease);
        upper(a, b);
        lower(b, c);
    }

    function stand(torso: Group, height: number, waving: boolean, swing: number) {
        hip.y = height;
        ankle.set(side * 0.137, 0.078, side * 0.065);
        foot.rotation.y = -side * 0.13;
        placeLeg(0, 0, 0);
        const a = placeShoulder(torso);
        const b = elbow.position;
        const c = hand.position;
        if (side === 1 && waving) {
            // Pivot the forearm about the raised elbow, keeping the hand clear of the face.
            const angle = 0.1 + 0.42 * swing;
            b.set(a.x + 0.253, a.y + 0.012 + 0.015 * swing, a.z - 0.102);
            c.set(b.x + 0.26 * Math.sin(angle), b.y + 0.26 * Math.cos(angle), b.z - 0.075);
            hand.rotation.z = -angle;
            hand.scale.set(0.061, 0.088, 0.051);
        } else {
            b.set(a.x + side * 0.087, a.y - 0.265, a.z + 0.033);
            c.set(side * 0.268, b.y - 0.248, b.z - 0.114);
            hand.rotation.z = 0;
            hand.scale.set(0.068, 0.067, 0.084);
        }
        upper(a, b);
        lower(b, c);
    }
    return { moveLeg, moveArm, stand };
}

// Keep the joints live until the final pose. The viewer can then batch this
// same figure with kit.bake, including when a player skips the whole walk.
export function createOccupant(scene: Scene, kit: ShapeKit, name: MemberName) {
    const root = group(scene);
    const torso = group(root);
    const colors = outfit(name);
    const shadow = group(root);
    kit.contact(shadow, 0, 0, 1.17, 0.88, 0.009);
    const hips = kit.box(root, colors.pants, 0, 0, 0, 0.374, 0.19, 0.25, 0.075);
    kit.box(torso, colors.shirt, 0, 0.257, 0, 0.419, 0.535, 0.298, 0.106);
    kit.cylinder(torso, colors.skin, 0, 0.525, 0, 0.099, 0.18);
    dressTorso(torso, kit, name);
    const head = createHead(torso, kit, name);
    const sides = [-1, 1].map((side) => createSide(root, kit, colors, side));
    // Use the office's static shadow map and move only the soft contact shadows.
    root.traverse((part) => {
        part.receiveShadow = true;
    });

    function pose(state: WalkPose, seatId: number) {
        const { position, yaw, distance, strength, settle, headYaw } = state;
        const cycle = distance / stride;
        const phase = Math.PI * 2 * cycle;
        const bob = 0.037 * Math.cos(phase * 2) * strength;
        const height = lerp(0.908 - bob, 0.605, settle);
        root.position.copy(position);
        root.rotation.y = yaw;
        shadow.scale.setScalar(1 - settle * 0.45);
        torso.position.set(0, height - 0.015, -0.027 * settle);
        hips.position.y = height - 0.006;
        torso.rotation.set(
            -0.14 * (strength + settle) - 0.2 * Math.sin(Math.PI * settle),
            Math.sin(phase + 0.5) * 0.13 * strength,
            0.028 * Math.sin(phase) * strength
        );
        head.rotation.set(0.128 + 0.12 * strength + 0.04 * settle, headYaw, 0);
        for (const side of sides) {
            side.moveLeg(height, cycle, state);
            side.moveArm(torso, phase, state, seatId === 12 ? 0.887 : 0.842);
        }
    }
    // Portraits use the same body and clothes, viewed from a fixed three-quarter angle.
    function greet(waving: boolean, seconds: number) {
        const swing = Math.sin(seconds * 8);
        const sway = waving ? Math.sin(seconds * 4) : 0;
        const height = 0.94;
        root.rotation.y = -0.32;
        torso.position.y = height - 0.015;
        hips.position.y = height - 0.006;
        torso.rotation.set(-0.03, 0.03 * sway, waving ? -0.045 + 0.022 * sway : 0.018);
        head.rotation.set(0.11 + 0.027 * sway, 0.18, 0.055 - 0.033 * sway);
        for (const side of sides) side.stand(torso, height, waving, swing);
    }
    return { root, pose, greet };
}
