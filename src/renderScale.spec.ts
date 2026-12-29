import { expect, it } from 'vitest';
import { createOfficeScale, pixelRatioLimit } from './renderScale';

const phone = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3 };
const desktop = { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2 };

it('작은 화면은 가로와 세로 모두 1.5배까지 그리고 저밀도 화면은 확대하지 않는다', () => {
    expect(pixelRatioLimit(phone)).toBe(1.5);
    expect(pixelRatioLimit({ ...phone, innerWidth: 932, innerHeight: 430 })).toBe(1.5);
    expect(pixelRatioLimit({ ...phone, devicePixelRatio: 1 })).toBe(1);
    expect(pixelRatioLimit(desktop)).toBe(2);
});

it('지속적인 지연에만 해상도를 낮추고 충분히 빨라지면 단계적으로 복원한다', () => {
    const scale = createOfficeScale();
    function frames(count: number, duration: number) {
        for (let i = 1; i < count; i++) scale.sample(duration);
        return scale.sample(duration);
    }
    expect(scale.resize(phone)).toBe(1.5);
    expect(frames(19, 54)).toBe(1.5);
    expect(scale.sample(5000)).toBe(1.5);
    expect(scale.sample(54)).toBe(1.25);
    expect(scale.resize(phone)).toBe(1.25);
    expect(frames(80, 50)).toBe(1);
    expect(frames(40, 16)).toBe(1);
    expect(frames(20, 32)).toBe(1);
    expect(frames(60, 16)).toBe(1.25);
    expect(frames(120, 16)).toBe(1.5);
    expect(frames(20, 68)).toBe(1.25);
    expect(scale.reset()).toBe(1.5);
    expect(scale.resize(desktop)).toBe(2);
    expect(frames(60, 50)).toBe(2);
});
