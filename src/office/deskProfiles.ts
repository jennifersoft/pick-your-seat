import type { MemberName } from '@/components/types';
import type { DeskDisplays } from './deskDisplays';
import type { DeskInput } from './deskInputs';

// Coordinates are in metres from the centre of the desktop, as seen from the chair.
// Laptop screens, tablets and stands do not count as external monitors.
export type Accessory =
    | 'calendar'
    | 'books'
    | 'library'
    | 'binders'
    | 'papers'
    | 'clipboard'
    | 'fan'
    | 'blackFan'
    | 'cup'
    | 'tea'
    | 'mug'
    | 'bottle'
    | 'stand'
    | 'charger'
    | 'photo'
    | 'plush'
    | 'stripedBear'
    | 'pencilCase'
    | 'switches'
    | 'tablet'
    | 'penTablet'
    | 'spareKeyboard'
    | 'trackpad'
    | 'headphones'
    | 'cooler'
    | 'bricks'
    | 'ledClock'
    | 'cuttingMat'
    | 'tissues'
    | 'penPot'
    | 'caseTower'
    | 'powerStrip';

interface DeskProfile {
    screens: DeskDisplays;
    input: DeskInput;
    laptop?:
        'open-left' | 'open-center' | 'closed-left' | 'closed-center' | 'closed-right' | 'vertical';
    items: [item: Accessory, x: number, z: number, yaw?: number][];
    floor?: 'dog' | 'tower' | 'backpack';
}

