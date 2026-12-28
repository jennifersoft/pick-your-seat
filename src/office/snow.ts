import { MeshBasicMaterial } from 'three';
import { painted } from './surfaces';

// A single winter treeline spans the whole wall, including the gaps between panes.
function winterView() {
    const width = 2560;
    return painted(width, 416, (ctx) => {
        let seed = 321;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const sky = ctx.createLinearGradient(0, 0, 0, 300);
        sky.addColorStop(0, '#6e8fb2');
        sky.addColorStop(0.52, '#a1bcd6');
        sky.addColorStop(0.8, '#f5ebe1');
        sky.addColorStop(1, '#fff2db');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, 416);

        // Fade the distant slopes into the sky. Sweep the branches down from
        // the trunk, catching a broken line of snow on top of the nearer boughs.
        ctx.lineCap = 'round';
        for (const [layer, color] of ['#c1d0de', '#9fb6cb', '#7898b1', '#51758d'].entries()) {
            const ridge = (x: number) =>
                234 + layer * 59 + 19 * Math.sin(x * 0.009 + layer * 2) + 8 * Math.cos(x * 0.023);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, 416);
            for (let x = 0; x <= width; x += 4) ctx.lineTo(x, ridge(x));
            ctx.lineTo(width, 416);
            ctx.fill();
            for (let x = 0; x < width; x += (4 + 3 * layer ** 2) * (0.6 + random())) {
                const h = (22 + 55 * layer) * (0.32 + random() ** 2 * 0.95);
                const top = ridge(x) + 7 - h;
                const spread = 0.1 + random() * 0.12;
                ctx.fillRect(x, top, 1 + layer / 2, h);
                for (let y = h; y > 0; y -= 1 + random() * 3) {
                    const dir = random() < 0.5 ? -1 : 1;
                    const span = (1.5 + y * spread) * (0.45 + random() * 0.65);
                    const base = top + y;
                    const slope = 0.15 + random() * 0.62;
                    ctx.beginPath();
                    ctx.moveTo(x, base);
                    for (let d = 1; d < span; d += 1.5)
                        ctx.lineTo(x + dir * d, base + slope * d + (random() - 0.5) * layer * 2);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1 + layer * 1.2;
                    ctx.stroke();
                    if (layer > 1 && random() < 0.38) {
                        ctx.strokeStyle = '#e6f3ff99';
                        ctx.lineWidth = 0.5 + random() * 1.6;
                        ctx.stroke();
                    }
                }
            }
        }
    });
}

export function snowyWindows() {
    const seconds = { value: 0 };
    const glass = new MeshBasicMaterial({ map: winterView() });
    glass.onBeforeCompile = (shader) => {
        shader.uniforms.snowTime = seconds;
        // Project through the existing instanced glass. The sashes, blinds and
        // furniture occlude the flakes without a transparent overlay or extra passes.
        const varying = 'varying vec3 vPane;\n';
        shader.vertexShader =
            varying +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vPane = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`
            );
        shader.fragmentShader =
            varying +
            `uniform float snowTime;

            float snowfall(vec2 p, float density, float speed, float radius) {
                float t = snowTime * speed;
                vec2 grid = (p + vec2(0.14 * t + 0.024 * sin(snowTime * 0.82), t)) * density;
                vec2 cell = floor(grid);
                vec3 seed = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
                seed += dot(seed, seed.yzx + 33.33);
                vec3 r = fract((seed.xxy + seed.yzz) * seed.zyx);
                vec2 offset = (r.xy - 0.5) * vec2(0.57, 0.72);
                offset.x += 0.11 * sin(snowTime * (1.0 + r.z) + r.y * 6.283);
                float d = length(fract(grid) - 0.5 - offset);
                float size = radius * density * (0.6 + 0.6 * r.z);
                float edge = max(size * 0.45, fwidth(grid.y) * 0.55);
                return (1.0 - smoothstep(size - edge, size + edge, d))
                     * min(1.0, size / edge) * smoothstep(0.10, 0.36, r.z);
            }
            ` +
            shader.fragmentShader.replace(
                '#include <map_fragment>',
                `vec2 ray = isOrthographic
                    ? -vec2(viewMatrix[2][2], viewMatrix[1][2])
                    : normalize(vPane - cameraPosition).zy;
                vec2 pane = vPane.zy - vec2(0.0, 1.54);
                vec2 skyUv = 0.5 + (pane + ray * 0.56) / vec2(15.0, 2.44);
                diffuseColor.rgb = texture2D(map, skyUv).rgb;
                pane.x += vPane.x;
                float farSnow = snowfall(pane + ray * 0.44, 7.5, 0.15, 0.008);
                float midSnow = snowfall(pane + ray * 0.26, 4.8, 0.26, 0.015);
                float nearSnow = snowfall(pane + ray * 0.09, 2.9, 0.42, 0.025);
                float flakes = 0.55 * farSnow + 0.95 * midSnow + 0.88 * nearSnow;
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), min(flakes, 1.0));`
            );
    };
    return { glass, seconds };
}
