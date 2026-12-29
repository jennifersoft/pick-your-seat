import { MeshBasicMaterial, type Texture } from 'three';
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

// A single greyscale canopy keeps the same trunks and sunlit branches in all
// three warm seasons. Leave gaps to see the pine ridge farther down the hill.
function canopy() {
    return painted(1280, 208, (ctx) => {
        let seed = 73;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        ctx.lineCap = 'round';
        for (let x = 0; x < 1320; x += 58 + 50 * random()) {
            const y = 90 + 64 * random();
            ctx.strokeStyle = '#373737';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x + 9, 212);
            ctx.quadraticCurveTo(x - 5, y + 55, x, y);
            ctx.stroke();
            for (const offset of [-1, 1, -0.5, 0.5, 0]) {
                const bx = x + offset * (32 + 15 * random());
                const by = y + Math.abs(offset) * 34 - 12 * random();
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, by + 30);
                ctx.quadraticCurveTo(bx, by + 15, bx, by);
                ctx.stroke();

                const shade = ctx.createLinearGradient(0, by - 26, 0, by + 22);
                shade.addColorStop(0, '#fafafa');
                shade.addColorStop(0.52, '#bfbfbf');
                shade.addColorStop(1, '#686868');
                ctx.fillStyle = shade;
                ctx.beginPath();
                for (let j = 0; j < 30; j++) {
                    const angle = random() * Math.PI * 2;
                    const r = Math.sqrt(random()) * 22;
                    const cx = bx + r * Math.cos(angle) * 1.3;
                    const cy = by + r * Math.sin(angle) * 0.78;
                    ctx.moveTo(cx, cy);
                    ctx.arc(cx, cy, 4 + random() * 9, 0, Math.PI * 2);
                }
                ctx.fill();
            }
        }
    });
}

export function snowyWindows() {
    const seconds = { value: 0 };
    const season = { value: -1 };
    const glass = new MeshBasicMaterial({ map: winterView() });
    // Tours and games with reduced motion need only the original winter texture.
    const foliage = { value: null as Texture | null };
    glass.onBeforeRender = () => {
        if (season.value > 0) foliage.value ??= canopy();
    };
    glass.addEventListener('dispose', () => foliage.value?.dispose());
    glass.onBeforeCompile = (shader) => {
        shader.uniforms.snowTime = seconds;
        shader.uniforms.season = season;
        shader.uniforms.foliage = foliage;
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
            uniform float season;
            uniform sampler2D foliage;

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
                vec3 winter = mix(diffuseColor.rgb, vec3(1.0), min(flakes, 1.0));
                if (season > 0.0 && season < 0.86) {
                    float summer = smoothstep(0.29, 0.40, season);
                    float autumn = smoothstep(0.52, 0.63, season);
                    float warm = smoothstep(0.04, 0.16, season) * (1.0 - smoothstep(0.74, 0.86, season));
                    vec3 sky = mix(vec3(1.0, 0.76, 0.87), vec3(0.20, 0.79, 1.0), summer);
                    sky = mix(sky, vec3(1.0, 0.65, 0.28), autumn);
                    vec3 hills = mix(diffuseColor.rgb, sky, 0.52);
                    vec3 shadow = mix(vec3(0.74, 0.036, 0.16), vec3(0.01, 0.17, 0.047), summer);
                    vec3 sunlit = mix(vec3(1.0, 0.71, 0.87), vec3(0.41, 0.92, 0.13), summer);
                    shadow = mix(shadow, vec3(0.66, 0.018, 0.003), autumn);
                    sunlit = mix(sunlit, vec3(1.0, 0.66, 0.024), autumn);
                    vec4 bough = texture2D(foliage, skyUv - ray * vec2(0.022, 0.13));
                    vec3 leaves = mix(shadow, sunlit, bough.r);
                    leaves = mix(vec3(0.10, 0.047, 0.024), leaves, smoothstep(0.05, 0.13, bough.r));
                    vec3 view = mix(hills, leaves, bough.a);

                    // Petals in spring, russet leaves in autumn. Nothing crosses the glass.
                    vec2 gust = pane + ray * 0.09;
                    gust.x += 0.28 * sin(gust.y * 2.0 + season * 9.0);
                    float drift = snowfall(gust * vec2(0.88, 1.4), 3.1, 0.58, 0.043);
                    vec3 particle = mix(vec3(1.0, 0.89, 0.97), vec3(0.89, 0.068, 0.004), autumn);
                    view = mix(view, particle, drift * (1.0 - summer + autumn));
                    diffuseColor.rgb = mix(winter, view, warm);
                } else {
                    diffuseColor.rgb = winter;
                }`
            );
    };
    return { glass, seconds, season };
}
