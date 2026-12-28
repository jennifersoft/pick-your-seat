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

it('어느 멤버든 모든 좌석에서 같은 뼈대로 이동하고 패널의 인사와 당첨 동작은 독립적이다', () => {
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
        portrait.confirm(0.6);
        expect(poseOf(actor)).toEqual(seated);
    }
    expect(geometries.size).toBe(NAMES.length);
});

it('같은 경로와 보폭에서도 13명의 걸음걸이와 인사 동작이 각각 다르다', () => {
    const seat = seats[10]!;
    const { sample, steps, approachMs } = createWalk(seat);
    const walking = new Set<string>();
    const greetings = new Set<string>();
    for (const name of NAMES) {
        const actor = createOccupant(new Scene(), name);
        const hand = () =>
            joint(actor, 'HandR')
                .toArray()
                .map((value) => value.toFixed(3));
        // Compare the same phases of a two-step cycle, independent of playback speed.
        const stride = [2.5, 3.5].map((beat) => {
            const ms = (beat * approachMs) / steps;
            actor.pose(sample(ms), seat.id, ms);
            return hand();
        });
        walking.add(stride.join());
        const wave = [0, 0.25, 0.75, 1.8].map((seconds) => {
            actor.greet(true, seconds);
            return hand();
        });
        greetings.add(wave.join());
    }
    expect(walking.size).toBe(NAMES.length);
    expect(greetings.size).toBe(NAMES.length);
});

it('13명 모두 서로 다른 당첨 동작을 한 번만 재생하고 마지막 자세를 유지한다', () => {
    const reactions = new Set<string>();
    for (const name of NAMES) {
        const actor = createOccupant(new Scene(), name);
        // Compare motion relative to each member's starting pose, including quiet nods.
        const joints = ['HandL', 'HandR', 'Blink'];
        expect(actor.confirm(0)).toBe(true);
        const start = joints.map((key) => joint(actor, key));
        const motion = [0.25, 0.5, 0.75, 1, 1.25].flatMap((seconds) => {
            expect(actor.confirm(seconds)).toBe(true);
            return joints.flatMap((key, i) => joint(actor, key).sub(start[i]!).toArray());
        });
        expect(Math.max(...motion.map(Math.abs)), name).toBeGreaterThan(0.01);
        reactions.add(motion.map((value) => Math.round(value * 100)).join());
        expect(actor.confirm(3)).toBe(false);
        const settled = poseOf(actor);
        expect(actor.confirm(8)).toBe(false);
        expect(poseOf(actor)).toEqual(settled);
    }
    expect(reactions.size).toBe(NAMES.length);
});

it('코너에서도 지지하는 발은 미끄러지지 않고 옆걸음 중 한 발은 바닥에 닿는다', () => {
    const actor = createOccupant(new Scene(), 'potato');
    for (const seat of seats) {
        const { sample, steps, approachMs, sideMs } = createWalk(seat);
        const beatMs = approachMs / steps;
        for (let i = 1; i < steps; i++) {
            const shoe = (i + sample(0).beat) % 2 ? 'ShoeL' : 'ShoeR';
            function planted(ms: number) {
                actor.pose(sample(ms), seat.id, ms);
                return joint(actor, shoe);
            }
            const start = planted((i - 0.15) * beatMs);
            const end = planted((i + 0.15) * beatMs);
            expect(end.distanceTo(start)).toBeLessThan(0.012);
        }
        for (let ms = approachMs; ms < approachMs + sideMs; ms += 25) {
            actor.pose(sample(ms), seat.id, ms);
            const low = Math.min(joint(actor, 'ShoeL').y, joint(actor, 'ShoeR').y);
            // Allow up to 1 cm of interpolation error between the 30 fps keys.
            expect(Math.abs(low - 0.109)).toBeLessThan(0.01);
        }
    }
});

