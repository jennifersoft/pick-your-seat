export type Screen =
    | 'ide'
    | 'split'
    | 'terminal'
    | 'trace'
    | 'metrics'
    | 'docs'
    | 'preview'
    | 'design'
    | 'paw'
    | 'mountain';

// Original 256 × 144 desktop miniatures. Large silhouettes survive the isometric
// overview, with finer detail for zoom and photos. All diagrams and data are synthetic.
export function paintScreen(ctx: CanvasRenderingContext2D, app: Screen) {
    const ink = '#192238',
        paper = '#ecf2fb',
        mint = '#64dabb',
        blue = '#5594ff';
    function block(color: string, x: number, y: number, w: number, h: number) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    }
    function dot(color: string, x: number, y: number, r: number) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }
    function line(color: string, points: number[], width = 3) {
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }
    function rows(x: number, y: number, count: number, width: number, color: string) {
        for (let i = 0; i < count; i++) {
            block(color, x, y + 8 * i, width * (0.55 + ((i * 7) % 11) / 22), 3);
        }
    }

    if (app === 'mountain') {
        const sky = ctx.createLinearGradient(0, 0, 0, 144);
        sky.addColorStop(0, '#556398');
        sky.addColorStop(0.65, '#ffd7bf');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 256, 144);
        dot('#ffebc5', 80, 58, 20);
        function ridge(color: string, path: string) {
            ctx.fillStyle = color;
            ctx.fill(new Path2D(path));
        }
        ridge('#8791b8', 'M0 72L25 58L34 64L51 51L110 94L218 57L256 82V144H0Z');
        ridge('#576290', 'M0 144L144 31L163 55L172 51L256 126V144Z');
        ridge('#353c68', 'M144 31L137 57L149 79L143 85L165 112L256 132L172 51L163 55Z');
        ridge(paper, 'M89 74L144 31L163 55L172 51L196 73L173 65L169 72L141 53L133 66L127 57Z');
        ridge(ink, 'M0 86L44 115L75 113L129 125L183 104L222 107L256 91V144H0Z');
        return;
    }

    const light = app === 'docs' || app === 'preview' || app === 'metrics';
    block(light ? paper : ink, 0, 0, 256, 144);
    block(light ? '#c3d1e5' : '#303951', 0, 0, 256, 13);
    ['#f67f81', '#ffd674', mint].forEach((color, i) => dot(color, 9 + i * 9, 6, 3));
    block(light ? paper : '#697590', 72, 4, 112, 5);

    switch (app) {
        case 'ide':
        case 'split': {
            const split = app === 'split';
            if (split) {
                block('#30214b', 0, 13, 256, 131);
                block('#8067a7', 127, 13, 2, 131);
                block('#693b65', 0, 48, 127, 18);
                block('#275464', 129, 48, 127, 27);
            } else {
                block('#242e46', 0, 13, 52, 131);
                rows(10, 22, 13, 38, '#7e90b0');
                block('#334365', 52, 66, 204, 9);
            }
            for (const x of split ? [9, 137] : [61]) {
                for (let i = 0; i < 13; i++) {
                    const start = x + 7 + (i % 4) * 7;
                    block('#717495', x, 23 + i * 9, 3, 3);
                    block(i % 3 ? mint : '#e599dc', start, 22 + i * 9, 13 + (i % 4) * 3, 4);
                    block(
                        i % 2 ? '#ffc36f' : '#8dbbff',
                        start + 26,
                        22 + i * 9,
                        11 + ((i * 13 + x) % (split ? 39 : 92)),
                        4
                    );
                }
            }
            block(split ? '#8d5be6' : '#2d79ca', 0, 137, 256, 7);
            break;
        }
        case 'terminal':
            block('#101e27', 0, 13, 256, 131);
            for (const y of [23, 68, 112]) {
                line(mint, [12, y, 17, y + 4, 12, y + 8]);
                block(mint, 27, y + 2, 56 + (y % 20), 5);
                if (y < 110) rows(27, y + 14, 3, 116, '#91adb7');
            }
            block('#ffce70', 107, 112, 7, 9);
            for (let i = 0; i < 12; i++) {
                block('#305061', 166, 22 + 9 * i, 78, 5);
                block(i % 5 === 0 ? '#ffce70' : mint, 166, 22 + 9 * i, 18 + ((47 * i) % 60), 5);
            }
            break;
        case 'trace':
            rows(9, 25, 14, 43, '#9aabca');
            for (let i = 0; i < 7; i++) block('#303a54', 59 + i * 31, 13, 1, 131);
            for (let i = 0; i < 7; i++) {
                const x = 60 + i * 21;
                block([blue, mint, '#ffb260'][i % 3]!, x, 24 + i * 16, 90 - i * 8, 7);
                block('#a18ced', x + 8, 32 + i * 16, 28, 5);
            }
            break;
        case 'metrics':
            block('#274568', 0, 13, 28, 131);
            for (let i = 0; i < 5; i++) dot(i ? '#7294af' : mint, 14, 29 + i * 21, 5);
            for (let i = 0; i < 5; i++) block('#c8d5e7', 38, 25 + i * 13, 207, 1);
            line(
                '#21b496',
                [38, 59, 65, 42, 92, 63, 120, 51, 146, 60, 175, 36, 196, 57, 243, 42],
                5
            );
            line(
                '#396ee4',
                [38, 72, 72, 64, 110, 69, 144, 28, 159, 48, 199, 24, 225, 38, 243, 22],
                5
            );
            for (let i = 0; i < 18; i++)
                block(i % 3 ? blue : '#8b70cf', 38 + i * 8, 134, 6, -10 - ((13 * i) % 34));
            dot('#2daea3', 217, 111, 23);
            dot(paper, 217, 111, 14);
            break;
        case 'docs':
            block('#bfcee2', 0, 13, 49, 131);
            rows(7, 26, 11, 38, '#7185a2');
            block(ink, 68, 28, 98, 10);
            rows(68, 50, 4, 180, '#8799b1');
            block('#d4e2f4', 68, 87, 161, 36);
            block(blue, 68, 87, 5, 36);
            rows(82, 94, 3, 143, '#637997');
            break;
        case 'preview':
            block('#3156a0', 13, 23, 230, 67);
            block(paper, 26, 36, 92, 10);
            rows(26, 56, 2, 116, '#c0cae2');
            dot('#6f95ff', 195, 58, 26);
            dot(mint, 179, 53, 18);
            for (let i = 0; i < 3; i++) {
                block(['#376ad2', '#8b70cf', '#24ac91'][i]!, 13 + i * 79, 101, 42, 6);
                rows(13 + i * 79, 115, 3, 68, '#8295ad');
            }
            break;
        case 'design':
        case 'paw': {
            const dog = app === 'paw';
            block(dog ? '#7dbbb4' : '#ded2fa', 38, 21, 165, 115);
            const colors = ['#ffce75', '#f4717a', '#8260d4', '#342e54'];
            colors.forEach((c, i) => dot(c, 18, 33 + i * 25, 8));
            rows(215, 27, 10, 36, '#9aabca');
            if (dog) {
                dot('#fff1cb', 120, 78, 49);
                dot(ink, 120, 92, 20);
                for (const side of [-1, 1]) {
                    dot(ink, 120 + side * 27, 71, 9);
                    dot(ink, 120 + side * 12, 55, 10);
                    dot(ink, 120 + side * 13, 96, 13);
                }
            } else {
                dot(colors[2]!, 103, 81, 35);
                dot(colors[1]!, 141, 79, 34);
                dot(colors[0]!, 122, 63, 29);
                ctx.strokeStyle = '#483489';
                ctx.lineWidth = 2;
                ctx.strokeRect(67, 33, 109, 84);
                for (const x of [67, 176])
                    for (const y of [33, 117]) block(ink, x - 4, y - 4, 8, 8);
            }
            break;
        }
    }
}
