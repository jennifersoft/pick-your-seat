import { dividerX, fixedWalls, partitions, room, seats } from './layout';
import { CanvasTexture, SRGBColorSpace } from 'three';

export function painted(
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D) => void
) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d')!);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

// Repeatable oak grain, including staggered board joints. No photos from the office are shipped.
export function oak(planks: number) {
    let seed = 41;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const width = planks > 10 ? 2048 : 512;
    const height = planks > 10 ? 2048 : 1024;
    return painted(width, height, (ctx) => {
        const step = width / planks;
        ctx.fillStyle = '#bc9c74';
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < planks; i++) {
            const x = i * step;
            for (let y = -random() * height; y < height;) {
                const length = planks > 10 ? 196 + random() * 246 : height * 2;
                ctx.save();
                ctx.beginPath();
                ctx.rect(x, y, step, length);
                ctx.clip();
                ctx.fillStyle =
                    planks > 10
                        ? 'hsl(' + (33 + random() * 4) + ' 34% ' + (62 + random() * 8) + '%)'
                        : 'hsl(' + (34 + random() * 4) + ' 51% ' + (68 + random() * 6) + '%)';
                ctx.fillRect(x - 1, y - 1, step + 2, length + 2);
                const knot = random() * length + y;
                for (let j = 0; j < step * 2; j++) {
                    const a = x + random() * step;
                    const b = y + random() * length;
                    ctx.strokeStyle = random() > 0.48 ? '#67360911' : '#fff8db1a';
                    ctx.lineWidth = 0.2 + random() * 1.6;
                    ctx.beginPath();
                    ctx.moveTo(a, b);
                    ctx.bezierCurveTo(
                        a - 0.6,
                        knot,
                        a + Math.sin(a) * 2.4,
                        knot + 12,
                        a + random() * 2,
                        b + length * (random() - 0.5)
                    );
                    ctx.stroke();
                }
                ctx.restore();
                ctx.strokeStyle = '#70452835';
                ctx.lineWidth = 1;
                ctx.strokeRect(x, y, step, length);
                y += length;
            }
        }
    });
}

// A painted light map on the floor keeps soft contact shadows even in the cutaway.
// PlaneGeometry's image top edge corresponds to -Z after rotation.
export function floorboards() {
    const texture = oak(62);
    const canvas: HTMLCanvasElement = texture.image;
    const ctx = canvas.getContext('2d')!;
    const { width, depth } = room;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(canvas.width / width, canvas.height / depth);
    function pool(x: number, z: number, rx: number, rz: number, color: string) {
        ctx.save();
        ctx.translate(x, z);
        ctx.scale(rx, rz);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, color);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }
    for (const sign of [-1, 1]) {
        for (const z of [-4.8, -1.6, 1.6, 4.8]) {
            pool(sign * 4.8, z, 2.55, 1.6, sign < 0 ? '#daebff94' : '#f8f4e55a');
            pool(sign * 1.86, z, 1.28, 2.15, '#fff7db42');
            pool(sign * 1.86, z, 0.37, 0.45, '#fffbea35');
        }
    }
    function shade(x: number, z: number, w: number, d: number) {
        const spread = 0.36;
        ctx.save();
        ctx.translate(x, z);
        if (d > w) ctx.rotate(Math.PI / 2);
        const half = Math.max(w, d) / 2;
        const g = ctx.createLinearGradient(0, -spread, 0, spread);
        for (const [position, color] of [
            [0, '#42291000'],
            [0.34, '#42291022'],
            [0.5, '#42291084'],
            [0.66, '#42291022'],
            [1, '#42291000']
        ] as const)
            g.addColorStop(position, color);
        ctx.fillStyle = g;
        ctx.fillRect(-half, -spread, half * 2, 2 * spread);
        ctx.restore();
    }
    for (const sign of [-1, 1]) {
        shade((sign * width) / 2, 0, 0, depth);
        shade(0, (sign * depth) / 2, width, 0);
        for (const [a, b] of partitions(sign)) shade(sign * dividerX, (a + b) / 2, 0, b - a);
    }
    for (const [x, z, w, d] of fixedWalls) shade(x, z, w > d ? w : 0, d > w ? d : 0);
    for (const seat of seats) pool(seat.desk[0], seat.desk[1], 1.48, 0.91, '#37281788');
    pool(0, -2.12, 1.27, 2.95, '#422c1482');
    pool(0, 4.28, 1.8, 0.64, '#35281191');
    return texture;
}

