// Export only the static shadow casters. No browser, character models or private reference media.
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Matrix4, Scene } from 'three';

const output = process.argv[2];
if (!output) throw new Error('Usage: node tools/office/export.mjs <geometry.json>');

const office = new URL('../../src/office/', import.meta.url);
registerHooks({
    resolve(specifier, context, next) {
        if (context.parentURL?.startsWith(office.href) && /^\.\/\w+$/.test(specifier)) {
            return next(specifier + '.ts', context);
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url === new URL('surfaces.ts', office).href) {
            // Textured meshes still need distinct materials when the room is batched.
            return {
                format: 'module',
                shortCircuit: true,
                source: `import { Texture } from 'three';
                    const blank = () => new Texture();
                    export { blank as oak, blank as softShadow, blank as windowView,
                        blank as desktop, blank as beamGrain, blank as plaster,
                        blank as blind, blank as ceilingLight, blank as floorboards, blank as painted };`
            };
        }
        return next(url, context);
    }
});

const { createKit } = await import('../../src/office/model.ts');
const { createRoom } = await import('../../src/office/room.ts');
const { parseChair, createChairs } = await import('../../src/office/chairs.ts');
const scene = new Scene();
const kit = createKit();
const { walls, floorObjects, animated } = createRoom(scene, kit);
const chair = readFileSync(new URL('chair.glb', office));
const chairs = createChairs(scene, { parts: await parseChair(new Uint8Array(chair).buffer) });
scene.updateMatrixWorld(true);
const batches = [];
const matrix = new Matrix4();
const round = (n) => +n.toFixed(5);
for (const section of [walls, floorObjects, animated, chairs.root]) {
    section.traverseVisible((mesh) => {
        if (!mesh.isInstancedMesh || mesh.material.transparent || mesh.material.isMeshBasicMaterial)
            return;
        const geometry = mesh.geometry;
        const transforms = [];
        for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            transforms.push(matrix.premultiply(mesh.matrixWorld).elements.map(round));
        }
        batches.push({
            wall: section === walls,
            name: geometry.type,
            wood: mesh.material === kit.oakTop,
            pos: Array.from(geometry.attributes.position.array, round),
            idx: geometry.index ? Array.from(geometry.index.array) : null,
            transforms
        });
    });
}
writeFileSync(output, JSON.stringify(batches));
