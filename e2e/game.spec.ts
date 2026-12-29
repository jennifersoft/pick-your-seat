import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

const entranceLeadMs = 1700;

// Physical IDs run down the left column, down the right column, then to the printer.
const seatNumbers = ['13', '12', '11', '10', '09', '08', '01', '02', '03', '04', '05', '06', '07'];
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

async function pauseGameClock(page: Page) {
    // Pause before navigation so a slow WebGL startup cannot overshoot pauseAt.
    const time = Date.UTC(2026, 0, 2);
    await page.clock.install({ time });
    await page.clock.pauseAt(time + 60_000);
}

async function startWithPausedClock(page: Page) {
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await expect(page.locator('.game-board canvas')).toHaveAttribute('data-desks', {
        timeout: 20_000
    });
    await page.clock.fastForward(50); // Paint the office before starting the camera move.
    await page.clock.fastForward(850);
    await page.clock.fastForward(50); // Redraw the settled camera and seat labels.
}

async function drawFirstEmptySeat(page: Page, name: string) {
    const member = page.locator(`button[data-name="${name}"]`);
    await expect(member).toBeEnabled();
    // Override only the draw, leaving Three.js and any WebGL retries untouched.
    await member.evaluate((button) => {
        const random = Math.random;
        try {
            Math.random = () => 0;
            button.click();
        } finally {
            Math.random = random;
        }
    });
}

async function checkCharacter(page: Page, name: string) {
    const character = page.locator('.member-action canvas');
    await expect(character).toBeVisible();
    await expect(character).toHaveAttribute('data-member', name);
    await expect(character).toHaveAttribute('width', /^[1-9]\d*$/);
    await expect(page.locator('.office img[src*="/animate/"]')).toHaveCount(0);
    return character;
}

async function downloadFrom(control: Locator) {
    const [download] = await Promise.all([
        control.page().waitForEvent('download', { timeout: 15_000 }),
        control.click()
    ]);
    return download;
}

