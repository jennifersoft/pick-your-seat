import {
    Color,
    DoubleSide,
    InstancedMesh,
    MathUtils,
    Matrix4,
    Mesh,
    MeshStandardMaterial,
    RepeatWrapping,
    SRGBColorSpace,
    TextureLoader,
    Vector3,
    type BufferGeometry,
    type Scene,
    type Texture
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { seats } from './layout';
import { group } from './model';
import type { Occupant } from './occupant';

export async function parseChair(buffer: ArrayBuffer) {
    const { scene } = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(buffer, '');
    function geometry(name: string): BufferGeometry {
        const part = scene.getObjectByName(name);
        if (!(part instanceof Mesh)) throw new Error('Missing chair part: ' + name);
        return part.geometry;
    }
    return {
        Base: geometry('Base'),
        Back: geometry('Back'),
        Cushion: geometry('Cushion'),
        Headrest: geometry('Headrest'),
        Mesh: geometry('Mesh')
    };
}

type Chair = Awaited<ReturnType<typeof parseChair>>;
type Template = { parts: Chair; fabric?: Texture; mesh?: Texture };
let pending: Promise<Template> | undefined;

async function loadTemplate() {
    const loader = new TextureLoader();
    async function textile(url: URL) {
        const map = await loader.loadAsync(url.href).catch((error) => {
            console.warn('의자 직물 이미지를 불러오지 못해 단색으로 표시합니다.', error);
            return undefined;
        });
        if (!map) return;
        map.flipY = false;
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 4;
        map.wrapS = map.wrapT = RepeatWrapping;
        return map;
    }
    const [parts, fabric, mesh] = await Promise.all([
        fetch(new URL('./chair.glb', import.meta.url)).then(async (res) => {
            if (!res.ok) throw new Error('Chair download failed (' + res.status + ')');
            return parseChair(await res.arrayBuffer());
        }),
        textile(new URL('./chair-fabric.png', import.meta.url)),
        textile(new URL('./chair-mesh.png', import.meta.url))
    ]);
    return { parts, fabric, mesh };
}

export function loadChairs() {
    return (pending ??= loadTemplate().catch((error) => {
        pending = undefined;
        throw error;
    }));
}

// One draw per part for the whole office. Only the pressed cushion and the
// three pieces sharing the seat's rear hinge ever change between frames.
export function createChairs(scene: Scene, { parts, fabric, mesh }: Template) {
    const root = group(scene);
    const placement = seats.map(({ facing, chair: [x, z] }) =>
        new Matrix4().makeRotationY(facing < 0 ? 0 : Math.PI).setPosition(x, 0, z)
    );
    const frame = new MeshStandardMaterial({ vertexColors: true, roughness: 0.49 });
    const cloth = new MeshStandardMaterial({
        vertexColors: true,
        map: fabric ?? null,
        roughness: 0.96
    });
    const net = new MeshStandardMaterial({
        map: mesh ?? null,
        side: DoubleSide,
        alphaTest: 0.32,
        alphaToCoverage: true,
        roughness: 0.85
    });
    const colors = [0xcac4b9, 0xb3b8ba, 0xddd9cb, 0xaaa9a7].map((c) => new Color(c));
    function instances(name: keyof Chair, material: MeshStandardMaterial) {
        const batch = new InstancedMesh(parts[name], material, seats.length);
        batch.name = name;
        batch.castShadow = batch.receiveShadow = true;
        for (const { id } of seats) {
            batch.setMatrixAt(id, placement[id]!);
            if (material !== frame) batch.setColorAt(id, colors[id % colors.length]!);
        }
        root.add(batch);
        return batch;
    }
    instances('Base', frame);
    const back = [instances('Back', frame), instances('Headrest', cloth), instances('Mesh', net)];
    const cushion = instances('Cushion', cloth);
    const weight = new Mesh(parts.Cushion, cloth);
    for (const { id } of seats) cushion.setMorphAt(id, weight);
    cushion.morphTexture!.needsUpdate = true;
    const pressure = seats.map(() => 0);
    const tilt = seats.map(() => 0);
    const pivot = new Matrix4().makeTranslation(0, 0.45, 0.294);
    const offset = pivot.clone().invert();
    const matrix = new Matrix4();
    const hip = new Vector3();
    const neck = new Vector3();

    function set(id: number, compression: number, lean: number) {
        if (compression !== pressure[id]) {
            pressure[id] = compression;
            weight.morphTargetInfluences![0] = compression;
            cushion.setMorphAt(id, weight);
            cushion.morphTexture!.needsUpdate = true;
        }
        if (lean !== tilt[id]) {
            tilt[id] = lean;
            matrix
                .makeRotationX(lean * 0.11)
                .multiply(offset)
                .premultiply(pivot)
                .premultiply(placement[id]!);
            for (const part of back) {
                part.setMatrixAt(id, matrix);
                part.instanceMatrix.needsUpdate = true;
            }
        }
    }

    // Sample the rig itself so seating, skips, both desk heights and a restored
    // WebGL context all put the same load on the spring without an extra clock.
    function follow(id: number, actor: Occupant) {
        const rig = actor.mesh.skeleton;
        rig.getBoneByName('Pelvis')!.getWorldPosition(hip);
        rig.getBoneByName('Head')!.getWorldPosition(neck);
        const compression = MathUtils.clamp((0.648 - hip.y) / 0.027, 0, 1.45);
        const pitch = Math.atan2((neck.z - hip.z) * seats[id]!.facing, neck.y - hip.y) - 0.016;
        const lean = 1 - MathUtils.smoothstep(pitch, -0.025, 0.15);
        set(id, compression, lean * Math.min(1, compression));
    }

    return { root, set, follow };
}
