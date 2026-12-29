import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });

test('영문 시작 화면과 한국어 전환은 각각 필요한 글꼴만 불러온다', async ({ page }) => {
    async function fontBytes() {
        await page.evaluate('document.fonts.ready');
        return page.evaluate(() => {
            const files = performance
                .getEntriesByType('resource')
                .filter((item) => item.name.endsWith('.woff2')) as PerformanceResourceTiming[];
            return files.reduce((total, file) => total + file.encodedBodySize, 0);
        });
    }
    await page.goto('./?lang=en');
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
    const english = await fontBytes();
    expect(english).toBeGreaterThan(0);
    expect(english).toBeLessThan(70_000);
    await page.getByRole('button', { name: '한국어' }).click();
    await expect(page.getByRole('button', { name: '시작하기', exact: true })).toBeVisible();
    const both = await fontBytes();
    expect(both).toBeGreaterThan(english);
    expect(both).toBeLessThan(120_000);
});

test('13명 착석 후 모바일 해상도를 제한하고 전체 시점에서 소품 렌더링을 줄인다', async ({
    page
}) => {
    const seats = 'aaron,aiden,albert,alvin,arnold,chalse,david,kevin,potato,ryan,sam,taylor,yoha';
    await page.addInitScript((seats) => {
        sessionStorage.setItem(
            'pick-your-seat.game.v1',
            JSON.stringify({
                year: 2026,
                seats: seats.split(','),
                step: 0,
                member: null,
                index: -1,
                cardOpen: false
            })
        );
    }, seats);
    const time = Date.UTC(2026, 0, 2);
    await page.clock.install({ time });
    await page.clock.pauseAt(time + 60_000);
    await page.goto('./');
    const canvas = page.locator('.game-board canvas');
    await expect(canvas).toHaveAttribute('data-desks', seats, { timeout: 20_000 });
    const ratio = () => canvas.evaluate((el) => el.width / el.clientWidth);
    await expect.poll(ratio).toBe(1.5);
    await page.setViewportSize({ width: 1024, height: 720 });
    await expect.poll(ratio).toBe(2);
    await page.clock.fastForward(50); // Finish the initial shadow pass before sampling.

    // Count actual WebGL submissions on the office canvas, independent of GPU speed.
    const read = await canvas.evaluateHandle((el) => {
        const gl = el.getContext('webgl2')!;
        const methods = [
            'drawArrays',
            'drawElements',
            'drawArraysInstanced',
            'drawElementsInstanced'
        ] as const;
        let calls = 0;
        let instancedTriangles = 0;
        for (const key of methods) {
            const draw = gl[key];
            gl[key] = (...args: number[]) => {
                calls++;
                // Exclude characters, which can move outside the frame when zooming in.
                if (key.endsWith('Instanced') && args[0] === gl.TRIANGLES) {
                    const vertices = args[key === 'drawElementsInstanced' ? 1 : 2];
                    instancedTriangles += (vertices / 3) * args.at(-1)!;
                }
                Reflect.apply(draw, gl, args);
            };
        }
        return () => {
            const frame = { calls, instancedTriangles };
            calls = instancedTriangles = 0;
            return frame;
        };
    });
    async function sample() {
        await page.clock.fastForward(50);
        return read.evaluate((take) => take());
    }
    await page.getByRole('button', { name: '시점 초기화' }).click();
    const overview = await sample();
    expect(overview.calls).toBeGreaterThan(0);
    expect(overview.calls).toBeLessThan(155); // 307 before batching.
    await page.getByRole('button', { name: '확대', exact: true }).click({ clickCount: 4 });
    // Zooming into full detail must not trigger another shadow pass.
    expect((await sample()).calls).toBeLessThan(155);
    // Step back into the transition band to keep more desks in view at full detail.
    await page.getByRole('button', { name: '축소', exact: true }).click();
    const close = await sample();
    expect(close.instancedTriangles).toBeGreaterThan(overview.instancedTriangles);
});
