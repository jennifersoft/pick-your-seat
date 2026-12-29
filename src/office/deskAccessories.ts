import type { Group } from 'three';
import { black, frame, group, steel, white, type Kit } from './model';
import type { Accessory } from './deskProfiles';

export function laptopStand(kit: Kit, parent: Group, h: number, color: number) {
    for (const side of [-1, 1]) {
        const x = 0.117 * side;
        kit.box(parent, color, x, h / 2, -0.064, 0.012, h, 0.012);
        kit.box(parent, color, x, 0.008, 0, 0.012, 0.013, 0.208);
        kit.box(parent, color, x, h - 0.013, 0, 0.013, 0.012, 0.2).rotation.x = 0.305;
        const strut = group(parent, 0, h * 0.46, -0.067);
        strut.rotation.z = side * Math.atan2(h * 0.88, 0.233);
        kit.box(strut, color, 0, 0, 0, Math.hypot(0.233, h * 0.88), 0.013, 0.01);
    }
}

const covers = [0x455988, 0xb86a48, 0xd9a34e, 0x274e73, 0xe6e1d8, 0x7e6097, 0x39404a];

function books(kit: Kit, parent: Group, x: number, z: number, count: number) {
    const stack = group(parent, x, 0, z);
    kit.contact(stack, 0, 0, 0.34, 0.26, 0.002);
    for (let i = 0; i < count; i++) {
        const book = group(
            stack,
            Math.sin(i) * 0.009,
            0.017 + i * 0.034,
            0,
            Math.sin(i * 2.4) * 0.082
        );
        const cover = covers[(i + count) % covers.length]!;
        kit.box(book, cover, 0, 0, 0, 0.224, 0.034, 0.158);
        kit.box(book, 0xfff7e8, 0, 0, -0.003, 0.221, 0.026, 0.154);
        kit.box(book, white, 0.025, 0, 0.08, 0.121, 0.005, 0.002);
        kit.box(book, 0xe1b852, -0.09, 0, 0.08, 0.009, 0.023, 0.002);
        if (i === count - 1) kit.box(book, white, 0, 0.018, -0.024, 0.13, 0.002, 0.031);
    }
}

function fan(kit: Kit, p: Group, color: number) {
    const { cylinder, ring, box, contact } = kit;
    contact(p, 0, 0, 0.202, 0.204, 0.002);
    cylinder(p, color, 0, 0.011, 0, 0.073, 0.02);
    cylinder(p, color, 0, 0.1, 0, 0.012, 0.16);
    const motor = group(p, 0, 0.181, 0);
    motor.rotation.x = -0.18;
    cylinder(motor, color, 0, 0, 0, 0.096, 0.052).rotation.x = Math.PI / 2;
    cylinder(motor, color === white ? 0xbec4c7 : 0x14151a, 0, 0, 0.027, 0.089, 0.005).rotation.x =
        Math.PI / 2;
    ring(motor, color, 0, 0, 0.033, 0.092);
    ring(motor, color, 0, 0, 0.036, 0.058);
    for (let i = 0; i < 16; i++)
        box(motor, color, 0, 0, 0.036, 0.003, 0.18, 0.004).rotation.z = (i * Math.PI) / 16;
    cylinder(motor, color, 0, 0, 0.038, 0.022, 0.013).rotation.x = Math.PI / 2;
}

