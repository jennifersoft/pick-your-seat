import { Group } from 'three';
import type { MemberName } from '@/components/types';
import { deskProfiles } from './deskProfiles';
import { black, frame, group, steel, white, type Kit } from './model';

function dogCorner(kit: Kit, floor: Group, side: number) {
    const { box, cylinder, oval, ring } = kit;
    const bed = group(floor, side * 0.72, 0, 0.935);
    box(bed, 0x34343a, 0, 0.046, 0, 0.48, 0.092, 0.35, 0.043);
    // The quilted insert sits just below the padded bolsters.
    for (const s of [-1, 1]) {
        box(bed, 0x66666e, 0, 0.093, s * 0.143, 0.468, 0.079, 0.063, 0.031);
        box(bed, 0x66666e, s * 0.205, 0.093, 0, 0.066, 0.079, 0.282, 0.031);
    }
    for (let i = -1; i <= 1; i++) {
        for (const z of [-0.057, 0.057])
            box(bed, 0xa4a5ab, i * 0.116, 0.097, z, 0.118, 0.041, 0.118, 0.019);
    }
    const bone = group(bed, -0.056, 0.14, 0, 0.42);
    cylinder(bone, white, 0, 0, 0, 0.016, 0.122).rotation.z = Math.PI / 2;
    for (const x of [-0.06, 0.06])
        for (const z of [-0.017, 0.017]) oval(bone, white, x, 0, z, 0.023, 0.023, 0.023);
    oval(bed, 0xb4d944, 0.104, 0.153, 0.036, 0.037, 0.037, 0.037);
    ring(bed, white, 0.104, 0.153, 0.036, 0.036).rotation.y = 0.82;

    const tray = group(floor, side * 0.72, 0, 1.24);
    box(tray, black, 0, 0.061, 0, 0.39, 0.029, 0.15, 0.012);
    for (const s of [-1, 1]) {
        box(tray, black, 0.177 * s, 0.027, 0, 0.019, 0.054, 0.141);
        const x = s * 0.091;
        cylinder(tray, 0x36999a, x, 0.077, 0, 0.068, 0.035);
        ring(tray, 0x7ee1da, x, 0.096, 0, 0.066).rotation.x = Math.PI / 2;
        cylinder(tray, 0xb3ebe4, x, 0.095, 0, 0.057, 0.002);
    }

    const gate = group(floor, side * 0.983, 0, 1.041);
    for (const y of [0.023, 0.55]) box(gate, white, 0, y, 0, 0.03, 0.038, 0.56);
    for (let i = -4; i <= 4; i++)
        cylinder(gate, white, 0, 0.274, 0.067 * i, Math.abs(i) === 4 ? 0.014 : 0.008, 0.548);
}

function tower(kit: Kit, floor: Group, side: number) {
    const { box, cylinder, ring } = kit;
    const pc = group(floor, side * 0.72, 0, 1.035, (-side * Math.PI) / 2);
    box(pc, 0x16171c, 0, 0.253, 0, 0.413, 0.506, 0.238, 0.018);
    box(pc, 0x30343c, 0, 0.25, 0.121, 0.383, 0.456, 0.005);
    for (const x of [-0.094, 0.094]) {
        cylinder(pc, black, x, 0.322, 0.127, 0.084, 0.009).rotation.x = Math.PI / 2;
        ring(pc, 0x525766, x, 0.322, 0.133, 0.074);
        for (let i = 0; i < 4; i++)
            box(pc, 0x414652, x, 0.322, 0.132, 0.136, 0.021, 0.003).rotation.z = (i * Math.PI) / 4;
        cylinder(pc, black, x, 0.322, 0.135, 0.025, 0.009).rotation.x = Math.PI / 2;
    }
    for (let j = 0; j < 8; j++) box(pc, black, 0, 0.077 + 0.012 * j, 0.126, 0.323, 0.005, 0.006);
    box(pc, 0x77bcff, 0.131, 0.454, 0.128, 0.032, 0.009, 0.005);
    for (let j = 0; j < 15; j++) box(pc, 0x34353a, -0.14 + j * 0.02, 0.506, 0, 0.011, 0.002, 0.159);
}

function backpack(kit: Kit, floor: Group, side: number, name: MemberName) {
    const { box, cable } = kit;
    const colors: Partial<Record<MemberName, number>> = {
        aaron: 0x222127,
        arnold: 0x25324c,
        david: 0x706e76,
        taylor: 0xb3a282
    };
    const color = colors[name] ?? black;
    const bag = group(floor, side * 0.72, 0, 1.015, -side * 0.4);
    box(bag, color, 0, 0.208, 0, 0.31, 0.416, 0.175, 0.068);
    box(bag, color, 0, 0.141, 0.1, 0.262, 0.215, 0.084, 0.04);
    box(bag, black, 0, 0.194, 0.142, 0.207, 0.008, 0.005);
    box(bag, steel, 0.079, 0.184, 0.147, 0.009, 0.028, 0.004);
    box(bag, frame, 0, 0.292, 0.088, 0.054, 0.026, 0.004);
    cable(bag, black, 0.011, [
        [-0.058, 0.401, 0],
        [-0.038, 0.458, 0],
        [0.038, 0.458, 0],
        [0.058, 0.401, 0]
    ]);
    for (const s of [-1, 1]) {
        const strap = group(bag, s * 0.093, 0, -0.087);
        box(strap, black, 0, 0.216, 0, 0.046, 0.317, 0.043, 0.019).rotation.z = 0.181 * s;
    }
}

export function createFloorSetup(
    kit: Kit,
    name: MemberName,
    cabinetSide: number
): Group | undefined {
    const item = deskProfiles[name].floor;
    if (!item) return;
    // Keep the chair entrance free, whichever side the cabinet is on.
    const floor = new Group();
    if (item === 'dog') dogCorner(kit, floor, cabinetSide);
    else if (item === 'tower') tower(kit, floor, cabinetSide);
    else backpack(kit, floor, cabinetSide, name);
    kit.bake(floor);
    return floor;
}
