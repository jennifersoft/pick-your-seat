import { afterEach, expect, it, vi } from 'vitest';
import { memberLabel, NAMES, seatNumber } from '@/components/types';
import { createSeatChart } from './seatChart';

afterEach(() => vi.unstubAllGlobals());

it('추첨 결과의 번호와 이름을 좌우 각 6석과 중앙 13번에 짝지어 그린다', () => {
    const labels = new Map<string, { x: number; y: number }>();
    const ctx = {
        beginPath() {},
        roundRect() {},
        fill() {},
        fillText(text: string, x: number, y: number) {
            labels.set(text, { x, y });
        }
    };
    vi.stubGlobal('document', {
        createElement: () => ({ getContext: () => ctx, toDataURL: () => 'data:image/png;base64,' })
    });
    const assignments = [...NAMES].reverse();
    createSeatChart(assignments);

    const positions = assignments.map((name, id) => {
        const number = labels.get(seatNumber(id))!;
        const label = labels.get(memberLabel(name))!;
        expect(label.y).toBe(number.y);
        expect(label.x).toBeGreaterThan(number.x);
        return label;
    });
    const center = positions[12]!;
    for (let i = 0; i < 6; i++) {
        const left = positions[i]!;
        const right = positions[i + 6]!;
        expect(left.x).toBeLessThan(center.x);
        expect(center.x).toBeLessThan(right.x);
        expect(left.y).toBe(right.y);
        if (i > 0) expect(left.y).toBeGreaterThan(positions[i - 1]!.y);
    }
    expect(center.y).toBeGreaterThan(labels.get('회의 테이블')!.y);
    expect(center.y).toBeLessThan(labels.get('생수대')!.y);
});
