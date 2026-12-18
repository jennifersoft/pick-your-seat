import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const cards = [
    'independent',
    'season',
    'season',
    'season',
    'season',
    'slaveOfTree',
    'independent',
    'loadOfWater',
    'sun',
    'sun',
    'sun',
    'independent',
    'rndCenter'
];

async function checkDownload(page: Page) {
    const pendingDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: '이미지 내려받기' }).click();
    const download = await pendingDownload;
    expect(download.suggestedFilename()).toBe('jennifer-rnd-seats.png');
    const png = await readFile(await download.path());
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(872);
    expect(png.readUInt32BE(20)).toBe(672);
    expect(png.length).toBeGreaterThan(20_000);
}

test('3D 사무실에서 13명 추첨, 자리별 카드 확인, 좌석표 저장과 재시작', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
        if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.clock.install();
    await page.goto('./');
    const start = page.getByText('시작하기', { exact: true });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const members = page.locator('.member-item');
    const seated = page.locator('[data-seat][data-member]');
    const canvas = page.locator('.game-board canvas');
    await start.click();
    await expect(canvas).toBeVisible();
    await expect(page.locator('[data-seat]')).toHaveCount(13);
    await expect(members).toHaveCount(13);
    await expect(members.first()).toBeEnabled();
    const names = await members.evaluateAll((items) =>
        items.map((item) => item.getAttribute('data-name')!)
    );
    const assigned = new Map<number, string>();
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    for (const [i, name] of names.entries()) {
        const member = page.locator(`button[data-name="${name}"]`);
        await member.click();
        await page.clock.fastForward(1300);
        await expect(button('평면')).toBeDisabled();
        await expect(seated).toHaveCount(i);
        await expect(canvas).toHaveAttribute('data-walker', name);
        await expect(page.locator('.game-board img[src*="/animate/"]')).toHaveCount(0);
        if (i === 0 || i === 12) {
            await page.clock.fastForward(7000);
        } else {
            await button('이동 건너뛰기').click();
        }
        await expect(seated).toHaveCount(i + 1);
        await expect(canvas).not.toHaveAttribute('data-walker');
        const pin = page.locator(`[data-seat][data-member="${name}"]`);
        await expect(pin).toHaveClass(/arrived/);
        const id = Number(await pin.getAttribute('data-seat'));
        expect(assigned.has(id)).toBe(false);
        assigned.set(id, name);
        await page.clock.fastForward(1100);
        const card = button('카드 확인');
        await expect(card.locator('img')).toHaveAttribute('src', './card/' + cards[id] + '.svg');
        await card.click();
        await expect(pin).toBeVisible();
        await expect(page.locator('.member-action')).toContainText(
            String(id + 1).padStart(2, '0') + '번'
        );
        await expect(button('게임 다시하기')).toHaveCount(0);
        await button(i === 12 ? '결과 보기' : '다음 멤버').click();
        if (i < 12) await expect(member).toBeDisabled();
        if (i === 5) await button('평면').click();
    }
    await page.clock.resume();
    await expect(page.getByText('모두 자리를 찾으셨네요.')).toBeVisible();
    await button('입체').click();
    // Even at a compact portrait size every seated member should be identifiable.
    const compact = { width: 320, height: 568 };
    await page.setViewportSize(compact);
    await expect
        .poll(() =>
            seated.evaluateAll((pins, viewport) => {
                const rects = pins.map((pin) => pin.getBoundingClientRect());
                return rects.filter(
                    (r, i) =>
                        r.width > 0 &&
                        r.left >= 0 &&
                        r.right <= viewport.width &&
                        r.top >= 0 &&
                        r.bottom <= viewport.height &&
                        rects.every(
                            (s, j) =>
                                i === j ||
                                r.right <= s.left ||
                                s.right <= r.left ||
                                r.bottom <= s.top ||
                                s.bottom <= r.top
                        )
                ).length;
            }, compact)
        )
        .toBe(13);
    const chart = page.locator('.seats-n-loads img');
    for (const [id, name] of assigned) {
        // DOM order is left row, central desk, right row.
        const position = id < 6 ? id : id === 12 ? 6 : id + 1;
        await expect(chart.nth(position)).toHaveAttribute('src', new RegExp('/seat/' + name + '_'));
    }
    await checkDownload(page);
    await button('게임 다시하기').click();
    await expect(start).toBeVisible();
    await page.clock.fastForward(1000);
    await start.click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    await expect(seated).toHaveCount(0);
    await expect(canvas).not.toHaveAttribute('data-walker');
    await expect(page.locator('[data-seat]')).toHaveCount(13);
    expect(errors).toEqual([]);
});

test('2D 모드에서 기존 이동, 13명 추첨과 PNG 저장을 지원한다', async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    await page.getByRole('button', { name: '2D로 시작' }).click();
    await expect(page.locator('img[src*="/seat/empty_"]')).toHaveCount(13);
    await expect(page.locator('.game-board')).toHaveCount(0);
    for (const [i, member] of (await page.locator('.member-item').all()).entries()) {
        const name = await member.getAttribute('data-name');
        await member.click();
        await page.clock.runFor(18_000);
        await page.getByRole('button', { name: '카드 확인' }).click();
        const seat = page.locator(`img[src*="/seat/${name}_"]`);
        await expect(seat).toBeVisible();
        await expect(seat).not.toHaveJSProperty('naturalWidth', 0);
        await page.getByRole('button', { name: i === 12 ? '결과 보기' : '다음 멤버' }).click();
    }
    await expect(page.locator('img[src*="/seat/empty_"]')).toHaveCount(0);
    await checkDownload(page);
    await page.getByRole('button', { name: '게임 다시하기' }).click();
    await page.clock.runFor(1_000);
    await expect(page.getByText('시작하기', { exact: true })).toBeVisible();
});

test('모바일 둘러보기에서 시작하고 3D 연결이 끊겨도 2D에서 이어서 진행한다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#office');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('게임 시작').click();
    await expect(page.locator('.game-board canvas')).toBeVisible();
    await page.locator('[data-name="yoha"]').click();
    await button('이동 건너뛰기').click();
    await button('카드 확인').click();
    const id = Number(await page.locator('.pin[data-member="yoha"]').getAttribute('data-seat'));
    await button('다음 멤버').click();
    await page.locator('[data-name="david"]').click();
    const canvas = page.locator('.game-board canvas');
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await canvas.dispatchEvent('webglcontextlost');
    await expect(page.getByRole('status')).toContainText('2D로 진행합니다');
    await expect(canvas).toHaveCount(0);
    await button('이동 건너뛰기').click();
    await button('카드 확인').click();
    await button('다음 멤버').click();
    await expect(
        page.locator('.seats-n-loads img').nth(id < 6 ? id : id === 12 ? 6 : id + 1)
    ).toHaveAttribute('src', /\/seat\/yoha_/);
    await expect(page.locator('img[src*="/seat/david_"]')).toHaveCount(1);
    await expect(page.locator('.member-item:disabled')).toHaveCount(2);
    await expect(page.locator('.member-item:enabled')).toHaveCount(11);
});
