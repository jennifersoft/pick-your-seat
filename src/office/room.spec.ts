import { DirectionalLight, Group, Raycaster, Scene, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { endZ, room, seats, sideX } from './layout';
import { createKit } from './model';
import { createRoom } from './room';
import { SEATS_CARD } from '@/stores/scene';
import { createSeatEffects } from './seatEffects';
import { deskPlacement } from './furniture';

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

it('연출을 중간에 건너뛰어도 다음 멤버의 조명, 창밖, 바닥과 책상 높이가 바뀌지 않는다', () => {
    const scene = new Scene();
    const kit = createKit();
    const model = createRoom(scene, kit);
    const fill = new DirectionalLight(0xe5f1ff, 0.78);
    const color = fill.color.clone();
    const effects = createSeatEffects(scene, kit, model, fill);
    const top = new Group();
    const visible = () => scene.children.filter((part) => part.visible).length;
    const initial = visible();
    for (const id of [12, 8, 7, 3, 9, 12]) {
        const seat = seats[id]!;
        const rest = deskPlacement(seat).y + 0.009;
        top.position.y = rest;
        const sample = (t: number) => effects.play(SEATS_CARD[id]!, seat, top, t);
        sample(0.5);
        if (id === 12) {
            expect(model.lift.position.y).toBeCloseTo(0.28);
            expect(top.position.y - rest).toBeCloseTo(model.lift.position.y);
        } else if (id === 3) expect(model.season.value).toBe(0.5);
        else if (id === 7) expect(visible()).toBeGreaterThan(initial);
        else {
            expect(fill.intensity).toBeGreaterThan(0.78);
            expect(fill.color.b).toBeLessThan(color.b);
        }
        sample(1);
        expect(visible()).toBe(initial);
        expect(fill.intensity).toBe(0.78);
        expect(fill.color).toEqual(color);
        expect(model.season.value).toBe(-1);
        expect(top.position.y).toBe(rest);
        expect(model.lift.position.y).toBe(0);
    }
});
