import { Mesh, Raycaster, Scene, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { endZ, room } from './layout';
import { createKit } from './model';
import { createRoom } from './room';

vi.mock('./surfaces', () => {
    const texture = () => new Texture();
    return {
        oak: texture,
        desktop: texture,
        beamGrain: texture,
        plaster: texture,
        windowView: texture,
        softShadow: texture,
        blind: texture,
        ceilingLight: texture,
        floorboards: texture,
        painted: texture
    };
});

it('출입문이 왼쪽 경첩으로 열리면 발밑부터 머리 위까지 복도가 이어지고 닫으면 가려진다', () => {
    const scene = new Scene();
    const roomModel = createRoom(scene, createKit());
    const { entranceX } = room;
    const ray = new Raycaster();
    const surfaces: Mesh[] = [];
    function update() {
        scene.updateMatrixWorld();
        surfaces.length = 0;
        scene.traverseVisible((part) => {
            if (part instanceof Mesh) surfaces.push(part);
        });
    }
    function frontAt(x: number, height: number) {
        ray.set(new Vector3(entranceX + x, height, -endZ + 1.3), new Vector3(0, 0, -1));
        return ray.intersectObjects(surfaces, false)[0]!.point.z + endZ;
    }
    update();
    const closed = frontAt(0, 1.3);
    expect(closed).toBeCloseTo(0.123);
    roomModel.setEntranceOpen(0.5);
    update();
    expect(frontAt(0, 1.3)).toBeCloseTo(closed + 0.54);
    roomModel.setEntranceOpen(1);
    update();
    // The handle follows the slab onto the plant side of the doorway.
    ray.set(new Vector3(entranceX - 1, 0.967, -endZ + closed + 0.88), new Vector3(1, 0, 0));
    expect(ray.intersectObject(roomModel.front)[0]!.point.x).toBeLessThan(entranceX - 0.63);
    for (const x of [-0.28, 0, 0.28]) {
        for (const height of [0.06, 0.96, 1.6, 2.02]) {
            expect(frontAt(x, height)).toBeCloseTo(-1.15);
        }
    }
    roomModel.setEntranceOpen(0);
    update();
    expect(frontAt(0, 1.3)).toBeCloseTo(closed);
    ray.set(new Vector3(entranceX, 1.3, -endZ - 0.3), new Vector3(0, 0, -1));
    expect(ray.intersectObjects(surfaces, false)).toHaveLength(0);
});