// The small photo frames use an abstract landscape in place of personal photos.
function frameArt(kit: Kit, p: Group, item: 'calendar' | 'photo' | 'clipboard') {
    const { box, oval } = kit;
    const w = item === 'photo' ? 0.107 : 0.205,
        h = item === 'clipboard' ? 0.303 : item === 'photo' ? 0.138 : 0.154;
    const board = group(p, 0, h * 0.5 + 0.004, 0);
    board.rotation.x = -0.218;
    box(p, steel, 0, 0.007, -0.024, w, 0.012, 0.094);
    box(board, item === 'calendar' ? frame : 0xcc9f71, 0, 0, 0, w, h, 0.013);
    if (item === 'photo') {
        box(board, 0xa2d6e3, 0, 0, 0.008, 0.091, 0.123, 0.006);
        oval(board, 0xffd77a, 0.021, 0.024, 0.013, 0.013, 0.013, 0.003);
        box(board, 0x7caa81, 0, -0.034, 0.014, 0.091, 0.053, 0.004);
        box(board, 0x659786, -0.016, -0.013, 0.016, 0.039, 0.039, 0.005).rotation.z = 0.785;
    } else if (item === 'calendar') {
        box(board, white, 0, 0, 0.009, 0.197, 0.145, 0.008);
        box(board, 0x495b82, 0, 0.056, 0.015, 0.186, 0.018, 0.004);
        for (let row = 0; row < 5; row++)
            for (let i = 0; i < 7; i++)
                box(
                    board,
                    i === 0 ? 0xe1806c : 0x7e838c,
                    (i - 3) * 0.025,
                    0.029 - row * 0.02,
                    0.015,
                    0.01,
                    0.008,
                    0.003
                );
    } else {
        box(board, 0xfef9ec, 0, 0.023, 0.01, 0.13, 0.197, 0.009);
        box(board, black, 0, 0.134, 0.019, 0.094, 0.019, 0.011);
        for (const x of [-0.018, 0.018])
            oval(board, 0xec8e9f, x, -0.108, 0.018, 0.024, 0.024, 0.008);
    }
}

function drink(kit: Kit, p: Group, item: 'cup' | 'tea' | 'mug' | 'bottle') {
    const { contact, cylinder, ring } = kit;
    const bottle = item === 'bottle';
    const h = bottle ? 0.213 : item === 'mug' ? 0.103 : 0.14;
    const col = bottle ? 0x594885 : item === 'tea' ? 0xac6c42 : white;
    contact(p, 0, 0, 0.157, 0.157, 0.002);
    cylinder(p, col, 0, h / 2, 0, 0.043, h);
    ring(p, bottle ? steel : frame, 0, h, 0, 0.043).rotation.x = Math.PI / 2;
    if (item === 'tea' || item === 'mug') {
        cylinder(p, 0x583221, 0, h + 0.001, 0, 0.04, 0.003);
        if (item === 'mug') ring(p, col, -0.046, 0.059, 0, 0.031);
        else cylinder(p, black, 0, h + 0.036, 0, 0.004, 0.105).rotation.z = 0.186;
    } else {
        cylinder(p, bottle ? steel : frame, 0, h + 0.009, 0, 0.046, 0.017);
        cylinder(p, col, 0, h + 0.023, 0, 0.032, 0.012);
    }
}

