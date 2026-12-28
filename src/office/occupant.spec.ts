/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { Box3, Scene, Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { NAMES } from '@/components/types';
import { seats } from './layout';
import { parseCharacters, type Cast, type Occupant } from './occupant';
import { createWalk } from './walk';

let createOccupant: Cast;
beforeAll(async () => {
    const data = await readFile('src/office/members.glb');
    createOccupant = await parseCharacters(new Uint8Array(data).buffer);
});

function joint(actor: Occupant, name: string) {
    const bone = actor.mesh.skeleton.getBoneByName(name)!;
    return bone.getWorldPosition(new Vector3());
}

function poseOf(actor: Occupant) {
    actor.root.updateMatrixWorld(true);
    return actor.mesh.skeleton.bones.map((bone) => bone.matrixWorld.toArray());
}

it.each(NAMES)('%s의 Blender 모델이 걸어가거나 이동을 건너뛰어도 같은 자세로 착석한다', (name) => {
    const seat = seats[NAMES.indexOf(name)]!;
    const { duration, sample } = createWalk(seat);
    const actor = createOccupant(new Scene(), name);
    const skipped = createOccupant(new Scene(), name);
    // Blender samples the final 320 ms of settling at 30 fps.
    expect(actor.duration(seat.id) - duration).toBeGreaterThanOrEqual(319);
    expect(actor.duration(seat.id) - duration).toBeLessThan(354);
    expect(actor.mesh.name).toBe(name);
    expect(actor.mesh.geometry.hasAttribute('color')).toBe(true);
    expect(actor.mesh.geometry.hasAttribute('skinWeight')).toBe(true);
    actor.pose(sample(0), seat.id, 0);
    const start = joint(actor, 'Pelvis');
    actor.pose(sample(1300), seat.id, 1300);
    expect(joint(actor, 'Pelvis').distanceTo(start)).toBeGreaterThan(1);
    const walking = new Box3().setFromObject(actor.root, true);
    expect(walking.min.y).toBeGreaterThan(-0.01);
    expect(walking.max.y).toBeGreaterThan(1.7);

    actor.pose(sample(duration - 200), seat.id, duration - 200);
    const lowering = joint(actor, 'Pelvis').y;
    actor.pose(sample(duration), seat.id, actor.duration(seat.id));
    skipped.sit(sample(duration), seat.id);
    expect(poseOf(actor)).toEqual(poseOf(skipped));
    expect(joint(actor, 'Pelvis').y).toBeLessThan(lowering);
    expect(lowering).toBeLessThan(start.y);
    expect(joint(actor, 'HandL').y).toBeCloseTo(seat.id === 12 ? 0.895 : 0.85, 1);
    const seated = new Box3().setFromObject(actor.root, true);
    expect(seated.max.y).toBeLessThan(walking.max.y - 0.15);
    expect(seated.max.y).toBeGreaterThan(1.4);
    expect(actor.root.position.toArray()).toEqual([seat.chair[0], 0, seat.chair[1]]);
});

it('어느 멤버든 모든 좌석에서 같은 뼈대로 이동하고 패널의 인사 동작은 독립적이다', () => {
    const scene = new Scene();
    const geometries = new Set();
    for (const name of NAMES) {
        const actor = createOccupant(scene, name);
        const portrait = createOccupant(scene, name);
        geometries.add(actor.mesh.geometry);
        expect(portrait.mesh.geometry).toBe(actor.mesh.geometry);
        for (const seat of seats) {
            const { duration, sample } = createWalk(seat);
            actor.pose(sample(500), seat.id, 500);
            // One shoe can stay planted in the world. Both must move relative to the hips.
            const stride = joint(actor, 'ShoeR').sub(joint(actor, 'ShoeL'));
            actor.pose(sample(640), seat.id, 640);
            const next = joint(actor, 'ShoeR').sub(joint(actor, 'ShoeL'));
            expect(next.distanceTo(stride)).toBeGreaterThan(0.1);
            actor.sit(sample(duration), seat.id);
            expect(joint(actor, 'Pelvis').y).toBeCloseTo(0.621, 2);
        }
        const seated = poseOf(actor);
        portrait.greet(true, 0);
        const hand = joint(portrait, 'HandR');
        portrait.greet(true, 0.25);
        expect(joint(portrait, 'HandR').distanceTo(hand)).toBeGreaterThan(0.03);
        portrait.greet(false, 0);
        expect(joint(portrait, 'HandR').y).toBeLessThan(hand.y - 0.45);
        expect(poseOf(actor)).toEqual(seated);
    }
    expect(geometries.size).toBe(NAMES.length);
});
