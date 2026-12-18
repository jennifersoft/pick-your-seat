import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--disable-webgl'] } });
test('WebGL 미지원 환경에서 기존 게임으로 돌아갈 수 있다', async ({ page }) => {
    await page.goto('./#office');
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('link', { name: '시작 화면으로 돌아가기' }).click();
    await page.getByText('시작하기', { exact: true }).click();
    await expect(page.getByRole('status')).toContainText('2D로 진행합니다');
    await expect(page.locator('img[src*="/seat/empty_"]')).toHaveCount(13);
    await page.locator('[data-name="david"]').click();
    await page.getByRole('button', { name: '이동 건너뛰기' }).click();
    await page.getByRole('button', { name: '카드 확인' }).click();
    await expect(page.locator('img[src*="/seat/david_"]')).toHaveCount(1);
});
