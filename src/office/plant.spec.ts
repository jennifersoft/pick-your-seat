import { Box3, Group, InstancedMesh, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { plant, sprout } from './fixtures';
import { createKit } from './model';

vi.mock('./surfaces', () => {
    const texture = () => new Texture();
    return {
        oak: texture,
        beamGrain: texture,
        plaster: texture,
        windowView: texture,
        softShadow: texture
    };
});

it('8번 화분의 잎만 흔들리고 두 잎 새싹이 자란 뒤 원래의 잎 배치로 돌아간다', () => {
    const kit = createKit();
    const furniture = new Group();
    const animated = new Group();
    const palm = plant(kit, furniture, -1.15, 5.98, true);
    plant(kit, furniture, -2.615, -6.12);
    const show = sprout(kit, furniture, animated, palm);
    kit.bake(furniture);
    const rest = furniture.children
        .filter((child) => child instanceof InstancedMesh)
        .map((mesh) => ({ mesh, matrices: mesh.instanceMatrix.array.slice() }));
    const changed = () =>
        rest.filter(({ mesh, matrices }) =>
            mesh.instanceMatrix.array.some((value, i) => value !== matrices[i])
        );
    const shoot = animated.children[0]!;
    const size = () => new Box3().setFromObject(shoot).getSize(new Vector3());
    expect(shoot.visible).toBe(false);
    show(0.3);
    const bud = size();
    expect(shoot.visible).toBe(true);
    expect(changed()).toHaveLength(1);
    expect(changed()[0]!.mesh.geometry).toBe(palm.blade);
    show(0.68);
    const leaves = size();
    expect(leaves.y).toBeGreaterThan(bud.y * 2);
    expect(leaves.x).toBeGreaterThan(0.5);
    show(0);
    expect(shoot.visible).toBe(false);
    expect(changed()).toHaveLength(0);
    show(0.68);
    expect(size()).toEqual(leaves);
    show(1);
    expect(shoot.visible).toBe(false);
    expect(changed()).toHaveLength(0);
});
