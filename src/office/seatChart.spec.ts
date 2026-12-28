import { afterEach, expect, it, vi } from 'vitest';
import { memberLabel, NAMES } from '@/components/types';
import { createSeatChart, type ChartView } from './seatChart';

afterEach(() => vi.unstubAllGlobals());

const assignments = [...NAMES].reverse();

function draw(view: ChartView) {
    const labels = new Map<string, { x: number; y: number }>();
    const ctx = {
        scale(x: number, y: number) {
            expect(x).toBeGreaterThan(0);
            expect(y).toBeGreaterThan(0);
        },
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
    createSeatChart(assignments, view);

    const positions = assignments.map((name, id) => {
        const expected = id < 6 ? 13 - id : id - 5;
        const number = labels.get(String(expected).padStart(2, '0'))!;
        const label = labels.get(memberLabel(name))!;
        expect(label.y).toBe(number.y);
        expect(label.x).toBeGreaterThan(number.x);
        expect(label.x - number.x).toBeLessThan(218);
        return label;
    });
    return { labels, positions };
}

it('오른쪽 위에서 아래로 01~06, 중앙 07, 왼쪽 아래에서 위로 08~13을 배정된 이름 옆에 그린다', () => {
    const { labels, positions } = draw('shared');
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

it('TV 뒤에서 보는 안내도는 왼쪽 아래 01, 오른쪽 아래 13이고 출입문이 TV 오른쪽 아래에 있다', () => {
    const { labels } = draw('entrance');
    const center = labels.get('07')!;
    for (let i = 0; i < 6; i++) {
        const left = labels.get(String(6 - i).padStart(2, '0'))!;
        const right = labels.get(String(8 + i).padStart(2, '0'))!;
        expect(left.x).toBeLessThan(center.x);
        expect(right.x).toBeGreaterThan(center.x);
        expect(left.y).toBe(right.y);
        if (i) expect(left.y).toBeGreaterThan(labels.get(String(7 - i).padStart(2, '0'))!.y);
    }
    const order = ['↑  출입문', '현재 위치', 'TV', '회의 테이블', '07', '프린터', '생수대'];
    const heights = order.map((label) => labels.get(label)!.y);
    for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeLessThan(heights[i - 1]!);
    expect(labels.get('↑  출입문')!.x).toBeGreaterThan(labels.get('TV')!.x);
});
