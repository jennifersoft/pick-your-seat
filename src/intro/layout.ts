// Coordinates are in CSS pixels from the top left, with one model unit per pixel at scale 1.
export function introLayout(width: number, height: number) {
    const place = (x: number, y: number, scale: number) => ({
        x: x * width,
        y: y * height,
        scale
    });
    if (width <= 610) {
        // Leave the middle of a phone free for the invitation and controls.
        const k = Math.min(1, width / 320, Math.max(0, (height - 230) / 300));
        return {
            blocks: place(0.25, 0.142, 0.59 * k),
            lamp: place(0.777, 0.156, 0.432 * k),
            vase: place(0.205, 0.838, 0.565 * k),
            keys: place(0.734, 0.86, 0.625 * k)
        };
    }

    const span = Math.min(width, height * 1.65, 1600);
    const short = height < 490;
    return {
        blocks: place(short ? 0.24 : 0.438, 0.133, span / 995),
        lamp: place(0.79, 0.503, span / 955),
        vase: place(0.194, 0.794, Math.min(height, width * 1.15, 1250) / 932),
        keys: place(short ? 0.78 : 0.652, 0.863, span / 1065)
    };
}

export type IntroLayout = ReturnType<typeof introLayout>;
