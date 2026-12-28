import { SRGBColorSpace, TextureLoader, type MeshStandardMaterial, type Texture } from 'three';
import { room } from './layout';
import floorUrl from './lighting/floor.jpg';
import desksUrl from './lighting/desks.jpg';
import frontUrl from './lighting/front.jpg';
import rearUrl from './lighting/rear.jpg';
import oakUrl from './lighting/oak.jpg';

type Surface = 'floor' | 'desks' | 'front' | 'rear';

// The Cycles passes look straight down or straight at an end wall. Project from
// room coordinates so that the 13 instances can share one desk geometry and map.
function projectLight(material: MeshStandardMaterial, map: Texture, surface: Surface) {
    const wall = surface === 'front' || surface === 'rear';
    const xScale = (surface === 'rear' ? -1 : 1) / room.width;
    const uv = wall
        ? `vec2(0.5 + p.x * ${xScale}, p.y / ${room.height})`
        : `vec2(0.5 + p.x * ${xScale}, 0.5 - p.z / ${room.depth})`;
    // Leave the cut edges white and keep sunlight off the underside of the desks.
    const mask = wall
        ? 'abs(normal.z)'
        : surface === 'desks'
          ? 'smoothstep(0.45, 0.92, normal.y)'
          : '1.0';
    const tint = wall
        ? 'vec3 wash = vec3(0.56, 0.54, 0.56) + lightSample * 1.19;'
        : surface === 'floor'
          ? 'vec3 wash = vec3(0.175, 0.177, 0.19) + lightSample * 2.26;'
          : `// Roll off bright window reflections on the white laminate.
             vec3 level = clamp(vec3(0.255, 0.252, 0.26) + lightSample * 1.54, 0.43, 1.3);
             vec3 wash = min(level, 0.72) + 0.28 * (1.0 - exp(-max(level - 0.72, 0.0) * 3.55));`;

    material.customProgramCacheKey = () => 'office-' + surface;
    material.onBeforeCompile = (shader) => {
        shader.uniforms.officeLight = { value: map };
        const varying = 'varying vec3 vOfficeLight;\n';
        shader.vertexShader =
            varying +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
            vec4 p = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
                p = instanceMatrix * p;
            #endif
            p = modelMatrix * p;
            vOfficeLight = vec3(${uv}, ${mask});`
            );
        shader.fragmentShader =
            varying +
            'uniform sampler2D officeLight;\n' +
            shader.fragmentShader.replace(
                '#include <color_fragment>',
                `#include <color_fragment>
            vec3 lightSample = texture2D(officeLight, vOfficeLight.xy).rgb;
            ${tint}
            diffuseColor.rgb *= mix(vec3(1.0), wash, vOfficeLight.z);`
            );
    };
}

export async function loadLighting() {
    const loader = new TextureLoader();
    async function load(url: string) {
        const texture = await loader.loadAsync(url);
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 4;
        return texture;
    }
    try {
        const [floor, desks, front, rear, oak] = await Promise.all([
            load(floorUrl),
            load(desksUrl),
            load(frontUrl),
            load(rearUrl),
            load(oakUrl)
        ]);
        const maps = { floor, desks, front, rear };
        return {
            oak,
            apply(material: MeshStandardMaterial, surface: Surface) {
                projectLight(material, maps[surface], surface);
            },
            dispose() {
                // disposeModel owns the oak colour map. These four live in shader uniforms.
                for (const texture of Object.values(maps)) texture.dispose();
            }
        };
    } catch (error) {
        console.warn('사무실 조명 파일을 불러오지 못해 기본 재질을 사용합니다.', error);
        return undefined;
    }
}

export type Lighting = Awaited<ReturnType<typeof loadLighting>>;
