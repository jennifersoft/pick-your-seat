import { Vector3, type Scene } from 'three';
import type { MemberName } from '@/components/types';
import type { Seat } from './layout';
import { group, type Kit } from './model';

// Match the walking illustrations in public/animate.
const shirts: Record<MemberName, number> = {
    aaron: 0xfaf8f4,
    aiden: 0x74e0c1,
    albert: 0x633ca0,
    alvin: 0xa4b2d3,
    arnold: 0x4d6059,
    chalse: 0x5dc9a8,
    david: 0x18161c,
    kevin: 0x9a9a99,
    potato: 0x3e2967,
    ryan: 0x4d6059,
    sam: 0xfcc31e,
    taylor: 0xea5041,
    yoha: 0x5280dd
};

export function sit(scene: Scene, kit: Kit, seat: Seat, name: MemberName) {
    // The unrotated figure looks towards -Z. Hands rest on the keyboard edge.
    const body = group(scene, seat.chair[0], 0, seat.chair[1], seat.facing < 0 ? 0 : Math.PI);
    const { box, oval, rod } = kit;
    const top = shirts[name],
        skin = 0xffd6bf,
        hair = 0x34234d;
    const pants = name === 'david' ? 0x777871 : 0x44365f;
    const wrist = seat.id === 12 ? 0.85 : 0.81;
    box(body, top, 0, 0.84, -0.046, 0.39, 0.54, 0.28, 0.105).rotation.x = -0.13;
    for (const side of [-1, 1]) {
        const hip = side * 0.11;
        box(body, pants, hip, 0.59, -0.16, 0.175, 0.16, 0.53, 0.07);
        box(body, pants, hip, 0.355, -0.37, 0.148, 0.47, 0.15, 0.055);
        box(body, hair, hip, 0.081, -0.43, 0.155, 0.126, 0.27, 0.048);
        const shoulder = new Vector3(side * 0.174, 1.011, -0.081);
        const elbow = new Vector3(side * 0.246, wrist, -0.22);
        const hand = new Vector3(side * 0.136, wrist, -0.606);
        oval(body, top, shoulder.x, shoulder.y, shoulder.z, 0.079, 0.085, 0.09);
        rod(body, top, shoulder, elbow, 0.076);
        rod(body, top, elbow, hand, 0.061);
        oval(body, skin, hand.x, wrist, -0.635, 0.068, 0.048, 0.087);
    }
    const head = group(body, 0, 1.26, -0.122);
    oval(head, skin, 0, 0, 0, 0.182, 0.219, 0.18);
    if (name === 'potato') {
        oval(head, 0xfcc31e, 0, 0.036, 0.035, 0.26, 0.246, 0.196);
        oval(head, 0x2d963a, 0.098, 0.274, 0, 0.091, 0.033, 0.04).rotation.z = 0.48;
    } else {
        oval(head, hair, 0, 0.093, 0.03, 0.204, 0.164, 0.19);
        oval(head, hair, -0.064, 0.14, -0.116, 0.144, 0.071, 0.073).rotation.z = 0.17;
        if (name === 'yoha') box(head, hair, 0, -0.058, 0.118, 0.37, 0.43, 0.146, 0.072);
        if (name === 'ryan') {
            oval(head, 0xa4b2d3, 0, 0.174, 0, 0.217, 0.131, 0.202);
            oval(head, 0xa4b2d3, 0, 0.164, -0.157, 0.192, 0.023, 0.167);
        }
    }
    for (const side of [-1, 1]) {
        oval(head, skin, 0.17 * side, -0.015, 0, 0.034, 0.057, 0.032);
        if (name === 'alvin' || name === 'potato' || name === 'taylor') {
            oval(head, hair, side * 0.079, 0, -0.17, 0.073, 0.069, 0.018);
            oval(head, skin, side * 0.079, 0, -0.176, 0.061, 0.057, 0.018);
        }
        oval(head, hair, side * 0.074, 0, -0.19, 0.012, 0.019, 0.011);
    }
    kit.bake(body);
}
