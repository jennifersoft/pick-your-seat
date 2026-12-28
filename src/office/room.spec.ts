import { Raycaster, Scene, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { endZ, room, sideX } from './layout';
import { createKit } from './model';
import { createRoom } from './room';

// Use the game's batched wall geometry without drawing textures on a browser canvas.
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

it('출입문과 뒤편 벽의 양쪽 끝, 창가 벽 윗면에 목재가 겹치지 않는다', () => {
    const scene = new Scene();
    const { front, rear, left, right } = createRoom(scene, createKit());
    scene.updateMatrixWorld();
    // Each exposed plaster face should be hit once, with no timber at the same depth.
    for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
            const origin = new Vector3(side * (sideX + 1), room.height - 0.15, end * (endZ + 0.04));
            const ray = new Raycaster(origin, new Vector3(-side, 0, 0), 0, 1.001);
            expect(ray.intersectObject(end < 0 ? front : rear).length).toBe(1);
        }
        for (const z of [-endZ / 2, 0, endZ / 2]) {
            const origin = new Vector3(side * (sideX + 0.057), room.height + 1, z);
            const ray = new Raycaster(origin, new Vector3(0, -1, 0), 0, 1.001);
            expect(ray.intersectObject(side < 0 ? left : right).length).toBe(1);
        }
    }
});