export function placeAccessory(kit: Kit, p: Group, item: Accessory) {
    const { box, cylinder, oval, ring, contact } = kit;
    switch (item) {
        case 'fan':
        case 'blackFan':
            return fan(kit, p, item === 'fan' ? white : black);
        case 'cup':
        case 'mug':
        case 'tea':
        case 'bottle':
            return drink(kit, p, item);
        case 'calendar':
        case 'photo':
        case 'clipboard':
            return frameArt(kit, p, item);
        case 'books':
            return books(kit, p, 0, 0, 4);
        case 'library':
            books(kit, p, -0.124, -0.186, 14);
            books(kit, p, 0.119, -0.185, 18);
            books(kit, p, 0.119, 0.009, 7);
            box(p, 0x34313c, -0.11, 0.037, 0.033, 0.103, 0.069, 0.194, 0.022);
            return;
        case 'binders':
            for (let i = 0; i < 6; i++) {
                const h = 0.211 + 0.028 * (i % 3);
                box(p, covers[i]!, (i - 2.5) * 0.035, h / 2, 0, 0.034, h, 0.151);
                box(p, white, (i - 2.5) * 0.035, 0.086, 0.076, 0.024, 0.072, 0.003);
            }
            return;
        case 'papers':
        case 'pencilCase':
            box(p, item === 'papers' ? 0x52677d : 0xd67985, 0, 0.009, 0, 0.187, 0.018, 0.259);
            box(p, white, 0, 0.02, 0, 0.178, 0.007, 0.248).rotation.y = 0.094;
            for (let i = 0; i < 6; i++)
                box(p, 0x929799, 0, 0.024, -0.081 + i * 0.019, 0.114, 0.001, 0.004);
            if (item === 'pencilCase') {
                box(p, black, 0, 0.042, 0.039, 0.189, 0.036, 0.085, 0.014);
                box(p, 0xebe1c8, 0, 0.057, 0.039, 0.171, 0.014, 0.076);
            } else box(p, 0x73758c, 0, 0.028, 0.069, 0.126, 0.006, 0.055);
            return;
        case 'stand':
            return laptopStand(kit, p, 0.188, black);
        case 'charger':
            cylinder(p, frame, 0, 0.01, 0, 0.048, 0.018);
            cylinder(p, steel, 0, 0.076, 0, 0.006, 0.123);
            cylinder(p, white, 0, 0.129, 0, 0.041, 0.013).rotation.x = Math.PI / 2;
            return;
        case 'penTablet':
            box(p, 0x383941, 0, 0.009, 0, 0.289, 0.017, 0.195, 0.006);
            box(p, 0x474953, 0, 0.018, 0, 0.25, 0.002, 0.16);
            cylinder(p, black, -0.169, 0.007, 0, 0.006, 0.158).rotation.x = Math.PI / 2;
            return;
        case 'tablet':
            box(p, 0x353944, 0, 0.067, 0, 0.212, 0.139, 0.012).rotation.x = -0.236;
            box(p, steel, 0, 0.007, -0.023, 0.128, 0.011, 0.087);
            return;
        case 'trackpad':
            box(p, 0xbcc0c2, 0, 0.005, 0, 0.15, 0.009, 0.106);
            box(p, white, 0, 0.011, 0, 0.148, 0.004, 0.104);
            return;
        case 'spareKeyboard': {
            const extra = group(p, 0, 0.019, -0.026);
            extra.rotation.x = 0.198;
            box(extra, frame, 0, 0, 0, 0.277, 0.011, 0.096);
            for (let i = 0; i < 14; i++)
                for (let j = 0; j < 5; j++)
                    kit.keycap(
                        extra,
                        white,
                        (i - 6.5) * 0.019,
                        0.009,
                        (j - 2) * 0.018,
                        0.017,
                        0.006,
                        0.016
                    );
            return;
        }
        case 'bricks':
            for (let i = 0; i < 8; i++) {
                const b = group(p, ((i % 4) - 1.5) * 0.056, 0, Math.floor(i / 4) * 0.043);
                for (let j = 0; j < 4 - (i % 3); j++)
                    box(b, covers[(i + j) % 7]!, 0, 0.014 + j * 0.028, 0, 0.052, 0.027, 0.041);
                cylinder(b, 0xf9df86, 0, 0.027 * (4 - (i % 3)), 0, 0.017, 0.013);
            }
            return;
        case 'stripedBear':
            cylinder(p, 0xf0cf61, 0, 0.045, 0, 0.055, 0.09);
            for (let i = 0; i < 5; i++)
                cylinder(p, i % 2 ? white : 0xe38fb6, 0, 0.095 + i * 0.016, 0, 0.051, 0.016);
            oval(p, white, 0, 0.213, 0, 0.057, 0.054, 0.055);
            for (const side of [-1, 1]) {
                oval(p, white, side * 0.04, 0.251, 0, 0.018, 0.018, 0.014);
                oval(p, black, side * 0.024, 0.217, 0.05, 0.005, 0.005, 0.005);
            }
            oval(p, black, 0, 0.204, 0.055, 0.009, 0.006, 0.007);
            return;
        case 'plush':
            oval(p, 0xf3b1b3, 0, 0.063, -0.039, 0.098, 0.064, 0.142);
            oval(p, 0xf4babc, 0, 0.086, 0.069, 0.106, 0.087, 0.083);
            oval(p, 0xf5e6b7, 0, 0.06, 0.133, 0.086, 0.041, 0.043);
            for (const side of [-1, 1]) {
                oval(p, 0xe99ba8, side * 0.081, 0.152, 0.035, 0.035, 0.043, 0.035);
                oval(p, black, side * 0.045, 0.106, 0.143, 0.008, 0.011, 0.006);
                oval(p, 0xf4babc, side * 0.091, 0.032, 0.073, 0.038, 0.029, 0.051);
            }
            return;
        case 'switches':
            for (let i = 0; i < 5; i++) {
                const x = (i - 2) * 0.082;
                cylinder(
                    p,
                    [0x81bbb7, 0xe6b478, 0x6888af, 0xe2dfcb, 0xa4b78b][i]!,
                    x,
                    0.054,
                    0,
                    0.035,
                    0.102
                );
                cylinder(p, 0x885b43, x, 0.111, 0, 0.036, 0.014);
                box(p, white, x, 0.051, 0.035, 0.027, 0.025, 0.003);
            }
            return;
        case 'caseTower':
            for (let i = 0; i < 9; i++) {
                box(p, 0xa0a5a7, 0, 0.032 + i * 0.061, 0, 0.137, 0.059, 0.145);
                box(
                    p,
                    i % 2 === 0 ? 0xe6e5d9 : 0xc0d0da,
                    0,
                    0.032 + i * 0.061,
                    0.072,
                    0.128,
                    0.05,
                    0.004
                );
                box(p, 0x414049, 0, 0.052 + i * 0.061, 0.076, 0.035, 0.017, 0.01);
            }
            return;
        case 'headphones':
            ring(p, frame, 0, 0.043, 0, 0.089).rotation.x = Math.PI / 2;
            for (const side of [-1, 1]) {
                oval(p, 0xd4d2cc, side * 0.081, 0.04, 0.022, 0.035, 0.037, 0.059);
                oval(p, white, side * 0.058, 0.04, 0.022, 0.018, 0.038, 0.059);
            }
            return;
        case 'cooler':
            box(p, 0x292d38, 0, 0.026, 0, 0.284, 0.042, 0.203, 0.016);
            cylinder(p, 0x47474e, 0, 0.048, 0, 0.084, 0.006);
            for (let i = 0; i < 9; i++)
                box(p, black, 0, 0.052, 0, 0.007, 0.002, 0.166).rotation.y = (i * Math.PI) / 9;
            return;
        case 'ledClock':
            cylinder(p, 0xdf9379, 0, 0.052, 0, 0.052, 0.044).rotation.x = Math.PI / 2;
            cylinder(p, 0x272b31, 0, 0.052, 0.024, 0.045, 0.009).rotation.x = Math.PI / 2;
            box(p, white, 0, 0.063, 0.031, 0.004, 0.023, 0.003);
            box(p, white, 0.011, 0.052, 0.031, 0.023, 0.004, 0.003);
            return;
        case 'cuttingMat':
            box(p, 0xd88c5a, 0, 0.004, 0, 0.302, 0.008, 0.263);
            for (let i = -5; i <= 5; i++) {
                box(p, 0xfacc8d, i * 0.024, 0.009, 0, 0.001, 0.001, 0.25);
                box(p, 0xfacc8d, 0, 0.009, i * 0.024, 0.284, 0.001, 0.001);
            }
            return;
        case 'tissues':
            box(p, 0x719fd6, 0, 0.057, 0, 0.17, 0.111, 0.126);
            box(p, white, 0, 0.119, 0, 0.088, 0.021, 0.023);
            return;
        case 'penPot':
            cylinder(p, frame, 0, 0.055, 0, 0.042, 0.11);
            for (let i = -2; i <= 2; i++)
                cylinder(p, covers[i + 2]!, i * 0.014, 0.131, 0, 0.005, 0.132).rotation.z =
                    -i * 0.116;
            return;
        case 'powerStrip':
            contact(p, 0, 0, 0.34, 0.117, 0.002);
            box(p, white, 0, 0.016, 0, 0.25, 0.031, 0.066);
            for (let i = -2; i <= 2; i++) {
                cylinder(p, frame, i * 0.046, 0.032, 0, 0.018, 0.003);
                box(p, 0xffb53f, i * 0.046, 0.035, -0.024, 0.021, 0.004, 0.009);
            }
            return;
    }
}
