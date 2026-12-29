import { expect, test, type Page } from '@playwright/test';

async function checkIdleMotion(page: Page, animated: boolean) {
    await page.emulateMedia({ reducedMotion: animated ? 'no-preference' : 'reduce' });
    await page.clock.install();
    await page.goto('./');
    const canvas = page.locator('.game-board canvas');
    const start = page.getByRole('button', { name: '시작하기', exact: true });
    await expect(page.locator('.intro.ready')).toBeVisible({ timeout: 20_000 });
    await expect(canvas).toBeVisible();
    await expect(page.locator('.game-board .pin:visible')).toHaveCount(0);
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: '3D 사무실 둘러보기' })).toBeInViewport();
    await page.evaluate('document.fonts.ready');

    // Skip over the poster fade without pausing the game's animation clock.
    await page.clock.fastForward(1000);
    const bounds = await start.boundingBox();
    const first = await canvas.screenshot({ animations: 'disabled' });
    await page.clock.fastForward(800);
    const second = await canvas.screenshot({ animations: 'disabled' });
    expect(!first.equals(second)).toBe(animated);
    expect(await start.boundingBox()).toEqual(bounds);
    return { start, canvas };
}

test('모바일에서 사무실이 움직이고 시작하면 같은 캔버스에 좌석 번호가 나타난다', async ({
    page
}) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const { start, canvas } = await checkIdleMotion(page, true);
    const original = await canvas.evaluateHandle((el) => el);
    await start.click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    await expect(page.locator('.game-board .pin:visible')).toHaveCount(13);
    expect(await canvas.evaluate((el, before) => el === before, original)).toBe(true);
    await original.dispose();
});

test('동작 줄이기에서는 사무실이 정지하고 3D 연결이 끊겨도 다시 시도할 수 있다', async ({
    page
}) => {
    const { start, canvas } = await checkIdleMotion(page, false);
    await canvas.dispatchEvent('webglcontextlost');
    await expect(page.locator('.intro.fallback .poster')).toBeVisible();
    await expect(page.getByRole('link', { name: '3D 사무실 둘러보기' })).toBeVisible();
    await start.click();
    await expect(page.getByRole('alert')).toContainText('WebGL 2');
    await page.getByRole('button', { name: '다시 시도' }).click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13, { timeout: 20_000 });
    await page.getByRole('button', { name: '시작 화면으로' }).click();
    await expect(page.locator('.intro.ready')).toBeVisible({ timeout: 20_000 });
});

test('3D 사무실을 내려받는 동안 정지 화면에서 바로 시작할 수 있다', async ({ page }) => {
    const viewer = '**/assets/viewer-*.js';
    const release = Promise.withResolvers<void>();
    await page.route(viewer, async (route) => {
        await release.promise;
        await route.continue();
    });
    const requested = page.waitForRequest(viewer);
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    await requested;
    const poster = page.locator('.intro .poster');
    await expect(poster).toBeVisible();
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await expect(poster).toBeVisible();
    await expect(page.locator('.member-item:enabled')).toHaveCount(0);
    release.resolve();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13, { timeout: 20_000 });
    await expect(page.locator('.intro')).toBeHidden();
});

test('캐릭터 로딩과 별개로 입장하고 키보드로 마지막 멤버까지 이동할 수 있다', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    // Keep the 3D office still while Chromium scrolls the list with each Tab.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cast = Promise.withResolvers<void>();
    await page.route('**/members*.glb', async (route) => {
        await cast.promise;
        await route.continue();
    });
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.intro.ready')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: '시작하기', exact: true }).press('Enter');
    await expect(page.getByRole('status')).toContainText('사무실을 준비하고 있어요');
    await expect(page.locator('.member-item:disabled')).toHaveCount(13);
    cast.resolve();
    const members = page.locator('.member-item:enabled');
    await expect(members).toHaveCount(13, { timeout: 15_000 });
    await members.first().focus();
    for (let i = 1; i < 13; i++) await page.keyboard.press('Tab');
    await expect(members.last()).toBeFocused();
    await expect(members.last()).toBeInViewport();
});
