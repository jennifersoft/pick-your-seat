import { afterEach, expect, it, vi } from 'vitest';
import { memberLabel, NAMES } from '@/components/types';
import { createSeatChart } from './seatChart';

afterEach(() => vi.unstubAllGlobals());

it('오른쪽 위에서 아래로 01~06, 중앙 07, 왼쪽 아래에서 위로 08~13을 배정된 이름 옆에 그린다', () => {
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
        const expected = id < 6 ? 13 - id : id - 5;
        const number = labels.get(String(expected).padStart(2, '0'))!;
        const label = labels.get(memberLabel(name))!;
        expect(label.y).toBe(number.y);
        expect(label.x).toBeGreaterThan(number.x);
        expect(label.x - number.x).toBeLessThan(218);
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