it('두 책상 높이에서 손을 움직이고 모니터를 본 뒤 착석 자세로 돌아온다', () => {
    const actor = createOccupant(new Scene(), 'david');
    for (const seat of [seats[10]!, seats[12]!]) {
        const { sample, duration } = createWalk(seat);
        actor.sit(sample(duration), seat.id);
        const wrist = joint(actor, 'HandR');
        const foot = joint(actor, 'ShoeL');
        const head = actor.mesh.skeleton.getBoneByName('Head')!;
        const rotation = () => head.quaternion.clone().normalize();
        const initial = rotation();
        expect(actor.atDesk(seat.id, 0)).toBe(true);
        expect(joint(actor, 'HandR').distanceTo(wrist)).toBeLessThan(0.005);
        actor.atDesk(seat.id, 500);
        expect(joint(actor, 'HandR').distanceTo(wrist)).toBeGreaterThan(0.008);
        actor.atDesk(seat.id, 2000);
        expect(rotation().angleTo(initial)).toBeGreaterThan(0.1);
        expect(joint(actor, 'ShoeL').distanceTo(foot)).toBeLessThan(0.005);
        expect(actor.atDesk(seat.id, 5100)).toBe(false);
        expect(rotation().angleTo(initial)).toBeLessThan(0.005);
        expect(joint(actor, 'HandR').distanceTo(wrist)).toBeLessThan(0.005);
    }
});

it('마주 보는 좌석과 높은 책상에서 지나가는 멤버를 따라보고 오른손을 흔든 뒤 업무로 복귀한다', () => {
    for (const seat of [seats[6]!, seats[7]!, seats[12]!]) {
        const { sample, duration } = createWalk(seat);
        const actor = createOccupant(new Scene(), 'potato');
        actor.sit(sample(duration), seat.id);
        const head = actor.mesh.skeleton.getBoneByName('Head')!;
        const gaze = () => head.getWorldDirection(new Vector3());
        const rest = gaze();
        const left = joint(actor, 'HandL');
        const right = joint(actor, 'HandR');
        const foot = joint(actor, 'ShoeR');
        const target = actor.root.position.clone().add(new Vector3(1.7, 0, 1.5 * seat.facing));
        const glance = { wave: false, progress: 0.5, target };
        actor.work(seat.id, 0, glance);
        const first = gaze();
        expect(first.x).toBeGreaterThan(0.45);
        expect(first.y).toBeGreaterThan(0);
        expect(joint(actor, 'HandR').distanceTo(right)).toBeLessThan(0.005);
        actor.work(seat.id, 0, glance);
        expect(gaze().distanceTo(first)).toBeLessThan(0.001);
        target.x -= 3.4;
        actor.work(seat.id, 1800, { wave: true, progress: 0.305, target });
        expect(gaze().x).toBeLessThan(-0.45);
        const raised = joint(actor, 'HandR');
        expect(raised.y).toBeGreaterThan(1.1);
        actor.work(seat.id, 2000, { wave: true, progress: 0.435, target });
        expect(Math.abs(joint(actor, 'HandR').x - raised.x)).toBeGreaterThan(0.04);
        expect(joint(actor, 'HandL').distanceTo(left)).toBeLessThan(0.005);
        expect(joint(actor, 'ShoeR').distanceTo(foot)).toBeLessThan(0.005);
        actor.work(seat.id, 0);
        expect(gaze().distanceTo(rest)).toBeLessThan(0.005);
        expect(joint(actor, 'HandR').distanceTo(right)).toBeLessThan(0.005);
    }
});

it('복구 후 1분 뒤에도 각자 화면을 확인하고 키보드가 있는 멤버만 타이핑한다', () => {
    const rhythms = new Set<string>();
    for (const [index, name] of NAMES.entries()) {
        const seat = seats[index]!;
        const { sample, duration } = createWalk(seat);
        const actor = createOccupant(new Scene(), name);
        actor.sit(sample(duration), seat.id);
        const hand = joint(actor, 'HandR');
        const head = actor.mesh.skeleton.getBoneByName('Head')!;
        const resting = head.quaternion.clone().normalize();
        const foot = joint(actor, 'ShoeR');
        let rhythm = '';
        for (let ms = 60000; ms < 105000; ms += 250) {
            const changed = actor.work(seat.id, ms);
            const typing = joint(actor, 'HandR').distanceTo(hand) > 0.01;
            const reading = head.quaternion.clone().normalize().angleTo(resting) > 0.16;
            rhythm += typing ? 'T' : reading ? 'R' : changed ? '.' : '-';
        }
        if (name === 'ryan') expect(rhythm).not.toContain('T');
        else expect(rhythm).toContain('T');
        expect(rhythm).toContain('R');
        expect(rhythm).toContain('-');
        rhythms.add(rhythm);
        expect(joint(actor, 'ShoeR').distanceTo(foot)).toBeLessThan(0.005);
        actor.work(seat.id, 0);
        expect(joint(actor, 'HandR').distanceTo(hand)).toBeLessThan(0.005);
        expect(head.quaternion.clone().normalize().angleTo(resting)).toBeLessThan(0.005);
    }
    expect(rhythms.size).toBe(NAMES.length);
});
