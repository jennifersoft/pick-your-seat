import type { Group } from 'three';
import { group, white, frame, steel, black, type Kit } from './model';
import { dividerX } from './layout';
import { plant } from './fixtures';
function bottle(kit: Kit, root: Group, x: number, y: number, z: number, inverted = false) {
    const { cylinder, oval } = kit;
    const jug = group(root, x, y, z);
    if (inverted) jug.rotation.x = Math.PI;
    cylinder(jug, 0x85abc9, 0, 0, 0, 0.143, 0.308);
    oval(jug, 0x9ebdd3, 0, 0.148, 0, 0.142, 0.074, 0.142);
    for (const h of [-0.139, -0.11, 0.029, 0.116, 0.14])
        cylinder(jug, 0x7298b9, 0, h, 0, 0.148, 0.015);
    cylinder(jug, 0x91b5c9, 0, 0.222, 0, 0.048, 0.057);
    cylinder(jug, 0x3d6d9c, 0, 0.249, 0, 0.055, 0.026);
    if (!inverted) kit.contact(jug, 0, 0, 0.397, 0.406, -0.152);
}

function storageCorner(kit: Kit, root: Group) {
    const { box, contact, cylinder, oval } = kit;
    const cupboard = group(root, 1.975, 0, 6.09, Math.PI);
    contact(cupboard, 0, 0, 2.14, 1.14);
    box(cupboard, 0x574231, 0, 0.422, 0, 1.52, 0.842, 0.525);
    box(cupboard, kit.beam, 0, 0.44, -0.264, 1.52, 0.812, 0.013);
    box(cupboard, black, 0, 0.85, 0, 1.56, 0.026, 0.54);
    box(cupboard, kit.oakTop, 0, 0.88, 0, 1.55, 0.038, 0.545);
    for (const [index, x] of [-0.57, -0.19, 0.19, 0.57].entries()) {
        box(cupboard, 0xd1ad71, x, 0.437, 0.269, 0.374, 0.788, 0.023);
        box(cupboard, steel, x, 0.779, 0.297, 0.15, 0.018, 0.033);
        if (index === 1) continue;
        // The three small flower-pot stickers on the cupboard doors.
        const sticker = group(cupboard, x, 0.54, 0.284);
        box(sticker, 0x80592b, 0, 0, 0, 0.119, 0.109, 0.002);
        box(sticker, 0xead5a4, 0, 0, 0.002, 0.106, 0.099, 0.002);
        box(sticker, 0x724723, 0, 0.059, 0.002, 0.148, 0.015, 0.002);
        box(sticker, 0x774619, 0, 0.083, 0, 0.006, 0.051, 0.003);
        for (const sign of [-1, 1])
            oval(sticker, black, sign * 0.028, 0, 0.005, 0.006, 0.008, 0.003);
        if (index === 0) {
            for (let j = 0; j < 5; j++) {
                const point = group(sticker, 0, 0.138, 0.003);
                point.rotation.z = j * Math.PI * 0.4;
                oval(point, 0xf9d547, 0, 0.014, 0, 0.019, 0.037, 0.002);
            }
        } else
            for (const sign of [-1, 1]) {
                oval(
                    sticker,
                    index === 2 ? 0x9abd56 : 0xe8abb5,
                    sign * 0.024,
                    0.129,
                    0.003,
                    0.036,
                    0.021,
                    0.003
                ).rotation.z = sign * (index === 2 ? 0.46 : 1.008);
            }
    }
    const counter = group(cupboard, 0, 0.9, 0);
    const humidifier = group(counter, -0.551, 0, 0.011);
    contact(humidifier, 0, 0, 0.404, 0.435);
    cylinder(humidifier, white, 0, 0.097, 0, 0.124, 0.193);
    cylinder(humidifier, black, 0, 0.108, 0.122, 0.034, 0.01).rotation.x = Math.PI / 2;
    cylinder(humidifier, steel, 0, 0.2, 0, 0.119, 0.019);
    cylinder(humidifier, 0xc5cbd6, 0, 0.282, 0, 0.115, 0.15);
    cylinder(humidifier, white, 0, 0.366, 0, 0.094, 0.022);
    cylinder(humidifier, 0xeff0ed, 0, 0.47, 0, 0.028, 0.208);
    box(counter, 0x976338, 0.24, 0.022, 0, 0.369, 0.032, 0.24, 0.015);
    for (const side of [-1, 1])
        box(counter, 0xac774e, 0.24, 0.041, side * 0.117, 0.369, 0.044, 0.009);
    box(counter, 0xa5b875, -0.223, 0.067, 0.035, 0.127, 0.131, 0.115);
    box(counter, white, -0.218, 0.117, 0.093, 0.093, 0.024, 0.003);
    cylinder(counter, 0x544627, -0.042, 0.126, 0.047, 0.047, 0.235);
    cylinder(counter, 0xdcb84c, -0.042, 0.125, 0.047, 0.048, 0.144);
    cylinder(counter, white, -0.042, 0.258, 0.047, 0.026, 0.052);
    for (let i = 0; i < 3; i++) {
        box(
            counter,
            0xf1ede3,
            0.551,
            0.018 + i * 0.028,
            0.036,
            0.202,
            0.039,
            0.222,
            0.019
        ).rotation.y = Math.sin(i) * 0.16;
        oval(
            counter,
            [0xd8c8b2, 0x90a957, 0xd6a454][i]!,
            0.131 + 0.09 * i,
            0.059,
            0.015,
            0.052,
            0.033,
            0.068
        );
    }

    const pet = group(root, 3.43, 0, 6.123);
    contact(pet, 0, 0, 1.5, 0.78);
    box(pet, 0x817e7a, 0, 0.076, 0, 0.666, 0.131, 0.413, 0.057);
    for (const side of [-1, 1]) {
        box(pet, 0x9a978f, side * 0.299, 0.155, 0, 0.122, 0.155, 0.42, 0.059);
        box(pet, 0x88847d, 0, 0.136, side * 0.169, 0.596, 0.106, 0.096, 0.046);
    }
    box(pet, 0x565969, 0.051, 0.174, 0.008, 0.365, 0.088, 0.295, 0.042).rotation.y = -0.176;
    const bowls = group(root, 4.721, 0, 6.153);
    box(bowls, black, 0, 0.068, 0, 0.529, 0.054, 0.233, 0.026);
    for (const x of [-0.134, 0.134]) {
        cylinder(bowls, black, x, 0.057, 0, 0.109, 0.114);
        cylinder(bowls, 0x64b4c0, x, 0.116, 0, 0.092, 0.006);
        kit.ring(bowls, 0x97d7d8, x, 0.124, 0, 0.089).rotation.x = Math.PI / 2;
    }
    // Open gate and folded screen parallel to the aisle, outside the walking path.
    const folded = group(root, 2.737, 0, 4.616, Math.PI / 2);
    for (const side of [-1, 1]) {
        box(folded, frame, side * 0.43, 0.038, 0, 0.052, 0.062, 0.228);
        box(folded, white, side * 0.43, 0.391, 0, 0.035, 0.734, 0.034);
        box(folded, white, 0, 0.392 + side * 0.332, 0, 0.91, 0.046, 0.044);
    }
    for (let j = 0; j < 11; j++)
        box(folded, frame, -0.38 + 0.076 * j, 0.39, 0, 0.018, 0.678, 0.018);
    for (let i = 0; i < 10; i++)
        box(
            folded,
            [0xc4aa9d, 0xebdfc3, 0x9f9772, 0xe0d2bd][i % 4]!,
            0,
            0.735 - i * 0.02,
            0.035,
            0.707,
            0.026,
            0.086
        );
}

