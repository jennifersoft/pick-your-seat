import { MathUtils, Quaternion, Vector3, type Object3D, type Skeleton } from 'three';
import { endZ } from './layout';

const lift = (phase: number) => Math.sin(Math.PI * phase) ** 2;

// The seat clips share a standing first frame, facing +Z in rig space. Use its
// actual joint lengths and hand / shoe orientations to join the walk precisely.
export function createEntranceStep(skeleton: Skeleton) {
    const rotations = new Map<Quaternion, Quaternion>();
    function joint(name: string) {
        const bone = skeleton.getBoneByName(name)!;
        rotations.set(bone.quaternion, bone.quaternion.clone());
        return bone;
    }
    const pelvis = skeleton.getBoneByName('Pelvis')!.position;
    const standing = pelvis.clone();
    const chest = joint('Chest');
    let applied = false;

    // Solve each two-bone chain in its parent's frame. The rest bend selects
    // the forward knee or backward elbow without imposing a twist on the limb.
    function chain(start: string, middle: string, end: string) {
        const a = joint(start);
        const b = joint(middle);
        const c = joint(end);
        const upper = a.quaternion.clone();
        const lower = upper.clone().multiply(b.quaternion);
        const tip = lower.clone().multiply(c.quaternion);
        const u = b.position.clone().applyQuaternion(upper);
        const v = c.position.clone().applyQuaternion(lower);
        const rest = u.clone().add(v);
        const pole = u
            .clone()
            .addScaledVector(rest, -u.dot(rest) / rest.lengthSq())
            .normalize();
        const u2 = u.lengthSq();
        const v2 = v.lengthSq();
        u.normalize();
        v.normalize();
        const axis = new Vector3();
        const bend = new Vector3();
        const rotation = new Quaternion();
        function solve(target: Vector3) {
            const length = target.length();
            const along = (u2 - v2 + length * length) / (2 * length);
            axis.copy(target).normalize();
            bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
            bend.multiplyScalar(Math.sqrt(Math.max(0, u2 - along * along))).addScaledVector(
                axis,
                along
            );
            axis.subVectors(target, bend).normalize();
            a.quaternion.setFromUnitVectors(u, bend.normalize()).multiply(upper);
            rotation.setFromUnitVectors(v, axis).multiply(lower);
            b.quaternion.copy(a.quaternion).invert().multiply(rotation);
            c.quaternion.copy(rotation).invert().multiply(tip);
        }
        return { rest, solve };
    }
    const left = chain('ThighL', 'ShinL', 'ShoeL');
    const right = chain('ThighR', 'ShinR', 'ShoeR');
    const armL = chain('ArmL', 'ForearmL', 'HandL');
    const armR = chain('ArmR', 'ForearmR', 'HandR');
    const across = new Vector3(1, 0, 0);
    const target = new Vector3();

    function play(root: Object3D, t: number, beat: number) {
        t = MathUtils.clamp(t, 0, 1);
        const distance = root.position.z + endZ + 0.55;
        // Finish with forward velocity as the first baked stride starts.
        const travel = t * t * (2 - t);
        root.position.z -= distance * (1 - travel);
        if (t === 0 || t === 1) return;
        applied = true;
        // Transfer weight at mid-distance. Land on the supporting foot of the
        // baked clip so the same shoe never takes two steps in succession.
        const first = MathUtils.clamp((t - 0.05) / 0.54, 0, 1);
        const second = MathUtils.clamp((t - 0.59) / 0.41, 0, 1);
        const leftPhase = beat % 2 ? second : first;
        const rightPhase = beat % 2 ? first : second;
        const sway = 0.022 * (lift(rightPhase) - lift(leftPhase));
        const dip = 0.11 * lift(travel);
        pelvis.x += sway;
        pelvis.y -= dip;
        function step(leg: typeof left, phase: number) {
            const stride = MathUtils.smoothstep(phase, 0, 1);
            target.set(-sway, dip + 0.09 * lift(phase), distance * (stride - travel));
            leg.solve(target.add(leg.rest));
            return stride;
        }
        const leftStride = step(left, leftPhase);
        const rightStride = step(right, rightPhase);
        const swing = 0.31 * (leftStride - rightStride);
        chest.rotateY(0.18 * swing);
        chest.rotateX(0.13 * Math.abs(swing));
        armL.solve(target.copy(armL.rest).applyAxisAngle(across, swing));
        armR.solve(target.copy(armR.rest).applyAxisAngle(across, -swing));
    }

    function restore() {
        if (!applied) return;
        pelvis.copy(standing);
        for (const [rotation, saved] of rotations) rotation.copy(saved);
        applied = false;
    }

    return { play, restore };
}
