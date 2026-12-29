import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--disable-webgl'] } });
test('WebGL 미지원 환경에서 안내를 확인하고 시작 화면으로 돌아갈 수 있다', async ({ page }) => {
    await page.goto('./#office');
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('link', { name: '시작 화면으로 돌아가기' }).click();
    await expect(page.locator('.intro.fallback .poster')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.game-board canvas')).toBeHidden();
    const start = page.getByRole('button', { name: '시작하기', exact: true });
    await start.click();
    await expect(page.getByRole('alert')).toContainText('WebGL 2');
    await page.getByRole('button', { name: '다시 시도' }).click();
    await expect(page.getByRole('alert')).toContainText('WebGL 2');
    await expect(page.locator('.game-board')).toHaveCount(0);
    await expect(page.locator('.member-item:disabled')).toHaveCount(13);
    await page.getByRole('button', { name: '시작 화면으로' }).click();
    await expect(start).toBeVisible();
});