export function rearDetails(kit: Kit, root: Group) {
    const { box, contact, cylinder } = kit;
    const copier = group(root, 0, 0, 4.22);
    contact(copier, 0, 0, 2.9, 1.18);
    box(copier, frame, 0, 0.37, 0, 2.26, 0.74, 0.568);
    for (let i = -2; i <= 2; i++) {
        box(copier, white, i * 0.451, 0.392, 0.283, 0.447, 0.666, 0.019);
        box(copier, steel, i * 0.451, 0.678, 0.301, 0.14, 0.012, 0.024);
    }
    box(copier, white, 0, 0.737, 0, 2.29, 0.04, 0.59);
    box(copier, white, 0.25, 0.943, 0, 0.585, 0.368, 0.505, 0.018);
    box(copier, 0x35383a, 0.25, 1.111, 0.224, 0.55, 0.102, 0.071);
    box(copier, white, 0.25, 1.19, 0, 0.604, 0.079, 0.5, 0.021);
    box(copier, frame, 0.248, 1.24, 0, 0.5, 0.044, 0.391, 0.019);
    box(copier, 0x303237, 0.212, 1.265, 0, 0.435, 0.017, 0.34);
    box(copier, white, 0.325, 1.294, 0, 0.364, 0.073, 0.386, 0.023);
    box(copier, white, 0.195, 1.286, 0, 0.421, 0.016, 0.338, 0.007);
    box(copier, 0x3a4145, 0.36, 1.19, 0.263, 0.232, 0.064, 0.052).rotation.x = -0.39;
    box(copier, 0x5e8ba6, 0.363, 1.198, 0.294, 0.111, 0.044, 0.005).rotation.x = -0.39;
    for (let j = 0; j < 3; j++) {
        box(copier, 0xc4c5c4, 0.249, 0.793 + j * 0.087, 0.253, 0.542, 0.078, 0.008);
        box(copier, white, 0.249, 0.79 + j * 0.087, 0.26, 0.536, 0.072, 0.013);
        box(copier, 0x595c60, 0.249, 0.817 + j * 0.087, 0.269, 0.172, 0.016, 0.004);
        box(copier, 0xeae8de, -0.404, 0.78 + j * 0.045, 0, 0.302, 0.043, 0.217).rotation.y =
            0.048 * j;
    }
    for (let j = 0; j < 24; j++)
        box(copier, 0x777873, 0.544, 0.989, -0.16 + 0.013 * j, 0.004, 0.061, 0.006);
    plant(kit, root, -1.15, 5.98, true);
    const rack = group(root, -2.06, 0, 6.081);
    for (const y of [0.11, 0.596, 1.08]) box(rack, white, 0, y, 0, 0.88, 0.037, 0.416);
    for (const x of [-0.42, 0.42])
        for (const z of [-0.186, 0.186]) box(rack, white, x, 0.55, z, 0.032, 1.1, 0.032);
    for (const x of [-0.22, 0.22]) for (const y of [0.283, 0.769]) bottle(kit, rack, x, y, 0);
    const cooler = group(root, 0.919, 0, 6.066, Math.PI);
    box(cooler, white, 0, 0.554, 0, 0.359, 1.109, 0.385, 0.044);
    box(cooler, frame, 0, 1.117, 0, 0.336, 0.039, 0.36, 0.017);
    bottle(kit, cooler, 0, 1.373, 0, true);
    box(cooler, 0x666b70, 0, 0.826, 0.191, 0.259, 0.236, 0.01);
    box(cooler, 0xa8a9a7, 0, 0.714, 0.228, 0.267, 0.024, 0.111);
    for (const side of [-1, 1]) {
        cylinder(cooler, white, side * 0.065, 0.929, 0.217, 0.023, 0.064);
        box(
            cooler,
            side === 1 ? 0x4482c5 : 0xb64e44,
            side * 0.065,
            0.961,
            0.243,
            0.044,
            0.023,
            0.089
        );
    }
    for (let j = 0; j < 7; j++)
        box(cooler, steel, 0, 0.115 + j * 0.022, 0.194, 0.268, 0.007, 0.003);
    storageCorner(kit, root);
    for (const x of [dividerX, dividerX + 1.02]) box(root, white, x, 0.28, 6.03, 0.04, 0.543, 0.04);
    for (const y of [0.53, 0.032]) box(root, white, dividerX + 0.51, y, 6.03, 1.02, 0.036, 0.039);
    for (let i = 0; i < 12; i++)
        box(root, white, dividerX + i * 0.092, 0.28, 6.03, 0.021, 0.51, 0.021);
}
