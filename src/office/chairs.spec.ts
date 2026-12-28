/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { InstancedMesh, Matrix4, Mesh, Scene, Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { createChairs, parseChair } from './chairs';
import { seats } from './layout';
import { parseCharacters, type Cast } from './occupant';
import { createWalk } from './walk';

let parts: Awaited<ReturnType<typeof parseChair>>;
let createOccupant: Cast;
beforeAll(async () => {
    const file = async (name: string) =>
        new Uint8Array(await readFile('src/office/' + name)).buffer;
    parts = await parseChair(await file('chair.glb'));
    createOccupant = await parseCharacters(await file('members.glb'));
});

function setup() {
    const scene = new Scene();
    const chairs = createChairs(scene, { parts });
    const part = (name: string) => chairs.root.getObjectByName(name) as InstancedMesh;
    const load = new Mesh(parts.Cushion);
    const cushion = part('Cushion');
    function pressure(id: number) {
        cushion.getMorphAt(id, load);
        return load.morphTargetInfluences![0]!;
    }
    function matrix(name: string, id: number) {
        const m = new Matrix4();
        part(name).getMatrixAt(id, m);
        return m;
    }
    return { scene, chairs, cushion, pressure, matrix };
}

it('빈 의자도 처음부터 쿠션이 보이고, 착석한 자리의 쿠션 중앙만 더 깊이 눌린다', () => {
    const { chairs, cushion, pressure } = setup();
    expect(cushion.count).toBe(seats.length);
    expect(cushion.morphTexture!.version).toBeGreaterThan(0);
    expect(parts.Cushion.morphAttributes.position).toHaveLength(1);
    const delta = parts.Cushion.morphAttributes.position![0]!;
    const heights = Array.from({ length: delta.count }, (_, i) => delta.getY(i));
    expect(Math.min(...heights)).toBeCloseTo(-0.027, 3);
    expect(Math.max(...heights)).toBeCloseTo(0, 3);
    chairs.set(3, 1, 0);
    for (const { id } of seats) expect(pressure(id)).toBe(id === 3 ? 1 : 0);
    chairs.set(3, 0, 0);
    expect(pressure(3)).toBe(0);
});

it.each([6, 7, 12])(
    '좌석 ID %i에서 착석 충격이 가라앉고 상체만 따라 등받이와 헤드레스트가 기운다',
    (id) => {
        const { scene, chairs, pressure, matrix } = setup();
        const seat = seats[id]!;
        const actor = createOccupant(scene, 'david');
        const route = createWalk(seat);
        function seatAt(ms: number) {
            actor.pose(route.sample(ms), id, ms);
            chairs.follow(id, actor);
            return pressure(id);
        }
        const rest = matrix('Back', id);
        expect(seatAt(route.duration - 230)).toBe(0);
        expect(seatAt(route.duration)).toBeGreaterThan(1.15);
        expect(seatAt(actor.duration(id))).toBeCloseTo(1, 2);
        actor.atDesk(id, 2000);
        chairs.follow(id, actor);
        const tilted = matrix('Back', id);
        const head = new Vector3(0, 1.193, 0.276).applyMatrix4(tilted);
        expect((head.z - seat.chair[1]) * -seat.facing).toBeGreaterThan(0.325);
        expect(matrix('Headrest', id)).toEqual(tilted);
        expect(matrix('Mesh', id)).toEqual(tilted);
        expect(matrix('Base', id)).toEqual(rest);
        expect(matrix('Cushion', id)).toEqual(rest);
        actor.atDesk(id, 5000);
        chairs.follow(id, actor);
        expect(matrix('Back', id).equals(rest)).toBe(true);
    }
);
