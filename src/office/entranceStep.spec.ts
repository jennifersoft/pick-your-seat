/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { Box3, Scene, Texture, Vector3 } from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import { NAMES } from '@/components/types';
import { endZ, room, seats } from './layout';
import { createKit } from './model';
import { parseCharacters, type Cast, type Occupant } from './occupant';
import { createWalk } from './walk';

vi.mock('./surfaces', () => {
    const texture = () => new Texture();
    return {
        oak: texture,
        beamGrain: texture,
        plaster: texture,
        softShadow: texture,
        windowView: texture
    };
});

let createOccupant: Cast;
beforeAll(async () => {
    const data = await readFile('src/office/members.glb');
    createOccupant = await parseCharacters(new Uint8Array(data).buffer);
});

function pose(actor: Occupant) {
    actor.root.updateMatrixWorld(true);
    return actor.mesh.skeleton.bones.map((bone) => bone.matrixWorld.toArray());
}

it('모든 멤버가 문 뒤에서 출발해 문틀을 통과하고 첫 걸음과 정확히 이어진다', () => {
    for (const [id, name] of NAMES.entries()) {
        const actor = createOccupant(new Scene(), name);
        const route = createWalk(seats[id]!);
        const start = route.sample(0);
        actor.pose(start, id, 0);
        const ready = pose(actor);
        let previous = -endZ - 0.55;
        for (let i = 0; i <= 20; i++) {
            actor.enter(start, id, i / 20);
            actor.root.updateMatrixWorld(true);
            const bounds = new Box3().setFromObject(actor.mesh, true);
            expect(bounds.min.x, name).toBeGreaterThan(room.entranceX - 0.4);
            expect(bounds.max.x, name).toBeLessThan(room.entranceX + 0.4);
            expect(bounds.max.y, name).toBeLessThan(2.19);
            expect(bounds.min.y, name).toBeGreaterThan(-0.005);
            if (i === 0) expect(bounds.max.z, name).toBeLessThan(-endZ);
            expect(actor.root.position.z - previous).toBeGreaterThanOrEqual(-1e-8);
            previous = actor.root.position.z;
        }
        expect(pose(actor)).toEqual(ready);

        // A skip during either step must not leave the seated skeleton bent.
        actor.enter(start, id, 0.72);
        actor.sit(route.sample(route.duration), id);
        const skipped = pose(actor);
        const fresh = createOccupant(new Scene(), name);
        fresh.sit(route.sample(route.duration), id);
        expect(skipped).toEqual(pose(fresh));
    }
});

it.each([0, 2])('좌석 ID %i의 첫 박자에 맞춰 지지하는 발과 그림자가 고정된다', (id) => {
    const actor = createOccupant(new Scene(), 'david', createKit());
    const start = createWalk(seats[id]!).sample(0);
    const feet = ['ShoeL', 'ShoeR'].map((key) => actor.mesh.skeleton.getBoneByName(key)!);
    const lead = start.beat % 2;
    for (let i = 0; i <= 100; i++) {
        actor.enter(start, id, i / 100);
        for (const [index, bone] of feet.entries()) {
            const shoe = bone.getWorldPosition(new Vector3());
            const shadow = actor.contacts.children[index + 1]!.getWorldPosition(new Vector3());
            expect(shoe.x).toBeCloseTo(shadow.x, 5);
            expect(shoe.z).toBeCloseTo(shadow.z, 5);
            if (index === lead ? i >= 59 : i <= 59) {
                expect(shoe.x).toBeCloseTo(room.entranceX + (index ? -0.123 : 0.123), 3);
                expect(shoe.y).toBeCloseTo(0.109, 3);
                expect(shoe.z).toBeCloseTo(index === lead ? start.position.z : -endZ - 0.55, 3);
            }
            if (i === (index === lead ? 32 : 80)) expect(shoe.y).toBeGreaterThan(0.18);
        }
    }
});