async function checkDownloads(page: Page) {
    const shared = page.getByRole('button', { name: '공유용', exact: true });
    const entrance = page.getByRole('button', { name: '입구 안내용', exact: true });
    const print = page.getByRole('button', { name: '인쇄', exact: true });
    const link = page.getByRole('link', { name: '이미지 내려받기' });
    const preview = page.getByAltText('좌석 배치도 미리보기');
    async function downloadChart(filename: string, width: number, height: number) {
        await expect(link).toHaveAttribute('download', filename);
        await expect(link).toBeInViewport({ ratio: 1 });
        const download = await downloadFrom(link);
        expect(download.suggestedFilename()).toBe(filename);
        const png = await readFile(await download.path());
        expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
        expect(png.readUInt32BE(16)).toBe(width);
        expect(png.readUInt32BE(20)).toBe(height);
        expect(png.length).toBeGreaterThan(20_000);
        const url = 'data:image/png;base64,' + png.toString('base64');
        expect((await link.getAttribute('href')) === url, filename).toBe(true);
        expect((await preview.getAttribute('src')) === url, filename).toBe(true);
        return url;
    }

    for (const control of [shared, entrance, page.getByRole('button', { name: '게임 다시하기' })]) {
        await expect(control).toBeVisible();
        await expect(control).toBeInViewport({ ratio: 1 });
    }
    await expect(shared).toHaveAttribute('aria-pressed', 'true');
    await expect(entrance).toHaveAttribute('aria-pressed', 'false');
    await expect(print).toHaveCount(0);
    const original = await downloadChart('jennifer-rnd-seats-2026.png', 872, 672);
    await entrance.click();
    await expect(shared).toHaveAttribute('aria-pressed', 'false');
    await expect(entrance).toHaveAttribute('aria-pressed', 'true');
    const poster = await downloadChart('jennifer-rnd-seats-entrance-2026.png', 3508, 2480);
    await expect(print).toBeInViewport({ ratio: 1 });
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#app')).toBeHidden();
    const sheet = page.locator('.entrance-print');
    await expect(sheet).toBeVisible();
    expect((await sheet.getAttribute('src')) === poster).toBe(true);
    await page.emulateMedia({ media: 'screen' });
    await shared.click();
    await expect(sheet).toHaveCount(0);
    await expect(shared).toHaveAttribute('aria-pressed', 'true');
    await expect(entrance).toHaveAttribute('aria-pressed', 'false');
    await expect(link).toHaveAttribute('download', 'jennifer-rnd-seats-2026.png');
    expect((await link.getAttribute('href')) === original).toBe(true);
    expect((await preview.getAttribute('src')) === original).toBe(true);
    await expect(page.getByRole('combobox')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    const open = page.getByRole('button', { name: '미리보기', exact: true });
    await expect(open).toBeInViewport({ ratio: 1 });
    await open.click();
    const dialog = page.getByRole('dialog', { name: '좌석 배치도 미리보기' });
    await expect(dialog.getByRole('listitem')).toHaveCount(13);
    expect((await dialog.locator('img').getAttribute('src')) === original).toBe(true);
    await dialog.getByRole('button', { name: '확대' }).click();
    await expect(dialog.getByRole('button', { name: '화면에 맞추기' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
}

test('입체 시점은 출입문과 생수대 쪽 폭이 같고 회전 후에도 등각 구도로 초기화된다', async ({
    page
}) => {
    // Only camera changes need a render while we measure seat positions on software WebGL.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.getByRole('button', { name: '시작하기' }).click();
    // Wait for the office assets and WebGL setup before measuring the camera.
    await expect(page.locator('.member-item').first()).toBeEnabled({ timeout: 15_000 });
    const pins = page.locator('.game-board [data-seat]');
    await expect(pins.first()).toBeVisible();

    // The four chairs form a rectangle. Its sides should project at ±30°.
    const corners = () =>
        pins.evaluateAll((items) =>
            [1, 7, 4, 10].map((id) => {
                const { left, width, bottom } = items[id].getBoundingClientRect();
                return { x: left + width / 2, y: bottom };
            })
        );
    const initial = await corners();
    const [a, b, c, d] = initial;
    const slope = Math.tan(Math.PI / 6);
    expect((b.y - a.y) / (b.x - a.x)).toBeCloseTo(slope, 3);
    expect((c.y - a.y) / (c.x - a.x)).toBeCloseTo(-slope, 3);
    expect(d.x - c.x).toBeCloseTo(b.x - a.x, 1);
    expect(d.y - c.y).toBeCloseTo(b.y - a.y, 1);

    const canvas = page.locator('.game-board canvas');
    await canvas.dragTo(canvas, {
        sourcePosition: { x: 300, y: 300 },
        targetPosition: { x: 420, y: 340 }
    });
    await expect.poll(corners).not.toEqual(initial);
    await page.getByRole('button', { name: '시점 초기화' }).click();
    await expect.poll(corners).toEqual(initial);
});

test('3D 사무실에서 13명 추첨, 자리별 카드 확인, 오프라인 좌석표 저장과 재시작', async ({
    page
}) => {
    // Keep the desktop layout with fewer pixels to draw in software WebGL.
    // Allow time for all 13 turns plus exports, still bounding each turn and download.
    test.slow();
    await page.setViewportSize({ width: 960, height: 720 });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
        if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await pauseGameClock(page);
    await page.goto('./');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const start = button('시작하기');
    const members = page.locator('.member-item');
    const seated = page.locator('[data-seat][data-member]');
    const canvas = page.locator('.game-board canvas');
    await expect(start).toBeVisible();
    await expect(page.getByText('2D로 시작')).toHaveCount(0);
    await startWithPausedClock(page);
    await expect(canvas).toBeVisible();
    await expect(page.locator('[data-seat]')).toHaveText(seatNumbers);
    await expect(members).toHaveCount(13);
    await expect(members.first()).toBeEnabled();
    const names = await members.evaluateAll((items) =>
        items.map((item) => item.getAttribute('data-name')!)
    );
    const assigned = new Set<number>();
    const desks = Array<string>(13).fill('');
    await expect(canvas).toHaveAttribute('data-desks', desks.join(','));
    async function drawMember(name: string, i: number) {
        const member = page.locator(`button[data-name="${name}"]`);
        await member.click();
        await page.clock.fastForward(1300 + (i === 0 ? entranceLeadMs : 0));
        await expect(canvas).not.toHaveAttribute('data-entrance');
        await expect(button('평면')).toBeDisabled();
        await expect(seated).toHaveCount(i);
        await expect(canvas).toHaveAttribute('data-walker', name);
        await expect(canvas).toHaveAttribute('data-desks', desks.join(','));
        const character = await checkCharacter(page, name);
        if (i === 0) {
            const first = await character.screenshot();
            await page.clock.fastForward(160);
            expect((await character.screenshot()).equals(first)).toBe(false);
        }
        if (i === 0 || i === 12) {
            await page.clock.fastForward(10000);
        } else {
            await button('이동 건너뛰기').click();
        }
        await expect(seated).toHaveCount(i + 1);
        await expect(canvas).not.toHaveAttribute('data-walker');
        const pin = page.locator(`[data-seat][data-member="${name}"]`);
        await expect(pin).toHaveClass(/arrived/);
        const id = Number(await pin.getAttribute('data-seat'));
        desks[id] = name;
        await expect(canvas).toHaveAttribute('data-desks', desks.join(','));
        await expect(canvas).toHaveAttribute('data-revealing', name);
        await expect(canvas).toHaveAttribute('data-effect', cards[id]);
        expect(assigned.has(id)).toBe(false);
        assigned.add(id);
        // The desk finishes appearing before the close-up ends, in either office view.
        await page.clock.fastForward(1100);
        await expect(canvas).not.toHaveAttribute('data-revealing');
        await expect(canvas).toHaveAttribute('data-effect', cards[id]);
        await expect(pin).toBeHidden();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.clock.fastForward(1320); // 2.4 seconds plus one animation frame.
        await expect(canvas).not.toHaveAttribute('data-effect');
        const card = button('카드 확인');
        await expect(card).toBeFocused();
        await expect(card.locator('img')).toHaveAttribute(
            'src',
            './card/' + cards[id] + '.svg?art'
        );
        await expect(
            page.getByRole('dialog', { name: '자리 카드' }).getByRole('heading')
        ).toHaveText(/[가-힣]/);
        await card.click();
        await expect(pin).toBeVisible();
        await checkCharacter(page, name);
        const number = seatNumbers[id] + '번';
        await expect(page.locator('.member-action strong')).toHaveText(number);
        await expect(button('게임 다시하기')).toHaveCount(0);
        // An open game must still export its results after a new deployment removes old assets.
        if (i === 12) await page.context().setOffline(true);
        await button(i === 12 ? '결과 보기' : '다음 멤버').click();
        if (i < 12) {
            await expect(member).toBeDisabled();
            await expect(member).toContainText(number);
        }
        if (i === 5) await button('평면').click();
    }
    for (const [i, name] of names.entries()) {
        await test.step(`${i + 1}번째 ${name} 추첨과 카드 확인`, () => drawMember(name, i), {
            timeout: 15_000
        });
    }
    await expect(page.getByText('모두 자리를 찾으셨네요.')).toBeVisible();
    await expect(canvas).toHaveAttribute('data-finale', '13');
    await expect(button('입체')).toHaveAttribute('aria-pressed', 'true');
    const labels = page.locator('.game-board canvas + div');
    await expect(labels).toHaveCSS('opacity', '0');
    await page.clock.fastForward(1000);
    const waving = await canvas.screenshot();
    await page.clock.fastForward(1000);
    expect((await canvas.screenshot()).equals(waving)).toBe(false);
    await page.clock.fastForward(1400);
    await expect(canvas).not.toHaveAttribute('data-finale');
    await expect(labels).toHaveCSS('opacity', '1');
    await expect(canvas).toHaveAttribute('data-desks', desks.join(','));
    const finished = await canvas.screenshot();
    await page.clock.fastForward(3500);
    expect((await canvas.screenshot()).equals(finished)).toBe(true);
    await page.clock.resume();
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
    await test.step(
        '오프라인에서 공유용과 입구 안내용 좌석표 내려받기',
        () => checkDownloads(page),
        {
            timeout: 15_000
        }
    );
    await test.step('확대한 평면 시점을 유지하며 오프라인에서 사무실 단체사진 저장', async () => {
        await button('평면').click();
        await button('확대').click();
        const photo = button('단체사진 저장');
        await expect(photo).toBeInViewport({ ratio: 1 });
        // The zoom control overlays the canvas. Leave its hover state before comparing.
        await photo.hover();
        const plan = await canvas.screenshot();
        const download = await downloadFrom(photo);
        expect(download.suggestedFilename()).toBe('jennifer-rnd-group-2026.png');
        const png = await readFile(await download.path());
        expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
        expect(png.readUInt32BE(16)).toBe(2400);
        expect(png.readUInt32BE(20)).toBe(1800);
        expect(png.length).toBeGreaterThan(500_000);
        await expect(button('평면')).toHaveAttribute('aria-pressed', 'true');
        expect((await canvas.screenshot()).equals(plan)).toBe(true);
    });
    await page.context().setOffline(false);
    page.once('dialog', (dialog) => dialog.accept());
    await button('게임 다시하기').click();
    await expect(start).toBeVisible();
    await page.clock.fastForward(1000);
    await start.click();
    await expect(page.locator('.member-item:enabled')).toHaveCount(13);
    await expect(canvas).toHaveAttribute('data-desks', desks.fill('').join(','));
    await expect(seated).toHaveCount(0);
    await expect(canvas).not.toHaveAttribute('data-walker');
    await expect(page.locator('[data-seat]')).toHaveCount(13);
    expect(errors).toEqual([]);
});

test('착석 5초 이후에도 동작을 이어가고 동작 줄이기를 켜면 멈춘다', async ({ page }) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    async function changeMotion(reducedMotion: 'reduce' | 'no-preference') {
        // Chromium dispatches this event independently of the paused animation clock.
        const change = await page.evaluateHandle<{ ready: Promise<void> }>(`({
            ready: new Promise(resolve => matchMedia('(prefers-reduced-motion: reduce)')
                .addEventListener('change', () => resolve(), { once: true }))
        })`);
        await page.emulateMedia({ reducedMotion });
        await change.evaluate(({ ready }) => ready);
        await change.dispose();
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await pauseGameClock(page);
    await page.goto('./');
    await startWithPausedClock(page);
    const member = page.locator('[data-name="david"]');
    const canvas = page.locator('.game-board canvas');
    await expect(member).toBeEnabled();
    await member.click();
    await page.clock.fastForward(800);
    await expect(canvas).toHaveAttribute('data-entrance', 'opening');
    await changeMotion('reduce');
    await page.clock.fastForward(50);
    await expect(canvas).not.toHaveAttribute('data-entrance');
    await changeMotion('no-preference');
    await page.clock.fastForward(50);
    await expect(canvas).not.toHaveAttribute('data-entrance');
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await button('이동 건너뛰기').click();
    await button('카드 보기').click();
    await button('카드 확인').click();
    await button('다음 멤버').click();

    // Keep snow out of the image comparison so only the seated member can move.
    await button('평면').click();
    async function expectDeskMotion(baseline: Buffer) {
        // A member can rest for up to 3.4 s between gestures. Sample across that gap.
        for (let i = 0; i < 6; i++) {
            await page.clock.fastForward(800);
            if (!(await canvas.screenshot()).equals(baseline)) return;
        }
        throw new Error('4.8초 동안 착석한 멤버의 움직임이 없습니다.');
    }
    await expect(canvas).not.toHaveAttribute('data-celebrating');
    await page.clock.fastForward(5500);
    await expectDeskMotion(await canvas.screenshot());
    await changeMotion('reduce');
    await page.clock.fastForward(500);
    const still = await canvas.screenshot();
    await page.clock.fastForward(6000);
    expect((await canvas.screenshot()).equals(still)).toBe(true);
    await changeMotion('no-preference');
    await expectDeskMotion(still);
});

test('카드를 닫은 뒤 한 번만 사무실과 패널에서 함께 기뻐하고 복구해도 반복하지 않는다', async ({
    page
}) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await pauseGameClock(page);
    await page.goto('./');
    await startWithPausedClock(page);
    await drawFirstEmptySeat(page, 'david');
    const portrait = await checkCharacter(page, 'david');
    const office = page.locator('.game-board canvas');
    await page.clock.fastForward(1300);
    await expect(office).toHaveAttribute('data-entrance', 'entering');
    await button('이동 건너뛰기').click();
    await expect(office).not.toHaveAttribute('data-entrance');
    await expect(office).not.toHaveAttribute('data-walker');
    await expect(office).toHaveAttribute('data-effect', 'independent');
    await page.clock.fastForward(2500);
    await expect(button('카드 확인')).toBeFocused();
    // Leave the card open longer than the entire reaction.
    await page.clock.fastForward(3500);
    await expect(office).not.toHaveAttribute('data-celebrating');
    await button('카드 확인').click();
    // Exclude snow and camera movement from the office frame comparison.
    await button('평면').click();
    await page.clock.fastForward(30);
    const seated = await office.screenshot();
    const initial = await portrait.screenshot();
    await page.clock.fastForward(540);
    await page.clock.fastForward(30);
    await expect(office).toHaveAttribute('data-celebrating', 'david');
    expect((await office.screenshot()).equals(seated)).toBe(false);
    const reacting = await portrait.screenshot();
    expect(reacting.equals(initial)).toBe(false);
    await expect(button('다음 멤버')).toBeEnabled();
    // Resume from the shared card-close time after rebuilding the office.
    await office.dispatchEvent('webglcontextlost');
    await button('다시 시도').click();
    await expect(office).toHaveAttribute('data-desks', /^david,/);
    await page.clock.fastForward(400);
    await expect(office).toHaveAttribute('data-celebrating', 'david');
    await page.clock.fastForward(1000);
    await expect(office).not.toHaveAttribute('data-celebrating');
    const settled = await portrait.screenshot();
    expect(settled.equals(reacting)).toBe(false);
    await page.clock.fastForward(700);
    expect((await portrait.screenshot()).equals(settled)).toBe(true);

    await portrait.dispatchEvent('webglcontextlost');
    await expect(page.locator('.member-action img[src$="david.svg"]')).toBeVisible();
    await portrait.dispatchEvent('webglcontextrestored');
    await checkCharacter(page, 'david');
    const restored = await portrait.screenshot();
    await page.clock.fastForward(600);
    expect((await portrait.screenshot()).equals(restored)).toBe(true);
});

test('작은 화면의 멤버 패널은 동작 줄이기를 따르고 3D 연결을 독립적으로 복구한다', async ({
    page
}) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await pauseGameClock(page);
    await page.goto('./');
    await startWithPausedClock(page);
    const member = page.locator('[data-name="potato"]');
    await expect(member).toBeEnabled();
    await member.click();
    const portrait = await checkCharacter(page, 'potato');
    const skip = page.getByRole('button', { name: '이동 건너뛰기' });
    await expect(portrait).toBeInViewport({ ratio: 1 });
    await expect(skip).toBeInViewport({ ratio: 1 });
    const first = await portrait.screenshot();
    await page.clock.fastForward(320);
    await expect(page.locator('.game-board canvas')).not.toHaveAttribute('data-entrance');
    expect((await portrait.screenshot()).equals(first)).toBe(true);

    await portrait.dispatchEvent('webglcontextlost');
    await expect(page.locator('.member-action img[src$="potato.svg"]')).toBeVisible();
    await expect(page.locator('.game-board canvas')).toHaveAttribute('data-walker', 'potato');
    await portrait.dispatchEvent('webglcontextrestored');
    await checkCharacter(page, 'potato');
    await skip.click();
    await expect(page.locator('.pin[data-member="potato"]')).toHaveCount(1);
    await expect(page.locator('.game-board canvas')).toHaveAttribute('data-desks', /potato/);
    await expect(page.locator('.game-board canvas')).not.toHaveAttribute('data-revealing');
    await expect(page.locator('.game-board canvas')).not.toHaveAttribute('data-effect');
    await expect(page.getByRole('button', { name: '카드 보기' })).toHaveCount(0);
    const confirm = page.getByRole('button', { name: '카드 확인' });
    await expect(confirm).toBeFocused();
    await confirm.click();
    const confirmed = await portrait.screenshot();
    await page.clock.fastForward(600);
    await expect(page.locator('.game-board canvas')).not.toHaveAttribute('data-celebrating');
    expect((await portrait.screenshot()).equals(confirmed)).toBe(true);
});

test('새 게임마다 첫 멤버가 문을 열고 입체와 평면 모두 13번 자리에 같은 시간에 도착한다', async ({
    page
}) => {
    await pauseGameClock(page);
    await page.goto('./');
    const canvas = page.locator('.game-board canvas');
    for (const name of ['potato', 'albert']) {
        await startWithPausedClock(page);
        const plan = page.getByRole('button', { name: '평면', exact: true });
        if (name === 'albert') await plan.click();
        await drawFirstEmptySeat(page, name);
        await expect(canvas).toHaveAttribute('data-walker', name);
        await page.clock.fastForward(200);
        await expect(canvas).toHaveAttribute('data-entrance', 'approach');
        await page.clock.fastForward(600);
        await expect(canvas).toHaveAttribute('data-entrance', 'opening');
        await page.clock.fastForward(500);
        await expect(canvas).toHaveAttribute('data-entrance', 'entering');
        await page.clock.fastForward(1100);
        await expect(canvas).toHaveAttribute('data-entrance', 'closing');
        await page.clock.fastForward(600);
        await expect(canvas).not.toHaveAttribute('data-entrance');
        await expect(plan).toHaveAttribute('aria-pressed', String(name === 'albert'));
        await expect(page.locator('.pin[data-member]')).toHaveCount(0);
        // The longest walk includes a sidestep and finishes settling at 10.6 s.
        await page.clock.fastForward(entranceLeadMs + 10500 - 3000);
        await expect(canvas).toHaveAttribute('data-walker', name);
        await page.clock.fastForward(200);
        await expect(canvas).not.toHaveAttribute('data-walker');
        await expect(page.locator('[data-seat="0"]')).toHaveAttribute('data-member', name);
        await expect(canvas).toHaveAttribute('data-effect', 'independent');
        const show = page.getByRole('button', { name: '카드 보기' });
        await expect(show).toBeFocused();
        if (name === 'potato') await show.click();
        else await page.keyboard.press('Escape');
        await expect(canvas).not.toHaveAttribute('data-effect');
        await expect(canvas).not.toHaveAttribute('data-revealing');
        await expect(page.getByRole('dialog')).toContainText('은둔자');
        const confirm = page.getByRole('button', { name: '카드 확인' });
        await expect(confirm).toBeFocused();
        await confirm.click();
        await expect(plan).toHaveAttribute('aria-pressed', String(name === 'albert'));
        await expect(page.locator('.member-action strong')).toHaveText('13번');
        await expect(page.getByRole('button', { name: '다음 멤버' })).toBeFocused();
        // Reloading would restore this assignment. End the round before testing the same seat.
        page.once('dialog', (dialog) => dialog.accept());
        await page.getByRole('button', { name: '시작 화면으로' }).click();
    }
});

test('첫 입장 도중 3D를 복구하거나 새로고침해도 문을 다시 열지 않고 같은 자리에 한 번만 앉는다', async ({
    page
}) => {
    await pauseGameClock(page);
    await page.goto('./');
    await startWithPausedClock(page);
    const canvas = page.locator('.game-board canvas');
    await drawFirstEmptySeat(page, 'david');
    await page.clock.fastForward(1300);
    await expect(canvas).toHaveAttribute('data-entrance', 'entering');
    await canvas.dispatchEvent('webglcontextlost');
    await page.getByRole('button', { name: '다시 시도' }).click();
    await expect(canvas).toHaveAttribute('data-walker', 'david', { timeout: 15_000 });
    await page.clock.fastForward(800);
    await expect(canvas).not.toHaveAttribute('data-entrance');
    await page.reload();
    await expect(canvas).toHaveAttribute('data-walker', 'david', { timeout: 15_000 });
    await page.clock.fastForward(800);
    await expect(canvas).not.toHaveAttribute('data-entrance');
    await page.getByRole('button', { name: '이동 건너뛰기' }).click();
    await page.clock.fastForward(2500);
    await expect(page.getByRole('dialog')).toContainText('은둔자');
    await page.getByRole('button', { name: '카드 확인' }).click();
    await page.clock.fastForward(13000);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.pin[data-member]')).toHaveCount(1);
    await expect(page.locator('[data-seat="0"]')).toHaveAttribute('data-member', 'david');
});

test('모바일에서 이동 및 자리 연출 중 3D 연결이 끊겨도 배정을 유지하고 카드를 한 번만 연다', async ({
    page
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await pauseGameClock(page);
    await page.goto('./#office');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const canvas = page.locator('.game-board canvas');
    const yoha = page.locator('.pin[data-member="yoha"]');
    await button('게임 시작').click();
    await expect(canvas).toBeVisible();
    await page.locator('[data-name="yoha"]').click();
    await button('이동 건너뛰기').click();
    await page.clock.fastForward(1100);
    await button('카드 보기').click();
    await button('카드 확인').click();
    await checkCharacter(page, 'yoha');
    const id = await yoha.getAttribute('data-seat');
    await button('다음 멤버').click();
    await drawFirstEmptySeat(page, 'david');
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await page.clock.fastForward(500);
    await canvas.dispatchEvent('webglcontextlost');
    await expect(page.getByRole('alert')).toContainText('WebGL 2');
    await expect(canvas).toHaveCount(0);
    await button('다시 시도').click();
    await expect(canvas).toHaveAttribute('data-walker', 'david');
    await page.clock.fastForward(500);
    await checkCharacter(page, 'david');
    await expect(yoha).toHaveAttribute('data-seat', id!);
    const restored = (await canvas.getAttribute('data-desks'))!.split(',');
    expect(restored[Number(id)]).toBe('yoha');
    expect(restored.filter(Boolean)).toEqual(['yoha']);
    await expect(canvas).not.toHaveAttribute('data-revealing');
    await button('이동 건너뛰기').click();
    await page.clock.fastForward(1100);
    const davidId = id === '0' ? 1 : 0;
    await expect(canvas).toHaveAttribute('data-effect', cards[davidId]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await canvas.dispatchEvent('webglcontextlost');
    await expect(button('카드 확인')).toBeFocused();
    await expect(button('카드 확인').locator('img')).toHaveAttribute(
        'src',
        './card/' + cards[davidId] + '.svg?art'
    );
    await button('카드 확인').click();
    await expect(page.getByRole('alert')).toContainText('WebGL 2');
    await button('다시 시도').click();
    restored[davidId] = 'david';
    await expect(canvas).toHaveAttribute('data-desks', restored.join(','));
    await expect(canvas).not.toHaveAttribute('data-effect');
    await page.clock.fastForward(2500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.member-action strong')).toHaveText(seatNumbers[davidId] + '번');
    await button('다음 멤버').click();
    await expect(yoha).toBeVisible();
    await expect(page.locator('.pin[data-member="david"]')).toHaveAttribute(
        'data-seat',
        String(davidId)
    );
    await expect(page.locator('.member-item:disabled')).toHaveCount(2);
    await expect(page.locator('.member-item:enabled')).toHaveCount(11);
});

test('캐릭터 파일 로드 실패 후 다시 시도하면 사무실과 패널이 한 파일을 공유한다', async ({
    page
}) => {
    let requests = 0;
    await page.route('**/members*.glb', (route) => {
        requests++;
        return requests === 1 ? route.abort() : route.continue();
    });
    await page.goto('./');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('시작하기').click();
    await expect(page.getByRole('alert')).toContainText('인터넷 연결');
    await expect(page.locator('.member-item:disabled')).toHaveCount(13);
    await button('다시 시도').click();
    await page.locator('[data-name="david"]').click();
    await checkCharacter(page, 'david');
    expect(requests).toBe(2);
});

test('옆자리 멤버가 착석하면 먼저 앉은 멤버가 인사하고 카드를 닫은 뒤 업무로 돌아간다', async ({
    page
}) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const canvas = page.locator('.game-board canvas');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await pauseGameClock(page);
    await page.goto('./');
    await startWithPausedClock(page);
    await drawFirstEmptySeat(page, 'david');
    await button('이동 건너뛰기').click();
    await expect(canvas).toHaveAttribute('data-desks', /^david,/);
    await expect(canvas).not.toHaveAttribute('data-neighbors');
    await button('카드 보기').click();
    await button('카드 확인').click();
    await button('다음 멤버').click();

    await drawFirstEmptySeat(page, 'potato');
    await expect(canvas).not.toHaveAttribute('data-neighbors');
    await button('이동 건너뛰기').click();
    await expect(canvas).toHaveAttribute('data-desks', /^david,potato,/);
    await expect(canvas).toHaveAttribute('data-neighbors', '0');
    await page.clock.fastForward(2500);
    await expect(button('카드 확인')).toBeFocused();
    // Reading the card should not use up the greeting.
    await page.clock.fastForward(3500);
    await button('카드 확인').click();
    await page.clock.fastForward(500);
    await expect(canvas).toHaveAttribute('data-neighbors', '0');
    await page.clock.fastForward(1500);
    await expect(canvas).not.toHaveAttribute('data-neighbors');
});
