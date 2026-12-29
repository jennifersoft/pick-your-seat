import type { Group } from 'three';
import { black, frame, group, steel, white, type Kit } from './model';
import { inputTargets } from './layout';

// Case, letter keys, modifiers, accent and number of extra columns on the right.
const keyboards = {
    yellow: [0xc7c9cc, white, 0xa3a9b9, 0xf8c642, 3],
    compact: [0xb6bcc3, white, 0xe9e9e9, white, 0],
    graphite: [0x15191e, 0x2a3341, 0x566070, 0x5da6b4, 2],
    ivory: [0xe2d7be, 0xfffdf0, 0xcbb994, 0xb59374, 5],
    'full-white': [0xb6bcc3, white, 0xe9e9e9, white, 7],
    slate: [0x454852, 0x777981, 0x5c6069, 0xa5a9b0, 3],
    cream: [0xcfc1ac, 0xfaf3df, 0xddd1ba, 0xe3c77b, 1],
    retro: [0xe9e5d4, 0xfcf7ec, 0x959e9a, 0x252b30, 2],
    white: [0xb6bcc3, white, 0xe9e9e9, white, 0]
} as const;

export interface DeskInput {
    keyboard: keyof typeof keyboards | 'split-dark' | 'split-violet' | 'none';
    pointer:
        | 'black-mouse'
        | 'pad-and-mouse'
        | 'red-trackball'
        | 'dark-pad'
        | 'white-pad'
        | 'tablet-and-mouse'
        | 'middle-pad'
        | 'none'
        | 'silver-trackball'
        | 'white-mouse'
        | 'front-pad';
    mat: 'black' | 'grey' | 'dark' | 'leather' | 'none';
}

// One rounded geometry for the various sizes of cases, pads and palm rests.
function slab(
    kit: Kit,
    parent: Group,
    color: number,
    x: number,
    z: number,
    width: number,
    depth: number,
    height: number
) {
    const part = kit.box(parent, color, x, height / 2, z, 0.18, 0.02, 0.12, 0.007);
    part.scale.set(width / 0.18, height / 0.02, depth / 0.12);
}

function keyboard(kit: Kit, desk: Group, kind: keyof typeof keyboards) {
    const [shell, key, modifier, accent, extra] = keyboards[kind];
    const slim = kind === 'compact' || kind === 'full-white' || kind === 'white';
    const pitch = slim ? 0.0205 : 0.022;
    const width = (15 + extra) * pitch;
    const height = slim ? 0.021 : 0.025;
    // The first fifteen columns stay under the hands, even on a full-width board.
    const board = group(desk, -0.057, 0, kind === 'white' ? 0.095 : 0.129);
    const center = (extra * pitch) / 2;
    slab(kit, board, shell, center, 0, width + 0.014, 0.129, height);
    kit.box(board, slim ? steel : black, center, height, 0, width, 0.002, 0.117);
    const left = [1, 1, 1.5, 1.75, 2.25, 1.25];
    const right = [1, 2, 1.5, 2.25, 2.75, 1.25];
    for (let row = 0; row < 6; row++) {
        const z = (row - 2.5) * 0.0195;
        let col = 0;
        while (col < 15 + extra) {
            const space = row === 5 && col === 4.25;
            let span = 1;
            if (col === 0) span = left[row]!;
            else if (space) span = 5.5;
            else if (col === 15 - right[row]!) span = right[row]!;
            const arrow = row === 5 && col >= 15 && col < 18;
            const special = (row === 3 && col + span === 15) || (row === 0 && col === 0);
            let color: number = row === 0 || span > 1 || col >= 15 ? modifier : key;
            if (special || arrow || space) color = accent;
            const x = (col + span / 2 - 7.5) * pitch;
            if (kind === 'ivory' && row === 0 && col === 19) {
                kit.cylinder(board, steel, x, height + 0.006, z, 0.01, 0.013);
            } else {
                const cap = slim ? 0.006 : 0.009;
                kit.keycap(board, color, x, height + cap / 2, z, span * pitch - 0.002, cap, 0.017);
            }
            col += span;
        }
    }
    if (kind === 'retro') slab(kit, board, black, center, 0.096, width, 0.053, 0.021);
    if (kind === 'cream') {
        for (const side of [-1, 1])
            slab(kit, board, 0xa8754d, center + side * 0.091, 0.096, 0.136, 0.053, 0.017);
    }
}

