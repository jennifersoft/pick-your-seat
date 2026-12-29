import { expect, it } from 'vitest';
import { NAMES } from '@/components/types';
import { seats } from './layout';
import { createWalk } from './walk';
import { planNeighbors, planWelcome, reactionAt } from './welcome';

it('새로 착석한 자리에서 가까운 이웃만 시차를 두고 인사하며 추첨 순서를 바꾸지 않는다', () => {
    const occupied = seats.map(({ id }) => NAMES[id]!);
    for (const seat of seats) {
        expect(
            planNeighbors(
                seat,
                seats.map(() => null)
            )
        ).toBeUndefined();
        const plan = planNeighbors(seat, occupied)!;
        const before = occupied.map((name, index) => (index === seat.id ? null : name));
        expect(planNeighbors(seat, before)).toEqual(plan);
        expect(plan.target.toArray()).toEqual([seat.chair[0], 0, seat.chair[1]]);
        expect(plan.duration).toBeLessThanOrEqual(1750);
        expect(plan.cues.filter(({ wave }) => wave).length).toBeLessThanOrEqual(1);
        expect(plan.cues.map(({ start }) => start)).toEqual(
            plan.cues.length === 1 ? [0] : [0, 180]
        );
        for (const { seatId, start, duration, wave } of plan.cues) {
            expect(before[seatId]).toBeTruthy();
            const neighbor = seats[seatId]!;
            if (seat.chair[0] === neighbor.chair[0]) {
                expect(Math.abs(seatId - seat.id)).toBe(1);
                if (wave)
                    expect((seat.chair[1] - neighbor.chair[1]) * neighbor.facing).toBeGreaterThan(
                        0
                    );
            }
            expect(reactionAt(plan.cues, seatId, start + duration / 2, plan.target)).toMatchObject({
                seated: true,
                wave,
                progress: 0.5
            });
            expect(reactionAt(plan.cues, seatId, plan.duration, plan.target)).toBeUndefined();
        }
    }
    expect(occupied).toEqual(NAMES);
});

it('프린터 앞 중앙석은 열린 통로 쪽 두 자리와 인사하고 벽 너머나 건너뛴 자리와 인사하지 않는다', () => {
    const neighbors = (id: number, ...others: number[]) => {
        const occupied = seats.map(({ id }) => (others.includes(id) ? NAMES[id]! : null));
        return planNeighbors(seats[id]!, occupied)?.cues.map(({ seatId }) => seatId) ?? [];
    };
    expect(neighbors(12, 3, 4, 9, 10)).toEqual([3, 4]);
    expect(neighbors(12, 9, 10)).toEqual([]);
    expect(neighbors(3, 12)).toEqual([12]);
    expect(neighbors(10, 12)).toEqual([]);
    expect(neighbors(0, 2)).toEqual([]);
    expect(neighbors(6, 5)).toEqual([]);
});

it('입장 경로 앞이나 옆에 앉은 멤버 중 최대 두 명만 반응하고 손 인사는 한 명만 한다', () => {
    const counts = new Set<number>();
    const gestures = new Set<boolean>();
    for (const destination of seats) {
        const route = createWalk(destination);
        expect(
            planWelcome(
                route,
                seats.map(() => null),
                'david'
            )
        ).toEqual([]);
        for (let turn = 1; turn < seats.length; turn++) {
            const occupied = seats.map(({ id }) =>
                id !== destination.id && id < turn ? NAMES[id]! : null
            );
            const entrant = NAMES[turn]!;
            const plan = planWelcome(route, occupied, entrant);
            expect(planWelcome(route, occupied, entrant)).toEqual(plan);
            counts.add(plan.length);
            expect(plan.filter(({ wave }) => wave).length).toBeLessThanOrEqual(1);
            expect(new Set(plan.map(({ seatId }) => seatId)).size).toBe(plan.length);
            for (const { seatId, start, duration, wave } of plan) {
                gestures.add(wave);
                expect(occupied[seatId]).toBeTruthy();
                const { chair, facing } = seats[seatId]!;
                const { x, z } = route.sample(start).position;
                expect(Math.hypot(x - chair[0], z - chair[1])).toBeLessThan(4.2);
                expect((z - chair[1]) * facing).toBeGreaterThan(-0.15);
                expect(start + duration).toBeLessThan(route.duration);
                const mid = start + duration / 2;
                const target = route.sample(mid).position;
                expect(reactionAt(plan, seatId, start, target)).toBeUndefined();
                const reaction = reactionAt(plan, seatId, mid, target)!;
                expect(reaction.progress).toBeCloseTo(0.5);
                expect(reaction.wave).toBe(wave);
                expect(reaction.target).toBe(target);
                expect(reactionAt(plan, seatId, start + duration + 1, target)).toBeUndefined();
            }
        }
    }
    expect(counts).toEqual(new Set([0, 1, 2]));
    expect(gestures).toEqual(new Set([false, true]));
});
