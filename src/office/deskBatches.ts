import {
    BoxGeometry,
    type BufferGeometry,
    CylinderGeometry,
    type Group,
    InstancedBufferAttribute,
    InstancedMesh,
    type Material,
    Matrix4,
    PlaneGeometry,
    type Scene,
    SphereGeometry,
    TorusGeometry,
    Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { group } from './model';

type Part = InstancedMesh<BufferGeometry, Material>;

// Once the reveal finishes, each desk stays in place until the whole scene is discarded.
// Append only its new parts. Zooming switches groups without uploading new transforms.
export function createDeskBatches(scene: Scene) {
    const shared = group(scene);
    const near = group(scene);
    const far = group(scene);
    near.visible = false;
    const batches = new Map<string, Part>();
    const local = new Matrix4();
    const matrix = new Matrix4();

    // All of these primitives are unit-sized in the kit. Keep the profiles, colours
    // and placement intact even on a phone where an entire key is less than a pixel.
    const key = new PlaneGeometry().rotateX(-Math.PI / 2).translate(0, 0.5, 0);
    const tube = new CylinderGeometry(1, 1, 1, 8);
    const ring = new TorusGeometry(1, 0.075, 4, 12);
    const ball = new SphereGeometry(1, 6, 4);
    const box = new BoxGeometry();
    const size = new Vector3();
    function simplified(geometry: BufferGeometry) {
        if (geometry.name === 'keycaps') return key;
        if (geometry instanceof CylinderGeometry && geometry.parameters.radialSegments > 8)
            return tube;
        if (geometry instanceof TorusGeometry) return ring;
        if (geometry instanceof SphereGeometry) return ball;
        if (geometry instanceof RoundedBoxGeometry) {
            // Preserve larger curves such as the backpack and pet bed.
            const { width, height, depth } = geometry.parameters;
            if (Math.min(width, height, depth) < 0.05) {
                size.set(width, height, depth);
                return box;
            }
        }
    }

    function append(layer: Group, source: Part, geometry: BufferGeometry) {
        const id = [
            geometry.id,
            source.material.uuid,
            !!source.instanceColor,
            source.castShadow,
            source.receiveShadow
        ].join('/');
        let batch = batches.get(id);
        const offset = batch?.count ?? 0;
        const total = offset + source.count;
        if (!batch || total > batch.instanceMatrix.count) {
            const capacity = 2 ** Math.ceil(Math.log2(total));
            const next = new InstancedMesh(geometry, source.material, capacity);
            next.castShadow = source.castShadow;
            next.receiveShadow = source.receiveShadow;
            if (source.instanceColor)
                next.instanceColor = new InstancedBufferAttribute(
                    new Float32Array(capacity * 3),
                    3
                );
            if (batch) {
                next.instanceMatrix.array.set(batch.instanceMatrix.array);
                if (batch.instanceColor) next.instanceColor!.array.set(batch.instanceColor.array);
                batch.removeFromParent();
                batch.dispose();
            }
            layer.add(next);
            batches.set(id, next);
            batch = next;
        }
        for (let i = 0; i < source.count; i++) {
            source.getMatrixAt(i, matrix);
            matrix.premultiply(local);
            if (geometry === box) matrix.scale(size);
            batch.setMatrixAt(offset + i, matrix);
        }
        if (source.instanceColor && batch.instanceColor) {
            batch.instanceColor.array.set(source.instanceColor.array, offset * 3);
            batch.instanceColor.needsUpdate = true;
        }
        batch.instanceMatrix.needsUpdate = true;
        batch.count = total;
        batch.boundingSphere = null;
        batch.boundingBox = null;
    }

    function add(root: Group) {
        root.updateWorldMatrix(true, true);
        const inverse = scene.matrixWorld.clone().invert();
        root.traverse((part) => {
            if (!(part instanceof InstancedMesh)) return;
            local.multiplyMatrices(inverse, part.matrixWorld);
            const low = simplified(part.geometry);
            append(low ? near : shared, part, part.geometry);
            if (low) append(far, part, low);
            // Only the per-desk instance buffers are obsolete. The kit owns the
            // geometry and materials, now referenced by the shared scene batches.
            part.dispose();
        });
        root.removeFromParent();
        // The rig retains its contact group. Detach it from the discarded desk.
        root.clear();
    }

    function update(pixelsPerUnit: number) {
        // Orthographic projection has a single screen scale across all seats.
        // A small dead band avoids oscillating between detail levels on pinch zoom.
        setDetail(near.visible ? pixelsPerUnit > 64 : pixelsPerUnit >= 72);
    }
    function setDetail(detail: boolean) {
        const previous = near.visible;
        near.visible = detail;
        far.visible = !detail;
        return previous;
    }
    return { add, update, setDetail };
}
