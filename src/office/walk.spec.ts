import { expect, it } from 'vitest';
import { desk, dividerX, entranceGlass, partitions, routeTo, seats } from './layout';
import { createWalk } from './walk';

it('목적지와 관계없이 같은 속도로 출발하고 긴 경로에는 더 많은 시간을 쓴다', () => {
    const routes = seats.map(createWalk);
    const longest = routes[0]!; // 13번
    const shortest = routes[6]!; // 01번
    for (const route of routes) {
        // Compare the shared first second, before some routes brake for the next turn.
        for (let ms = 0; ms <= 1000; ms += 50) {
            const gap = route.sample(ms).position.distanceTo(shortest.sample(ms).position);
            expect(gap).toBeLessThan(0.01);
        }
        expect(route.approachMs).toBeGreaterThanOrEqual(shortest.approachMs);
        if (route !== longest) expect(route.approachMs).toBeLessThan(longest.approachMs);
    }
    expect(longest.sample(shortest.duration).strength).toBe(1);
});

it.each(seats)('좌석 ID $id 입장부터 착석까지 연속적으로 움직인다', (seat) => {
    const { sample, duration } = createWalk(seat);
    const [x, z] = routeTo(seat)[0]!;
    const start = sample(0);
    expect(start.position.toArray()).toEqual([x, 0, z]);
    expect(start).toMatchObject({ distance: 0, strength: 0, step: 0, settle: 0 });
    expect(sample(-1)).toEqual(start);

    let prev = start;
    let maxMotion = 0,
        maxTurn = 0,
        minProgress = Infinity;
    for (let ms = 16; ms < duration + 16; ms += 16) {
        const next = sample(ms);
        maxMotion = Math.max(maxMotion, next.position.distanceTo(prev.position));
        maxTurn = Math.max(maxTurn, Math.abs(next.yaw - prev.yaw));
        minProgress = Math.min(minProgress, next.distance - prev.distance);
        prev = next;
    }
    expect(maxMotion).toBeLessThan(0.065);
    expect(maxTurn).toBeLessThan(Math.PI / 8);
    expect(minProgress).toBeGreaterThanOrEqual(0);

    // The side step is mirrored for chairs facing opposite directions.
    const side = sample(duration - 550);
    expect(side.step).toBeGreaterThan(0);
    expect(side.step).toBeLessThan(1);
    expect(Math.cos(side.yaw)).toBeCloseTo(-seat.facing);
    expect(Math.sign(side.lateral)).toBe((seat.id < 6 ? 1 : -1) * seat.facing);
    const end = sample(duration);
    expect(end.position.toArray()).toEqual([seat.chair[0], 0, seat.chair[1]]);
    expect(Math.cos(end.yaw)).toBeCloseTo(-seat.facing);
    expect(end).toMatchObject({ strength: 0, step: 1, turn: 0, settle: 1, headYaw: 0 });
    expect(sample(duration + 1000)).toEqual(end);
});

it('13번 자리 입구에서 유리와 맞은편 칸막이 사이를 지나 책상 모서리를 비켜 간다', () => {
    const seat = seats[0]!;
    const { sample, duration } = createWalk(seat);
    const [x, z] = seat.desk;
    const [start, end] = partitions(-1)[0];
    const [glassX, glassZ, width, depth] = entranceGlass;
    let clearance = Infinity,
        glassClearance = Infinity,
        wallClearance = Infinity;
    for (let ms = 0; ms < duration; ms += 5) {
        const { position, step } = sample(ms);
        if (step > 0) break;
        const wallGap = Math.hypot(
            Math.max(0, Math.abs(position.x + dividerX) - 0.05),
            Math.max(0, start - position.z, position.z - end)
        );
        const glassGap = Math.hypot(
            Math.max(0, Math.abs(position.x - glassX) - width / 2),
            Math.max(0, Math.abs(position.z - glassZ) - depth / 2)
        );
        const deskGap = Math.hypot(
            Math.max(0, Math.abs(position.x - x) - desk.width / 2),
            Math.max(0, Math.abs(position.z - z) - desk.depth / 2)
        );
        clearance = Math.min(clearance, deskGap);
        wallClearance = Math.min(wallClearance, wallGap);
        glassClearance = Math.min(glassClearance, glassGap);
    }
    expect(clearance).toBeGreaterThan(0.2);
    expect(wallClearance).toBeGreaterThan(0.3);
    expect(glassClearance).toBeGreaterThan(0.48);
});
