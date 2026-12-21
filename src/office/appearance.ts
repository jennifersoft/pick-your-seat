import type { Group } from 'three';
import type { MemberName } from '@/components/types';
import { group, type ShapeKit } from './model';

const skin = 0xffceb2;
const ink = 0x211a31;
const hair = 0x322647;
const denim = 0x3e2967;
const gold = 0xfcc31e;
const periwinkle = 0xa4b2d3;
const sides = [-1, 1];

// Match public/animate. In short sleeves the lower arm uses the skin colour.
interface Clothes {
    shirt: number;
    sleeve?: number;
    forearm?: number;
    pants?: number;
}

const clothes: Record<MemberName, Clothes> = {
    aaron: { shirt: 0xfaf8f4 },
    aiden: { shirt: 0x74e0c1, forearm: skin },
    albert: { shirt: 0x633ca0, pants: 0x5b6d5b },
    alvin: { shirt: periwinkle },
    arnold: { shirt: 0x4d6059 },
    chalse: { shirt: 0x5dc9a8, sleeve: 0x74e0c1 },
    david: { shirt: 0x231f29, sleeve: 0x2a2635, forearm: skin, pants: 0x757770 },
    kevin: { shirt: 0x9a9a99 },
    potato: { shirt: denim, pants: 0x42568e },
    ryan: { shirt: 0x4d6059 },
    sam: { shirt: gold },
    taylor: { shirt: 0xea5041, forearm: skin },
    yoha: { shirt: 0x5280dd, forearm: periwinkle }
};

export function outfit(name: MemberName) {
    const { shirt, sleeve = shirt, forearm = sleeve, pants = denim } = clothes[name];
    return { shirt, sleeve, forearm, pants, shoes: ink, skin };
}

export function dressTorso(torso: Group, kit: ShapeKit, name: MemberName) {
    const { box, oval, ring } = kit;
    const trim = name === 'taylor' ? gold : name === 'david' ? 0x373441 : clothes[name].shirt;
    oval(torso, trim, 0, 0.503, 0, 0.141, 0.054, 0.117);
    switch (name) {
        case 'aaron':
        case 'kevin':
        case 'arnold': {
            const collar = name === 'aaron' ? 0xe5e1dc : name === 'kevin' ? 0xffffff : 0x2e423a;
            for (const s of sides) {
                box(
                    torso,
                    collar,
                    s * 0.063,
                    0.448,
                    -0.129,
                    0.118,
                    0.069,
                    0.031,
                    0.014
                ).rotation.z = -s * 0.56;
            }
            if (name !== 'kevin') box(torso, collar, 0, 0.263, -0.149, 0.009, 0.337, 0.007);
            if (name === 'arnold') box(torso, collar, -0.085, 0.324, -0.148, 0.08, 0.083, 0.01);
            break;
        }
        case 'aiden':
            for (const s of sides)
                oval(torso, 0xffffff, s * 0.046, 0.33, -0.15, 0.012, 0.018, 0.008);
            ring(torso, 0xffffff, 0, 0.285, -0.147, 0.067).rotation.x = 0.16;
            break;
        case 'alvin':
            oval(torso, 0x899bc0, 0, 0.454, 0.098, 0.193, 0.12, 0.119);
            for (const s of sides) {
                kit.cylinder(torso, 0xffffff, s * 0.066, 0.386, -0.15, 0.008, 0.138);
            }
            break;
        case 'chalse':
            oval(torso, 0xffffff, 0, 0.406, -0.131, 0.066, 0.132, 0.022);
            for (const s of sides) {
                for (const y of [0.195, 0.28, 0.365]) {
                    box(torso, 0x74e0c1, s * 0.096, y, -0.149, 0.071, 0.023, 0.008);
                }
            }
            break;
        case 'potato':
            for (const s of sides) {
                oval(torso, 0x3eb750, s * 0.02, 0.296, -0.15, 0.031, 0.014, 0.008).rotation.z =
                    s * 0.63;
            }
            break;
        case 'yoha':
        case 'ryan':
            ring(torso, name === 'ryan' ? periwinkle : 0xffffff, 0, 0.288, -0.153, 0.085);
            break;
        case 'sam':
            for (const s of sides) {
                for (const y of [0.18, 0.334]) {
                    oval(torso, 0xf6a723, s * 0.08, y, -0.149, 0.036, 0.036, 0.009);
                }
            }
            break;
        case 'taylor':
            box(torso, 0xffffff, 0, 0.273, -0.15, 0.037, 0.138, 0.009);
            box(torso, 0xffffff, 0, 0.344, -0.15, 0.149, 0.037, 0.009);
            break;
    }
}

