// Approximate metres. The entrance is on the -Z wall, as in the existing seat chart.
export const room = { width: 10.4, depth: 12.8, height: 2.86, entranceX: -1.92 };
export const sideX = room.width / 2;
export const endZ = room.depth / 2;
export const dividerX = sideX - 2.32;
export const table = { start: -4.14, end: -0.22, width: 1.18 };
export function partitions(side: number) {
    return [
        [side < 0 ? -4.85 : -4.93, -3.28],
        [-1.03, 1.03],
        [3.28, 5.15]
    ] as const;
}
export const entranceRack = { x: dividerX, z: -endZ + 0.32 };

// [centre X, centre Z, width, depth] for the fixed screens at the door and central desk.
// The frosted pane continues the short solid panel into the opening of seat 13.
const panelDepth = 0.4;
const glassDepth = 0.28;
export const entranceGlass = [
    -dividerX,
    -endZ + panelDepth + glassDepth / 2,
    0.018,
    glassDepth
] as const;
const printerFront = [-1.11, 1.085, 0.09, 1.14] as const;
const printerBack = [-1.11, 3.64, 0.09, 0.58] as const;
export const fixedWalls = [
    [-dividerX, -endZ + panelDepth / 2, 0.084, panelDepth],
    [0, 0.535, 2.31, 0.09],
    [1.11, 2.24, 0.09, 3.38],
    printerFront,
    printerBack,
    [0, 3.9, 2.31, 0.09]
] as const;
export const crossDividers = [-4.24, 0, 4.24];
export const desk = { width: 1.96, depth: 0.98, seatOffset: 0.82 };

// Shared with Blender. Coordinates are in desktop space as seen from the chair.
export const inputTargets = {
    split: { x: -0.057, z: 0.128, halfSpacing: 0.165 },
    pad: { x: 0.297, z: 0.134 },
    ball: { x: 0.283, z: 0.117, height: 0.036, radius: 0.035 }
};

export type Point = [x: number, z: number];
export interface Seat {
    id: number;
    desk: Point;
    chair: Point;
    facing: 1 | -1;
    opening: number;
}

function seat(id: number, z: number, facing: 1 | -1, opening: number): Seat {
    const x = id === 12 ? 0 : (sideX - 1.16) * (id < 6 ? -1 : 1);
    return { id, desk: [x, z], chair: [x, z - facing * desk.seatOffset], facing, opening };
}

// IDs are the indices in the game's SEATS_CARD. Each pair shares one aisle opening.
export const seats: Seat[] = [
    seat(0, -5.84, -1, -5.17),
    seat(1, -3.69, -1, -2.14),
    seat(2, -0.55, 1, -2.14),
    seat(3, 0.55, -1, 2.14),
    seat(4, 3.69, 1, 2.14),
    seat(5, 4.79, -1, 5.61),
    seat(6, -4.79, 1, -5.61),
    seat(7, -3.69, -1, -2.14),
    seat(8, -0.55, 1, -2.14),
    seat(9, 0.55, -1, 2.14),
    seat(10, 3.69, 1, 2.14),
    seat(11, 4.79, -1, 5.61),
    seat(12, 1.23, -1, 2.43)
];

// The entry is on the aisle side of the desk, opposite its drawer. Paired
// workstations use a single gap between partitions, even when facing apart.
export function seatEntrance(seat: Seat) {
    const side = Math.sign(seat.desk[0]);
    if (!side) {
        return {
            x: printerFront[0],
            start: printerFront[1] + printerFront[3] / 2,
            end: printerBack[1] - printerBack[3] / 2
        };
    }
    const x = side * dividerX;
    const [front, middle, rear] = partitions(side);
    if (seat.opening < front[0]) {
        if (side > 0) return { x, start: entranceRack.z + 0.24, end: front[0], wrapRack: true };
        return { x, start: entranceGlass[1] + entranceGlass[3] / 2, end: front[0] };
    }
    if (seat.opening > rear[1]) return { x, start: rear[1], end: endZ - 0.06 };
    return seat.opening < 0
        ? { x, start: front[1], end: middle[0] }
        : { x, start: middle[1], end: rear[0] };
}

export function routeTo(seat: Seat): Point[] {
    const aisle = 2.12;
    const back = endZ - 1.07;
    const front = -endZ + 0.79;
    const path: Point[] = [
        [room.entranceX, -endZ + 0.16],
        [room.entranceX, front],
        [aisle, front]
    ];
    const center = seat.id === 12;
    const returns = center || seat.id < 6;
    const lane = returns ? -aisle : aisle;
    if (returns) path.push([aisle, back], [lane, back]);
    const [x, z] = seat.chair;
    const approach = center ? -0.66 : x - Math.sign(x) * 0.63;
    path.push([lane, seat.opening], [approach, seat.opening], [approach, z], [x, z]);
    return path.filter(([x, z], i) => {
        const previous = path[i - 1];
        return !previous || Math.hypot(x - previous[0], z - previous[1]) > 0.001;
    });
}
