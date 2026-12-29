import { test, expect } from '@playwright/test';

test('사무실 시점, 13개 좌석, 창가·뒤편·중앙 이동과 게임 복귀', async ({ page }) => {
    // Keep the background still throughout the tour, including the walk comparison.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [];
    const textures = new Set<string>();
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (message) => {
        if (/WebGLProgram|Shader Error|조명 파일을 불러오지 못해/.test(message.text()))
            errors.push(message.text());
    });
    page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url());
        const name = response.url().match(/\/(floor|desks|front|rear|oak)-[^/]+\.jpg$/)?.[1];
        if (name && response.ok()) textures.add(name);
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await page.clock.install();
    await page.goto('./');
    await expect(page.locator('.intro.ready')).toBeVisible({ timeout: 20_000 });
    expect([...textures].sort()).toEqual(['desks', 'floor', 'front', 'oak', 'rear']);
    await page.getByRole('link', { name: '3D 사무실 둘러보기' }).click();
    await expect(page).toHaveURL(/#office$/);
    await expect(button('자리 번호')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    for (const name of ['입구', '창가', '중앙석', '뒤편', '수납장', '복도', '평면', '전체']) {
        await button(name).click();
        await expect(button(name)).toHaveAttribute('aria-pressed', 'true');
    }
    await button('자리 번호').click();
    await expect(page.getByRole('button', { name: /^\d\d번 자리$/ })).toHaveCount(13);
    const canvas = page.locator('.tour canvas');
    // A slow WebGL renderer must not advance the walk while screenshots are captured.
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    for (const n of ['01', '03', '08', '13', '07']) {
        const seat = button(n + '번 자리');
        await expect(seat).toHaveText(n);
        await seat.click();
        await expect(page.locator('.destination strong')).toHaveText(n + '번');
        await button('입구에서 걷기').click();
        await expect(button('이동 중')).toBeDisabled();
        await expect(canvas).toHaveAttribute('data-walker', 'david');
        await page.clock.fastForward(4000);
        if (n !== '01') {
            await expect(canvas).toHaveAttribute('data-walker', 'david');
            await page.clock.fastForward(7000);
        }
        await expect(canvas).not.toHaveAttribute('data-walker');
        await expect(seat).toHaveText('David');
        await expect(page.getByText('David 도착')).toBeVisible();
    }

    await button('다시 걷기').click();
    await page.clock.fastForward(350);
    await expect(page.locator('.tour img[src*="/animate/"]')).toHaveCount(0);
    const entrance = await canvas.screenshot();
    await page.clock.fastForward(1200);
    const aisle = await canvas.screenshot();
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    expect(aisle.equals(entrance)).toBe(false);

    await button('자리 선택 취소').click();
    await expect(canvas).not.toHaveAttribute('data-walker');
    await page.clock.fastForward(11000);
    await expect(button('07번 자리')).toHaveText('07');
    await button('07번 자리').click();
    await button('입구에서 걷기').click();
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await page.getByRole('link', { name: '시작 화면으로' }).click();
    await page.clock.fastForward(11000);
    await page.clock.resume();
    await page.getByText('시작하기', { exact: true }).click();
    await expect(page.locator('[data-seat]')).toHaveCount(13);
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    expect(errors).toEqual([]);
});

test('창가에서는 창밖에만 눈이 내리고 평면과 동작 줄이기에서는 멈춘다', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const time = Date.UTC(2026, 0, 2);
    await page.clock.install({ time });
    await page.clock.pauseAt(time + 60_000);
    await page.goto('./#office');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('창가').click();
    await page.clock.fastForward(150);
    const windowView = () => page.screenshot({ clip: { x: 640, y: 240, width: 470, height: 160 } });
    const desks = () => page.screenshot({ clip: { x: 200, y: 480, width: 1000, height: 240 } });
    const outside = await windowView();
    const inside = await desks();
    await page.clock.fastForward(800);
    expect((await windowView()).equals(outside)).toBe(false);
    expect((await desks()).equals(inside)).toBe(true);

    const canvas = page.locator('.tour canvas');
    for (const view of ['평면', '창가']) {
        if (view === '창가') await page.emulateMedia({ reducedMotion: 'reduce' });
        await button(view).click();
        await page.clock.fastForward(150);
        const still = await canvas.screenshot();
        await page.clock.fastForward(800);
        expect((await canvas.screenshot()).equals(still)).toBe(true);
    }
});

test('모바일에서 조명과 의자 직물 파일이 누락돼도 기본 재질로 자리를 뽑을 수 있다', async ({
    page
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/floor-*.jpg', (route) => route.abort());
    await page.route('**/chair-*.png', (route) => route.abort());
    const fallback = page.waitForEvent('console', (message) =>
        message.text().includes('기본 재질')
    );
    await page.goto('./');
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await fallback;
    await page.locator('.member-item:enabled').first().click();
    await expect(page.getByRole('button', { name: '카드 확인' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('둘러보기에서 좌석 연출을 미리 보고 취소하거나 동작 줄이기로 중단해도 추첨하지 않는다', async ({
    page
}) => {
    const time = Date.UTC(2027, 0, 2);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.clock.install({ time });
    await page.clock.pauseAt(time + 60_000);
    await page.goto('./#office');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const canvas = page.locator('.tour canvas');
    await button('자리 번호').click();
    for (const [number, effect] of [
        ['07', 'rndCenter'],
        ['09', 'season']
    ] as const) {
        // Render the overview once to position the pins after loading or cancelling.
        await page.clock.fastForward(50);
        await button(number + '번 자리').click();
        await button('입구에서 걷기').click();
        await page.clock.fastForward(11_000);
        await page.clock.fastForward(1_100);
        await expect(canvas).toHaveAttribute('data-effect', effect);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        if (number === '07') await button('자리 선택 취소').click();
        else await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(canvas).not.toHaveAttribute('data-effect');
        await expect(button(number + '번 자리')).toBeVisible();
    }
    await expect(page.locator('.destination strong')).toHaveText('09번');
    await button('게임 시작').click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13, { timeout: 15_000 });
});
