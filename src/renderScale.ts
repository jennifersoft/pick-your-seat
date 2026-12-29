type Viewport = Pick<Window, 'innerWidth' | 'innerHeight' | 'devicePixelRatio'>;

// Match the compact game layout, including phones held in landscape.
function compact(viewport: Viewport) {
    return viewport.innerWidth <= 890 || viewport.innerHeight <= 575;
}

export function pixelRatioLimit(viewport: Viewport = window) {
    return Math.min(viewport.devicePixelRatio, compact(viewport) ? 1.5 : 2);
}

// Sample the next animation frame after a render, not the gap between two
// renders. Snow and seated characters deliberately update at only 20 fps.
export function createOfficeScale() {
    let adaptive = false;
    let limit = 1;
    let ratio = 1;
    let elapsed = 0;
    let count = 0;
    let fastWindows = 0;

    function reset() {
        ratio = limit;
        elapsed = count = fastWindows = 0;
        return ratio;
    }

    function resize(viewport: Viewport = window) {
        const maxRatio = pixelRatioLimit(viewport);
        const enabled = compact(viewport) && maxRatio > 1;
        if (limit === maxRatio && adaptive === enabled) return ratio;
        limit = maxRatio;
        adaptive = enabled;
        return reset();
    }

    function sample(ms: number) {
        if (!adaptive || ms <= 0 || ms > 250) return ratio;
        elapsed += ms;
        if (++count < 20) return ratio;
        const average = elapsed / count;
        elapsed = count = 0;
        // Require more headroom to step back up than to step down.
        fastWindows = average < 22 ? fastWindows + 1 : 0;
        if (average > 42) ratio = Math.max(1, ratio - 0.25);
        if (fastWindows === 3) {
            ratio = Math.min(limit, ratio + 0.25);
            fastWindows = 0;
        }
        return ratio;
    }

    return { resize, sample, reset };
}