function hairstyle(head: Group, kit: ShapeKit, name: MemberName) {
    const { oval } = kit;
    if (name === 'potato') {
        // The golden hood wraps around the face, leaving the glasses in front.
        oval(head, gold, 0, 0.032, 0.067, 0.295, 0.283, 0.245);
        for (const s of sides) {
            oval(head, 0xd6952d, s * 0.17, 0.211, -0.059, 0.022, 0.022, 0.022);
            oval(head, 0xd6952d, s * 0.245, -0.048, -0.048, 0.023, 0.023, 0.023);
            oval(
                head,
                s < 0 ? 0x2d963a : 0x3eb750,
                -0.101 + 0.062 * s,
                0.317,
                0.046,
                0.093,
                0.032,
                0.055
            ).rotation.z = s * 0.55;
        }
        return;
    }
    oval(head, hair, 0, 0.096, 0.035, 0.247, 0.191, 0.239);
    oval(head, hair, 0, 0.012, 0.106, 0.215, 0.15, 0.141);
    for (const s of sides) oval(head, hair, s * 0.202, 0.049, -0.024, 0.032, 0.089, 0.093);

    switch (name) {
        case 'ryan':
            oval(head, periwinkle, 0, 0.152, 0.015, 0.263, 0.177, 0.257);
            oval(head, periwinkle, 0, 0.117, -0.21, 0.216, 0.027, 0.187);
            oval(head, 0x788cb4, 0, 0.326, 0.015, 0.031, 0.017, 0.031);
            break;
        case 'yoha':
            oval(head, hair, 0, -0.08, 0.125, 0.237, 0.301, 0.149);
            for (const s of sides) {
                oval(head, hair, s * 0.207, -0.063, -0.002, 0.053, 0.261, 0.117);
            }
            oval(head, hair, -0.135, 0.135, -0.115, 0.135, 0.065, 0.1).rotation.z = 0.78;
            break;
        case 'albert':
        case 'sam':
            oval(head, hair, 0, 0.173, -0.108, 0.191, 0.078, 0.112);
            oval(head, hair, name === 'albert' ? -0.115 : 0.115, 0.224, -0.127, 0.112, 0.103, 0.11);
            break;
        case 'taylor':
            for (let i = -2; i <= 2; i++) {
                oval(head, hair, i * 0.093, 0.215 - i * i * 0.021, -0.086, 0.086, 0.099, 0.118);
            }
            break;
        case 'chalse':
            oval(head, hair, -0.016, 0.177, -0.119, 0.234, 0.118, 0.118).rotation.z = -0.16;
            break;
        case 'aiden':
            oval(head, hair, 0, 0.173, -0.123, 0.22, 0.09, 0.094).rotation.z = -0.09;
            break;
        case 'arnold':
            oval(head, hair, -0.044, 0.164, -0.112, 0.214, 0.115, 0.127).rotation.z = 0.46;
            oval(head, 0x674e99, 0.148, 0.158, -0.13, 0.07, 0.063, 0.061);
            break;
        case 'alvin':
        case 'kevin':
        case 'aaron':
            for (const s of sides) {
                const slope = name === 'kevin' ? 0.64 : 0.36;
                oval(head, hair, s * 0.104, 0.141, -0.128, 0.147, 0.082, 0.098).rotation.z =
                    -s * slope;
            }
            break;
        case 'david':
            oval(head, hair, -0.074, 0.157, -0.123, 0.172, 0.084, 0.111).rotation.z = 0.31;
            oval(head, hair, 0.115, 0.144, -0.126, 0.112, 0.072, 0.091).rotation.z = -0.46;
            break;
    }
}

export function createHead(torso: Group, kit: ShapeKit, name: MemberName) {
    const head = group(torso, 0, 0.703, -0.007);
    const { oval, box, ring } = kit;
    const glasses = name === 'alvin' || name === 'potato' || name === 'taylor';
    oval(head, skin, 0, 0, 0, 0.217, 0.233, 0.21);
    hairstyle(head, kit, name);
    oval(head, 0xf6aa8e, 0, -0.031, -0.206, 0.019, 0.02, 0.014);
    for (const s of sides) {
        if (name !== 'potato') oval(head, skin, s * 0.216, -0.018, 0.003, 0.038, 0.051, 0.039);
        oval(head, ink, s * 0.084, 0.002, -0.199, 0.017, 0.026, 0.014);
        oval(head, 0xffffff, s * 0.081, 0.013, -0.21, 0.005, 0.007, 0.004);
        oval(head, hair, s * 0.09, 0.056, -0.19, 0.038, 0.01, 0.009).rotation.z = -s * 0.14;
        oval(head, 0xfaac9c, s * 0.127, -0.045, -0.166, 0.035, 0.017, 0.008).rotation.y = -s * 0.56;
        oval(head, 0x9b5146, 0.018 * s, -0.087, -0.197, 0.023, 0.006, 0.006).rotation.z = s * 0.2;
        if (glasses) {
            const rim = ring(head, ink, s * 0.093, 0.003, -0.211, 0.078);
            rim.rotation.y = -s * 0.25;
            if (name !== 'potato') rim.scale.y *= 0.74;
            box(head, ink, s * 0.193, 0.01, -0.095, 0.012, 0.012, 0.207).rotation.y = s * 0.23;
        }
        if (name === 'albert') {
            oval(head, hair, s * 0.032, -0.062, -0.204, 0.043, 0.017, 0.019).rotation.z = -s * 0.28;
        }
    }
    if (glasses) box(head, ink, 0, 0.009, -0.23, 0.045, 0.012, 0.012);
    if (name === 'albert') oval(head, hair, 0, -0.153, -0.16, 0.051, 0.048, 0.028);
    return head;
}
