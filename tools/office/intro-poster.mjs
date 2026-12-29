// Render the empty, unlabelled tour at 100 pixels per world unit. No UI padding or CSS shadow.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const dist = new URL('../../dist/', import.meta.url);
const target = new URL('../../src/assets/intro/office.webp', import.meta.url);
const base = 'http://localhost/pick-your-seat/';
const browser = await chromium.launch();
try {
    const page = await browser.newPage({
        viewport: { width: 1790, height: 1540 },
        reducedMotion: 'reduce'
    });
    // Use the current build directly without starting a server.
    await page.route('**/*', (route) => {
        const url = route.request().url();
        if (!url.startsWith(base)) return route.abort();
        const file = new URL(url.slice(base.length) || 'index.html', dist);
        if (!file.href.startsWith(dist.href)) return route.abort();
        return route.fulfill({ path: fileURLToPath(file) });
    });
    await page.goto(base + '#office');
    await page.addStyleTag({
        content: `
            body, .tour { background: transparent !important }
            .tour > :not(.stage) { display: none !important }
            .tour .stage { inset: 0 !important }
            .tour canvas { filter: none !important }
        `
    });
    await page.locator('.tour .numbers').waitFor({ state: 'attached' });
    const png = await page.locator('.tour canvas').screenshot({ omitBackground: true });
    const encoded = await page.evaluate(async (data) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        if (ctx.getImageData(0, 0, 1, 1).data[3] || !ctx.getImageData(895, 770, 1, 1).data[3])
            throw new Error('Expected an office on a transparent background');
        return canvas.toDataURL('image/webp', 0.8).split(',')[1];
    }, png.toString('base64'));
    await writeFile(target, Buffer.from(encoded, 'base64'));
} finally {
    await browser.close();
}