export const deskProfiles: Record<MemberName, DeskProfile> = {
    aaron: {
        screens: { monitors: 2, stand: 'left-shelf', display: 'dark' },
        input: { keyboard: 'yellow', pointer: 'black-mouse', mat: 'black' },
        laptop: 'open-left',
        items: [
            ['tissues', -0.78, 0.26],
            ['charger', 0.19, -0.041],
            ['tea', 0.585, 0.07],
            ['calendar', 0.8, -0.23, -0.21],
            ['books', 0.79, 0.24]
        ],
        floor: 'backpack'
    },
    aiden: {
        screens: { monitors: 2, stand: 'mixed', display: 'off', webcam: true },
        input: { keyboard: 'compact', pointer: 'black-mouse', mat: 'grey' },
        items: [
            ['binders', -0.815, -0.24],
            ['tissues', -0.77, 0.08],
            ['charger', -0.49, -0.038],
            ['trackpad', -0.235, -0.042],
            ['photo', 0.548, -0.038, -0.31],
            ['fan', 0.792, -0.18, -0.5],
            ['books', 0.79, 0.246, -0.1]
        ],
        floor: 'dog'
    },
    albert: {
        screens: { monitors: 2, stand: 'glass', display: 'light-code' },
        input: { keyboard: 'split-dark', pointer: 'pad-and-mouse', mat: 'dark' },
        laptop: 'closed-center',
        items: [
            ['binders', -0.796, -0.3],
            ['papers', -0.77, 0.18, 0.1],
            ['bricks', -0.438, -0.048],
            ['spareKeyboard', -0.02, 0.002],
            ['binders', 0.806, -0.273],
            ['calendar', 0.773, 0.05, -0.24],
            ['mug', 0.844, 0.286]
        ]
    },
    alvin: {
        screens: { monitors: 1, stand: 'black', display: 'off' },
        input: { keyboard: 'graphite', pointer: 'red-trackball', mat: 'none' },
        laptop: 'closed-right',
        items: [
            ['tissues', -0.821, -0.137],
            ['tablet', -0.516, -0.114, 0.28],
            ['charger', 0.791, 0.203, -0.22]
        ]
    },
    arnold: {
        screens: { monitors: 1, stand: 'arm', display: 'light' },
        input: { keyboard: 'ivory', pointer: 'dark-pad', mat: 'none' },
        laptop: 'open-center',
        items: [
            ['papers', -0.763, -0.18, 0.22],
            ['plush', -0.45, -0.117, 0.31],
            ['tea', -0.548, 0.145],
            ['powerStrip', 0.706, -0.253, -0.5],
            ['pencilCase', 0.594, 0.161, -0.12]
        ],
        floor: 'backpack'
    },
    chalse: {
        screens: { monitors: 2, stand: 'imac', display: 'off' },
        input: { keyboard: 'full-white', pointer: 'black-mouse', mat: 'leather' },
        items: [
            ['stripedBear', -0.87, -0.035, 0.42],
            ['photo', -0.73, -0.167, 0.34],
            ['penPot', -0.82, -0.32],
            ['papers', -0.79, 0.214, 0.09],
            ['mug', -0.46, 0.07],
            ['trackpad', 0.139, -0.039],
            ['spareKeyboard', 0.406, -0.054, -0.06],
            ['binders', 0.781, -0.276],
            ['fan', 0.787, 0.082, -0.39]
        ]
    },
    david: {
        screens: { monitors: 2, stand: 'silver', display: 'light' },
        input: { keyboard: 'compact', pointer: 'white-pad', mat: 'none' },
        laptop: 'closed-left',
        items: [
            ['charger', 0.472, -0.016],
            ['blackFan', 0.771, -0.159, -0.54],
            ['penPot', 0.887, 0.051],
            ['bottle', 0.596, 0.09],
            ['books', 0.78, 0.277, -0.06]
        ],
        floor: 'backpack'
    },
    kevin: {
        screens: { monitors: 2, stand: 'white-risers', display: 'off' },
        input: { keyboard: 'slate', pointer: 'tablet-and-mouse', mat: 'none' },
        items: [
            ['papers', -0.738, -0.175],
            ['books', 0, -0.112],
            ['cup', 0.78, -0.218]
        ],
        floor: 'tower'
    },
    potato: {
        screens: { monitors: 1, stand: 'books', display: 'off' },
        input: { keyboard: 'split-violet', pointer: 'middle-pad', mat: 'none' },
        items: [
            ['stand', -0.565, -0.062, 0.24],
            ['powerStrip', 0.872, -0.19, -1.57],
            ['books', 0.561, -0.26],
            ['cup', 0.403, 0.067],
            ['papers', 0.76, 0.243, -0.12]
        ]
    },
    ryan: {
        // Neither a keyboard nor a pointing device is visible in the recording.
        screens: { monitors: 1, stand: 'ochre', display: 'off' },
        input: { keyboard: 'none', pointer: 'none', mat: 'none' },
        items: [
            ['fan', -0.697, -0.092, 0.6],
            ['library', 0.672, -0.066]
        ]
    },
    sam: {
        screens: { monitors: 2, stand: 'asymmetric', display: 'light' },
        input: { keyboard: 'cream', pointer: 'silver-trackball', mat: 'dark' },
        items: [
            ['tablet', -0.794, -0.236, 0.3],
            ['fan', -0.618, 0.109, 0.07],
            ['switches', -0.128, -0.055],
            ['caseTower', 0.814, -0.212],
            ['books', 0.728, 0.134, -0.17]
        ]
    },
    taylor: {
        screens: { monitors: 2, stand: 'black', display: 'mountain' },
        input: { keyboard: 'retro', pointer: 'white-mouse', mat: 'black' },
        laptop: 'vertical',
        items: [
            ['books', -0.79, 0.223, 0.16],
            ['papers', -0.474, -0.03, -0.06],
            ['mug', -0.58, 0.202],
            ['cup', -0.338, 0.22],
            ['clipboard', 0.802, -0.108, -0.186]
        ],
        floor: 'backpack'
    },
    yoha: {
        screens: { monitors: 1, stand: 'black', display: 'off' },
        input: { keyboard: 'white', pointer: 'front-pad', mat: 'none' },
        items: [
            ['books', -0.8, -0.319],
            ['cuttingMat', -0.766, -0.055],
            ['cooler', -0.32, -0.173],
            ['headphones', -0.691, 0.243],
            ['ledClock', 0.222, -0.052],
            ['penTablet', 0.433, 0.098, -0.1],
            ['calendar', 0.74, -0.151, -0.15],
            ['papers', 0.811, 0.212, 0.15]
        ]
    }
};
