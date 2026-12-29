import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.use({ reducedMotion: 'reduce' });

test('직접 고른 언어는 유지하고 공유 링크는 이번 방문에만 우선한다', async ({ page }) => {
    await page.goto('./?from=test');
    await expect(button(page, '한국어')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'English').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(button(page, 'Start')).toBeVisible();
    await expect(page).toHaveURL(/\?from=test&lang=en$/);
    await page.goto('./?lang=ko');
    await expect(button(page, '시작하기')).toBeVisible();
    await page.goto('./');
    await expect(button(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    await button(page, '한국어').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(button(page, '시작하기')).toBeVisible();
});

test('모바일 영문 둘러보기에서 8개 시점과 좌석을 선택하고 게임으로 이동한다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('./?lang=en#office');
    const views = page.getByRole('navigation', { name: 'Office views' }).getByRole('button');
    // The view controls appear after the first WebGL render, which can be slow in CI.
    await expect(views).toHaveCount(8, { timeout: 15_000 });
    await page.evaluate('document.fonts.ready');
    for (const view of await views.all()) await expect(view).toBeInViewport({ ratio: 1 });
    await button(page, 'Floor plan').click();
    await button(page, 'Seats').click();
    await expect(page.getByRole('button', { name: /^Seat \d\d$/ })).toHaveCount(13);
    await button(page, 'Seat 07').click();
    await expect(button(page, 'Walk from entrance')).toBeInViewport({ ratio: 1 });
    await button(page, 'Clear seat selection').click();
    await button(page, 'Start').click();
    await expect(page.getByRole('heading', { name: 'Choose a member' })).toBeVisible();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13, { timeout: 15_000 });
    await button(page, 'Back to start').click();
    await expect(page.getByRole('link', { name: 'Explore the 3D office' })).toBeVisible();
});

test.describe('영문 브라우저', () => {
    test.use({ locale: 'en-US' });
    test('13명 추첨, 6가지 영문 카드, 오프라인 좌석표와 재시작', async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: 390, height: 844 });
        const time = Date.UTC(2027, 0, 2);
        await page.clock.install({ time });
        await page.clock.pauseAt(time + 60000);
        await page.goto('./');
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await button(page, 'Start').click();
        await expect(page.locator('.game-board canvas')).toHaveAttribute('data-desks', {
            timeout: 20_000
        });
        await page.clock.fastForward(50); // Reduced motion starts the game on the first paint.
        const unseated = page.locator('.member-item:enabled');
        await expect(unseated).toHaveCount(13, { timeout: 15_000 });
        const card = page.getByRole('dialog', { name: 'Seat card' });
        const titles = new Set<string>();
        for (let i = 0; i < 13; i++) {
            await expect(unseated).toHaveCount(13 - i);
            await unseated.first().click();
            await expect(page.getByRole('heading', { name: 'Drawing a seat' })).toBeVisible();
            await button(page, 'Skip walk').click();
            await page.clock.fastForward(1100);
            await expect(card).toBeVisible();
            await expect(card).not.toContainText(/[가-힣]/);
            titles.add(await card.getByRole('heading').innerText());
            await expect(button(page, 'Got it')).toBeFocused();
            if (i === 0) await page.keyboard.press('Escape');
            else await button(page, 'Got it').click();
            await expect(page.locator('.member-action p')).toHaveText(/^You got seat \d\d!$/);
            await expect(button(page, i === 12 ? 'View results' : 'Next member')).toBeFocused();
            if (i === 12) await page.context().setOffline(true);
            await button(page, i === 12 ? 'View results' : 'Next member').click();
        }
        expect(titles.size).toBe(6);
        await expect(page.getByText('Everyone has a seat!')).toBeVisible();
        await expect(page.locator('.game-board canvas')).not.toHaveAttribute('data-finale');
        await expect(button(page, 'Save group photo')).toBeEnabled();
        await expect(page.locator('body')).not.toContainText(/[가-힣]/);
        const link = page.getByRole('link', { name: 'Download PNG' });
        for (const [label, suffix] of [
            ['For sharing', ''],
            ['Entrance sign', '-entrance']
        ] as const) {
            await button(page, label).click();
            const download = page.waitForEvent('download');
            await link.click();
            expect((await download).suggestedFilename()).toBe(
                'jennifer-rnd-seats' + suffix + '-2027.png'
            );
        }
        await expect(button(page, 'Print')).toBeInViewport();
        await expect(page.getByRole('combobox')).toHaveCount(0);
        const original = await link.getAttribute('href');
        expect((await page.locator('.entrance-print').getAttribute('src')) === original).toBe(true);
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await button(page, 'Preview').click();
        const preview = page.getByRole('dialog', { name: 'Seating chart preview' });
        expect((await preview.locator('img').getAttribute('src')) === original).toBe(true);
        await expect(preview.getByRole('listitem').last()).toBeInViewport();
        await button(page, 'Close preview').click();
        await expect(preview).toHaveCount(0);
        await page.context().setOffline(false);
        page.once('dialog', (dialog) => dialog.dismiss());
        await button(page, 'Play again').click();
        await expect(button(page, 'Play again')).toBeVisible();
        const pins = page.locator('.pin[data-member]');
        const names = await pins.allTextContents();
        expect(names).toHaveLength(13);
        await page.reload();
        await expect(pins).toHaveCount(13);
        expect(await pins.allTextContents()).toEqual(names);
        await expect(link).toHaveAttribute('download', 'jennifer-rnd-seats-2027.png');
        page.once('dialog', (dialog) => dialog.accept());
        await button(page, 'Play again').click();
        await page.reload();
        await expect(button(page, 'Start')).toBeVisible();
    });
});
