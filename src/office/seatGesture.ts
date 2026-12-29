import { Euler, MathUtils, Quaternion, Vector3, type Skeleton } from 'three';
import { EVENT_CARD, type Card } from '@/components/types';
import { deskLift } from './seatTiming';

const { smoothstep } = MathUtils;

// The rig faces +Z, with the left hand on +X. Work in its own coordinates so
// a gesture can be mirrored across an aisle without changing any bone lengths.
export function createSeatGesture(skeleton: Skeleton) {
    const changed = new Map<Quaternion, Quaternion>();
    function joint(name: string) {
        const bone = skeleton.getBoneByName(name)!;
        changed.set(bone.quaternion, bone.quaternion.clone());
        return bone;
    }
    const head = joint('Head');
    const chest = skeleton.getBoneByName('Chest')!.quaternion;
    function limbs(side: 'L' | 'R') {
        return {
            arm: joint('Arm' + side).quaternion,
            elbow: joint('Forearm' + side).quaternion,
            wrist: joint('Hand' + side).quaternion,
            thigh: joint('Thigh' + side),
            knee: joint('Shin' + side),
            foot: joint('Shoe' + side)
        };
    }
    const left = limbs('L');
    const right = limbs('R');
    let applied = false;

    function restore() {
        if (!applied) return;
        for (const [rotation, original] of changed) rotation.copy(original);
        applied = false;
    }

    const upper = new Quaternion();
    const lower = new Quaternion();
    const palm = new Quaternion();
    const from = new Vector3();
    const to = new Vector3();
    const turn = new Quaternion();
    const angles = new Euler(0, 0, 0, 'YXZ');

    // Swing the upper arm and forearm in independent arcs, keeping the elbow
    // outside the cheek. The bind axis from each joint to the next is +Y.
    function swing(q: Quaternion, x: number, y: number, z: number, amount: number) {
        from.set(0, 1, 0).applyQuaternion(q);
        turn.setFromUnitVectors(from, to.set(x, y, z).normalize()).multiply(q);
        q.slerp(turn, amount);
    }

    function reach(side: number, shade: number, lift: number) {
        const { arm, elbow, wrist } = side === 1 ? left : right;
        upper.multiplyQuaternions(chest, arm);
        lower.multiplyQuaternions(upper, elbow);
        palm.multiplyQuaternions(lower, wrist);
        if (shade) {
            swing(upper, side * 0.145, 0.119, 0.225, shade);
            swing(lower, -side * 0.132, 0.182, 0.083, shade);
            // Lay the fingers across the brow, with the palm tilted down.
            turn.setFromEuler(angles.set(0.52, side * 0.4, side * 1.47));
            palm.slerp(turn, shade);
        } else {
            // The high desk moves vertically. Pivot at the shoulder and let
            // the wrists counter-rotate to keep the palms level with the keys.
            turn.setFromAxisAngle(from.set(1, 0, 0), -lift * 2.2);
            upper.premultiply(turn);
            lower.premultiply(turn);
        }
        arm.multiplyQuaternions(turn.copy(chest).invert(), upper);
        elbow.multiplyQuaternions(upper.invert(), lower);
        wrist.multiplyQuaternions(lower.invert(), palm);
    }

    function liftFoot(leg: typeof left, amount: number) {
        // Draw the heel back under the knee to clear the underside of the desk.
        leg.thigh.rotateX(-0.225 * amount);
        leg.knee.rotateX(0.66 * amount);
        leg.foot.rotateX(-0.55 * amount);
    }

    function play(card: Card, facing: number, t: number) {
        for (const [rotation, original] of changed) original.copy(rotation);
        applied = true;
        const look = smoothstep(t, 0.06, 0.31) * (1 - smoothstep(t, 0.74, 0.97));
        switch (card) {
            case EVENT_CARD.SUN: {
                const shade = smoothstep(t, 0.12, 0.36) * (1 - smoothstep(t, 0.7, 0.94));
                head.rotateY(facing * 0.4 * look);
                head.rotateX((-0.07 + 0.05 * Math.sin(t * Math.PI * 2)) * look);
                if (shade) reach(facing, shade, 0);
                break;
            }
            case EVENT_CARD.WATER: {
                head.rotateY(0.94 * look);
                head.rotateX(0.54 * look);
                const first = smoothstep(t, 0.235, 0.36) * (1 - smoothstep(t, 0.64, 0.83));
                const second = smoothstep(t, 0.34, 0.49) * (1 - smoothstep(t, 0.73, 0.9));
                liftFoot(left, first);
                liftFoot(right, second * 0.88);
                break;
            }
            case EVENT_CARD.CENTER: {
                const lift = deskLift(t);
                head.rotateX(0.23 * look - 1.3 * lift);
                reach(1, 0, lift);
                reach(-1, 0, lift);
                break;
            }
            case EVENT_CARD.TREE:
                head.rotateY(-1.17 * look);
                head.rotateX(-0.13 * look);
                break;
            case EVENT_CARD.SEASON:
                head.rotateY(-facing * 1.12 * look);
                head.rotateX(-0.21 * look);
                break;
        }
    }

    return { play, restore };
}
