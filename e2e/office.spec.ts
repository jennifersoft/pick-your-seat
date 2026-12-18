import { test, expect } from '@playwright/test';

test('사무실 시점, 13개 좌석, 창가·뒤편·중앙 이동과 게임 복귀', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url());
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await page.clock.install();
    await page.goto('./');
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
    for (const n of ['03', '08', '13', '07']) {
        const seat = button(n + '번 자리');
        await expect(seat).toHaveText(n);
        await seat.click();
        await expect(page.locator('.destination strong')).toHaveText(n + '번');
        await button('입구에서 걷기').click();
        await expect(button('이동 중')).toBeDisabled();
        await expect(canvas).toHaveAttribute('data-walker', 'david');
        await page.clock.fastForward(7000);
        await expect(canvas).not.toHaveAttribute('data-walker');
        await expect(seat).toHaveText('David');
        await expect(page.getByText('David 도착')).toBeVisible();
    }

    // With the camera and seat markers fixed, the figure must move in the rendered scene.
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
    await page.clock.fastForward(7000);
    await expect(button('07번 자리')).toHaveText('07');
    await button('07번 자리').click();
    await button('입구에서 걷기').click();
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await page.getByRole('link', { name: '시작 화면으로' }).click();
    await page.clock.fastForward(7100);
    await page.clock.resume();
    await page.getByText('시작하기', { exact: true }).click();
    await expect(page.locator('[data-seat]')).toHaveCount(13);
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    expect(errors).toEqual([]);
});
