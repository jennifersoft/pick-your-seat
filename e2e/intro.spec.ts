import { expect, test, type Page } from '@playwright/test';

async function checkIdleMotion(page: Page, animated: boolean) {
    await page.clock.install();
    await page.goto('./');
    const canvas = page.locator('.intro canvas');
    const start = page.getByRole('button', { name: '시작하기', exact: true });
    await expect(canvas).toBeVisible();
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: '3D 사무실 둘러보기' })).toBeInViewport();
    await page.evaluate('document.fonts.ready');
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));

    // Advance several frames without generating a pointer event.
    const bounds = await start.boundingBox();
    const first = await canvas.screenshot();
    await page.clock.runFor(400);
    const second = await canvas.screenshot();
    expect(!first.equals(second)).toBe(animated);
    expect(await start.boundingBox()).toEqual(bounds);
    await page.clock.resume();
}

test('모바일에서 소품은 저절로 움직이고 화면 연결이 끊겨도 게임을 시작할 수 있다', async ({
    page
}) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await checkIdleMotion(page, true);

    const canvas = page.locator('.intro canvas');
    await canvas.dispatchEvent('webglcontextlost');
    await expect(canvas).toBeHidden();
    await expect(page.locator('.intro img:visible')).toHaveCount(4);
    await page.getByRole('button', { name: '시작하기' }).click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    await page.getByRole('button', { name: '시작 화면으로' }).click();
    await expect(canvas).toBeVisible();
});

test('동작 줄이기를 사용하면 시작 화면의 3D 소품이 정지한다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await checkIdleMotion(page, false);
});
