import { Color, Group, InstancedMesh, Matrix4, Scene, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { NAMES } from '@/components/types';
import { createDeskBatches } from './deskBatches';
import { createDeskSetup, createFloorSetup } from './deskItems';
import { deskPlacement } from './furniture';
import { seats } from './layout';
import { createKit, disposeModel, group } from './model';

vi.mock('./surfaces', () => {
    const texture = () => new Texture();
    return {
        oak: texture,
        desktop: texture,
        beamGrain: texture,
        plaster: texture,
        windowView: texture,
        softShadow: texture
    };
});

function measure(root: Scene | Group) {
    const visible: InstancedMesh[] = [];
    let count = 0;
    let triangles = 0;
    root.traverseVisible((part) => {
        if (!(part instanceof InstancedMesh)) return;
        visible.push(part);
        count += part.count;
        const geometry = part.geometry;
        triangles += (part.count * (geometry.index ?? geometry.attributes.position!).count) / 3;
    });
    return { visible, count, triangles };
}

it('13명의 책상과 바닥 소품을 묶고, 멀리서는 수량을 유지하면서 디테일만 줄인다', () => {
    const kit = createKit();
    const scene = new Scene();
    const batches = createDeskBatches(scene);
    let originalCalls = 0;
    let originalCount = 0;
    let originalTriangles = 0;
    for (const seat of seats) {
        const { side, x, y, z, yaw } = deskPlacement(seat);
        const root = group(scene, x, 0, z, yaw);
        const name = NAMES[seat.id]!;
        const surface = createDeskSetup(kit, name);
        surface.position.y = y + 0.009;
        root.add(surface);
        const floor = createFloorSetup(kit, name, side);
        if (floor) root.add(floor);
        const before = measure(root);
        originalCalls += before.visible.length;
        originalCount += before.count;
        originalTriangles += before.triangles;
        batches.add(root);
        expect(root.parent).toBeNull();
        batches.update(39);
        expect(measure(scene).count).toBe(originalCount);
    }
    const far = measure(scene);
    expect(far.visible.length).toBeLessThan(originalCalls / 6);
    expect(far.triangles).toBeLessThan(originalTriangles * 0.65);
    batches.update(68);
    expect(measure(scene).triangles).toBe(far.triangles);
    batches.update(86);
    const close = measure(scene);
    expect(close.visible.length).toBeLessThan(originalCalls / 3);
    expect(close.count).toBe(originalCount);
    expect(close.triangles).toBe(originalTriangles);
    batches.update(68);
    expect(measure(scene).triangles).toBe(close.triangles);
    batches.update(39);
    expect(measure(scene).visible).toEqual(far.visible);
    disposeModel(scene);
});

it('배치 버퍼가 커져도 좌석 방향과 높이, 소품 색상, 그림자와 경계가 유지된다', () => {
    const kit = createKit();
    const scene = new Scene();
    const batches = createDeskBatches(scene);
    const expected = [];
    const colors = [0xff2288, 0x33ab12, 0xf9ec84];
    for (const [i, color] of colors.entries()) {
        const root = group(scene, 4 * i, 0, -i, Math.PI * i);
        const surface = group(root, 0, 0.75 + i * 0.05, 0);
        const part = kit.box(surface, color, 0.6, 0.22, 0.07, 0.23, 0.45, 0.38);
        part.updateWorldMatrix(true, false);
        expected.push(part.matrixWorld.clone());
        kit.bake(surface);
        const released = vi.fn();
        const source = surface.children[0] as InstancedMesh;
        source.addEventListener('dispose', released);
        batches.add(root);
        expect(released).toHaveBeenCalledOnce();
        const { visible } = measure(scene);
        expect(visible).toHaveLength(1);
        const batch = visible[0]!;
        expect(batch.castShadow && batch.receiveShadow).toBe(true);
        if (!batch.boundingSphere) batch.computeBoundingSphere();
        for (const [j, pose] of expected.entries()) {
            const matrix = new Matrix4();
            batch.getMatrixAt(j, matrix);
            expect(matrix.elements).toEqual(pose.elements.map((x) => expect.closeTo(x, 5)));
            const center = new Vector3().setFromMatrixPosition(pose);
            expect(batch.boundingSphere!.containsPoint(center)).toBe(true);
            const actual = new Color();
            batch.getColorAt(j, actual);
            expect(actual.getHex()).toBe(colors[j]);
        }
    }
    disposeModel(scene);
});
