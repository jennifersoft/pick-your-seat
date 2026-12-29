import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.use({ reducedMotion: 'reduce' });

test('둘러보기 화면을 내려받지 못해도 시작 화면으로 돌아가거나 다시 열 수 있다', async ({
    page
}) => {
    const chunk = '**/assets/OfficeTour-*.js';
    await page.route(chunk, (route) => route.abort());
    await page.goto('./?lang=en#office');
    await expect(page.getByRole('alert')).toContainText('Couldn’t open the 3D office.');
    await page.getByRole('link', { name: 'Return to start' }).click();
    await expect(button(page, 'Start')).toBeVisible();
    await page.goto('./?lang=ko#office');
    await expect(page.getByRole('alert')).toContainText('3D 화면을 열 수 없어요.');
    await page.unroute(chunk);
    await button(page, '다시 시도').click();
    await expect(button(page, '자리 번호')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: '시작 화면으로' }).click();
    await button(page, 'English').click();
    await page.goBack();
    await expect(page).toHaveURL(/\?lang=ko#office$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(button(page, '자리 번호')).toBeVisible({ timeout: 15_000 });
});

test('이동 중, 카드가 열렸을 때, 확인 후에 새로고침해도 같은 자리를 유지한다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const now = Date.UTC(2026, 11, 1);
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 60000);
    await page.goto('./');
    await button(page, '시작하기').click();
    const canvas = page.locator('.game-board canvas');
    await expect(canvas).toHaveAttribute('data-desks', { timeout: 20_000 });
    await page.clock.fastForward(50); // Reduced motion starts the game on the first paint.
    const first = page.locator('[data-name="david"]');
    await expect(first).toBeEnabled({ timeout: 15_000 });
    await button(page, '음소거').click();
    await first.evaluate((el) => {
        const random = Math.random;
        try {
            Math.random = () => 0.99;
            el.click();
        } finally {
            Math.random = random;
        }
    });
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await page.reload();
    await expect(canvas).toHaveAttribute('data-walker', 'david', { timeout: 15_000 });
    await expect(button(page, '음소거 해제')).toBeVisible();
    await button(page, '음소거 해제').click();
    await button(page, '이동 건너뛰기').click();
    await page.clock.fastForward(1200);
    await expect(page.getByRole('dialog')).toContainText('R&D의 배꼽');
    await page.reload();
    await expect(page.locator('.member-wrapper progress')).toHaveAttribute('value', '1');
    await page.clock.fastForward(1200);
    await expect(page.getByRole('dialog')).toContainText('R&D의 배꼽');
    await button(page, '카드 확인').click();
    await expect(button(page, '다음 멤버')).toBeFocused();
    // A stale tab can lose the viewer module, not just its models.
    const viewer = '**/assets/viewer-*.js';
    await page.route(viewer, (route) => route.abort());
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('3D 사무실을 열 수 없어요.');
    await page.unroute(viewer);
    await button(page, '새로고침').click();
    await expect(canvas).toHaveAttribute('data-desks', /,david$/, { timeout: 15_000 });
    await expect(canvas).not.toHaveAttribute('data-celebrating');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.member-action strong')).toHaveText('07번');
    await expect(button(page, '음소거')).toBeVisible();
    await button(page, '다음 멤버').click();
    await expect(first).toBeDisabled();
    await expect(page.locator('.member-item:enabled').first()).toBeFocused();
    page.once('dialog', (dialog) => dialog.dismiss());
    await button(page, '시작 화면으로').click();
    await expect(first).toBeDisabled();
    page.once('dialog', (dialog) => dialog.accept());
    await button(page, '시작 화면으로').click();
    await expect(button(page, '시작하기')).toBeVisible();
    await page.reload();
    await expect(button(page, '시작하기')).toBeVisible();
});
