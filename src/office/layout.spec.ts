import { expect, it } from 'vitest';
import { SEATS_CARD } from '@/stores/scene';
import {
    crossDividers,
    desk,
    dividerX,
    endZ,
    entranceGlass,
    entranceRack,
    fixedWalls,
    partitions,
    room,
    routeTo,
    seats,
    sideX,
    table
} from './layout';

it('기존 게임의 13개 인덱스에 서로 다른 업무석을 연결한다', () => {
    expect(seats.map((s) => s.id)).toEqual(SEATS_CARD.map((_, i) => i));
    expect(new Set(seats.map((s) => s.chair.join(','))).size).toBe(13);
    expect(seats[12]?.chair[0]).toBe(0);
});

it.each(seats)('좌석 ID $id 경로가 문에서 출발해 가구와 칸막이를 피해 의자에 도착한다', (seat) => {
    const path = routeTo(seat);
    expect(path[0]?.[0]).toBe(room.entranceX);
    expect(path.at(-1)).toEqual(seat.chair);
    // Axis-aligned floor footprints [min X, max X, min Z, max Z].
    const obstacles: [number, number, number, number][] = [
        [-table.width / 2, table.width / 2, table.start, table.end],
        [-1.13, 1.13, 3.93, 4.51] // copier cabinet
    ];
    const rackBase = [entranceRack.x, entranceRack.z, 0.44, 0.44] as const;
    for (const [x, z, w, d] of [...fixedWalls, entranceGlass, rackBase])
        obstacles.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
    for (const z of crossDividers) {
        obstacles.push(
            [-sideX, -dividerX, z - 0.03, z + 0.03],
            [dividerX, sideX, z - 0.03, z + 0.03]
        );
    }
    for (const side of [-1, 1]) {
        const x = side * dividerX;
        for (const [a, b] of partitions(side)) obstacles.push([x - 0.05, x + 0.05, a, b]);
    }
    for (const {
        desk: [x, z]
    } of seats)
        obstacles.push([
            x - desk.width / 2,
            x + desk.width / 2,
            z - desk.depth / 2,
            z + desk.depth / 2
        ]);
    for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i - 1]!,
            [u, v] = path[i]!;
        expect(Math.abs(u)).toBeLessThan(sideX);
        expect(Math.abs(v)).toBeLessThan(endZ);
        expect(Math.min(Math.abs(x - u), Math.abs(z - v))).toBeLessThan(0.001);
        const clearance = 0.14;
        const collisions = obstacles.filter(
            ([left, right, near, far]) =>
                Math.min(x, u) < right + clearance &&
                Math.max(x, u) > left - clearance &&
                Math.min(z, v) < far + clearance &&
                Math.max(z, v) > near - clearance
        );
        expect(collisions, 'segment ' + i).toEqual([]);
    }
});
