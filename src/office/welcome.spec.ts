import { expect, it } from 'vitest';
import { NAMES } from '@/components/types';
import { seats } from './layout';
import { createWalk } from './walk';
import { planWelcome, reactionAt } from './welcome';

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