export function windowView() {
    return painted(768, 512, (ctx) => {
        const sky = ctx.createLinearGradient(0, 0, 0, 512);
        sky.addColorStop(0, '#ccdbee');
        sky.addColorStop(0.53, '#f3f8ff');
        sky.addColorStop(1, '#cfdbd9');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 768, 512);
        let seed = 417;
        const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        function branch(x: number, y: number, length: number, angle: number, level: number) {
            const x1 = x + length * Math.sin(angle),
                y1 = y - length * Math.cos(angle);
            ctx.moveTo(x, y);
            ctx.lineTo(x1, y1);
            if (level === 0) return;
            branch(x1, y1, length * 0.74, angle + 0.24 - rand() * 0.48, level - 1);
            branch(
                x1,
                y1,
                length * 0.63,
                angle + (rand() > 0.5 ? 1 : -1) * (0.25 + 0.54 * rand()),
                level - 1
            );
        }
        for (let i = 0; i < 48; i++) {
            ctx.beginPath();
            branch(rand() * 768, 518, 120 + rand() * 156, rand() * 0.49 - 0.24, 6);
            ctx.strokeStyle = i < 37 ? '#7188a422' : '#56758e36';
            ctx.lineWidth = i < 37 ? 1 : 2;
            ctx.stroke();
        }
    });
}

// Three separate translucent pleated shades sit inside each window.
export function blind() {
    return painted(256, 512, (ctx) => {
        const light = ctx.createRadialGradient(132, 235, 0, 132, 235, 312);
        light.addColorStop(0, '#fffefa');
        light.addColorStop(0.71, '#f6f6f1');
        light.addColorStop(1, '#cecac2');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, 256, 512);
        for (let y = 0; y < 512; y += 8) {
            ctx.fillStyle = '#c8bfb933';
            ctx.fillRect(0, y, 256, 2);
            ctx.fillStyle = '#ffffff70';
            ctx.fillRect(0, y + 2, 256, 2);
        }
        for (const x of [15, 240]) {
            ctx.fillStyle = '#c6c3bd60';
            ctx.fillRect(x, 0, 1, 512);
        }
    });
}

export function ceilingLight() {
    return painted(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, '#fff5dfff');
        g.addColorStop(0.18, '#fffaeab0');
        g.addColorStop(0.42, '#fff6d44d');
        g.addColorStop(1, '#ffeab900');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
    });
}

export function softShadow() {
    return painted(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(44,23,8,0.38)');
        g.addColorStop(0.45, 'rgba(55,34,23,0.22)');
        g.addColorStop(1, 'rgba(62,43,25,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
    });
}

export function beamGrain(horizontal: boolean) {
    const surface = painted(128, 1024, (ctx) => {
        ctx.fillStyle = '#b58945';
        ctx.fillRect(0, 0, 128, 1024);
        for (let i = 0; i < 7; i++) {
            ctx.fillStyle = ['#fcd28438', '#68380818', '#ffd59d21', '#673a0030'][i % 4]!;
            ctx.fillRect(19 * i, 0, 19, 1024);
        }
        for (let i = 0; i < 880; i++) {
            const u = Math.sin(i * 23);
            const x = (i * 61) % 128,
                y = (i * 3147) % 1024;
            ctx.strokeStyle = u > 0.1 ? '#90502040' : '#f9cb8d49';
            ctx.lineWidth = 0.35 + (i % 7) * 0.13;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + u * 3, y + 62, x - u * 4, y + 104, x, y + 193 * u);
            ctx.stroke();
        }
        for (let i = 0; i < 12; i++) {
            ctx.fillStyle = '#4e281c75';
            ctx.beginPath();
            ctx.ellipse(
                7 + ((i * 47) % 116),
                55 + ((i * 391) % 930),
                2.8,
                6.8,
                0.3,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }
    });
    surface.center.set(0.5, 0.5);
    if (horizontal) surface.rotation = Math.PI / 2;
    return surface;
}

export function plaster() {
    return painted(32, 512, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, '#e1dbce');
        g.addColorStop(0.09, '#fcfaf6');
        g.addColorStop(0.5, '#fffefa');
        g.addColorStop(0.84, '#f8f7f3');
        g.addColorStop(0.95, '#eae6df');
        g.addColorStop(1, '#a89685');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 512);
    });
}

// A few abstract editor panes give the lit screens depth without showing any real content.
export function desktop(light = false) {
    return painted(512, 300, (ctx) => {
        ctx.fillStyle = light ? '#dbe8ff' : '#1b2636';
        ctx.fillRect(0, 0, 512, 300);
        ctx.fillStyle = '#354159';
        ctx.fillRect(0, 0, 512, 14);
        ctx.fillStyle = light ? '#c2d7fa' : '#242f45';
        ctx.fillRect(4, 18, 96, 278);
        ctx.fillStyle = '#e1e7f6';
        ctx.fillRect(346, 19, 162, 277);
        for (let i = 0; i < 19; i++) {
            ctx.fillStyle = '#637289';
            ctx.fillRect(12, 27 + i * 13, 33 + ((i * 7) % 41), 4);
            ctx.fillStyle = light
                ? '#a4bfec'
                : ['#adbdcd', '#92c3a4', '#a48cbf', '#ccac86'][i % 4]!;
            ctx.fillRect(118 + (i % 4) * 13, 30 + i * 14, 50 + ((i * 47) % 119), 4);
            ctx.fillStyle = '#98a7bf';
            ctx.fillRect(360, 34 + i * 13, 37 + ((i * 17) % 93), 3);
        }
    });
}