function splitKeyboard(kit: Kit, desk: Group, violet: boolean) {
    const { x, z, halfSpacing } = inputTargets.split;
    for (const side of [-1, 1]) {
        const half = group(desk, x + side * halfSpacing, 0, z, -side * 0.052);
        slab(kit, half, violet ? 0x29234d : 0x141519, 0, 0, 0.166, 0.124, 0.024);
        for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 7; col++) {
                const outer = col === 6 || row === 0 || row === 4;
                const color = violet ? (outer ? 0x4a3f71 : 0x9688c2) : outer ? 0x262932 : 0x47474c;
                const accent = violet ? 0xffebda : 0x5caeaf;
                const x = side * (col - 3) * 0.022;
                const z = (row - 2) * 0.022;
                const special = violet ? row === 4 && col >= 4 : row === 0 && col === 6;
                kit.keycap(half, special ? accent : color, x, 0.029, z, 0.019, 0.011, 0.019);
            }
        }
        if (violet) slab(kit, half, 0xd4d4db, 0, 0.095, 0.162, 0.058, 0.024);
    }
    if (!violet) slab(kit, desk, black, -0.057, 0.224, 0.496, 0.05, 0.021);
}

function mouse(kit: Kit, desk: Group, x: number, z: number, light: boolean) {
    const m = group(desk, x, 0, z, -0.12);
    kit.oval(m, light ? frame : black, 0, 0.016, 0, 0.039, 0.016, 0.06);
    kit.oval(m, light ? white : 0x42464d, 0, 0.023, 0, 0.039, 0.021, 0.06);
    kit.oval(m, black, 0, 0.042, -0.019, 0.005, 0.005, 0.013);
}

export function deskInputs(kit: Kit, surface: Group, input: DeskInput) {
    const { mat, keyboard: kind, pointer } = input;
    const full = mat === 'dark' || mat === 'grey';
    if (full)
        slab(kit, surface, mat === 'dark' ? 0x302e34 : 0xb9bcbc, 0, 0.142, 0.88, 0.226, 0.005);
    const desk = group(surface, 0, full ? 0.005 : 0);
    if (kind === 'split-violet' || kind === 'split-dark')
        splitKeyboard(kit, desk, kind === 'split-violet');
    else if (kind !== 'none') keyboard(kit, desk, kind);

    const mousepad = mat === 'leather' || mat === 'black';
    if (mousepad)
        slab(kit, desk, mat === 'leather' ? 0xb47540 : black, 0.365, 0.147, 0.214, 0.225, 0.005);
    switch (pointer) {
        case 'middle-pad':
        case 'pad-and-mouse':
        case 'dark-pad':
        case 'white-pad':
        case 'front-pad': {
            const middle = pointer === 'middle-pad' || pointer === 'pad-and-mouse';
            const front = pointer === 'front-pad';
            const { x, z } = inputTargets.pad;
            const pad = group(desk, front || middle ? -0.057 : x, 0, front ? 0.21 : z);
            slab(kit, pad, steel, 0, 0, 0.146, front ? 0.086 : 0.108, 0.012);
            kit.box(
                pad,
                pointer === 'dark-pad' ? black : white,
                0,
                0.012,
                0,
                0.142,
                0.003,
                front ? 0.082 : 0.104
            );
            if (pointer === 'pad-and-mouse') mouse(kit, desk, 0.298, 0.151, false);
            break;
        }
        case 'black-mouse':
        case 'white-mouse':
            mouse(
                kit,
                group(desk, 0, mousepad ? 0.005 : 0),
                mousepad ? 0.361 : 0.292,
                0.141,
                pointer === 'white-mouse'
            );
            break;
        case 'red-trackball':
        case 'silver-trackball': {
            const red = pointer === 'red-trackball';
            const { x, z, height, radius } = inputTargets.ball;
            const ball = group(desk, x, 0, z);
            slab(kit, ball, red ? 0x373438 : white, 0, 0.014, 0.128, 0.14, 0.02);
            kit.cylinder(ball, steel, 0, 0.021, 0, 0.048, 0.01);
            kit.oval(ball, red ? 0x9d192c : 0xd4d4d3, 0, height, 0, radius, radius, radius);
            if (!red) slab(kit, ball, black, 0, 0.11, 0.127, 0.047, 0.024);
            break;
        }
        case 'tablet-and-mouse': {
            slab(kit, desk, 0x252833, 0.344, 0.211, 0.252, 0.13, 0.014);
            kit.box(desk, 0x393d47, 0.361, 0.014, 0.211, 0.188, 0.002, 0.109);
            kit.cylinder(desk, steel, 0.24, 0.015, 0.211, 0.012, 0.002);
            for (const z of [0.17, 0.188, 0.234, 0.252])
                kit.box(desk, 0x666a74, 0.24, 0.015, z, 0.014, 0.003, 0.008);
            kit.cylinder(desk, black, 0.199, 0.005, 0.172, 0.005, 0.157).rotation.x = Math.PI / 2;
            slab(kit, desk, 0x747480, 0.372, 0.082, 0.193, 0.114, 0.005);
            mouse(kit, group(desk, 0, 0.005), 0.38, 0.085, false);
        }
    }
}
