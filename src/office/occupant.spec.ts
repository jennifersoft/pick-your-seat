/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { Box3, Scene, Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { EVENT_CARD, NAMES } from '@/components/types';
import { SEATS_CARD } from '@/stores/scene';
import { deskProfiles } from './deskProfiles';
import { inputTargets, seats } from './layout';
import { parseCharacters, type Cast, type Occupant } from './occupant';
import { deskLift } from './seatTiming';
import { createWalk } from './walk';
import { planNeighbors, reactionAt } from './welcome';

let createOccupant: Cast;
beforeAll(async () => {
    const data = await readFile('src/office/members.glb');
    createOccupant = await parseCharacters(new Uint8Array(data).buffer);
});

function joint(actor: Occupant, name: string) {
    const bone = actor.mesh.skeleton.getBoneByName(name)!;
    return bone.getWorldPosition(new Vector3());
}

function palmNormal(actor: Occupant, side: 'R' | 'L') {
    // Mirror the knuckle order so the cross product points out of either palm.
    const right = side === 'R';
    const across = joint(actor, right ? 'Index' : 'LittleL').sub(
        joint(actor, right ? 'Little' : 'IndexL')
    );
    const along = joint(actor, right ? 'Middle' : 'MiddleL').sub(joint(actor, 'Hand' + side));
    return across.cross(along).normalize();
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

it('13명 모두 패널에서 손을 흔드는 동안 오른손 엄지와 검지가 몸 쪽을 향한다', () => {
    for (const name of NAMES) {
        const actor = createOccupant(new Scene(), name);
        for (let frame = 0; frame < 3.6 * 30; frame++) {
            actor.greet(true, frame / 30);
            // The portrait camera faces +Z. Screen right (toward the face) is world -X.
            const little = joint(actor, 'Little').x;
            expect(joint(actor, 'Thumb').x, name).toBeLessThan(little);
            expect(joint(actor, 'Index').x, name).toBeLessThan(little);
        }
    }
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

it.each([6, 12])('좌석 ID %i에서 13명의 당첨 동작은 발을 고정하고 패널과 함께 끝난다', (id) => {
    const { sample, duration } = createWalk(seats[id]!);
    const reactions = new Set<string>();
    for (const name of NAMES) {
        const scene = new Scene();
        const actor = createOccupant(scene, name);
        const portrait = createOccupant(scene, name);
        actor.sit(sample(duration), id);
        const feet = ['ShoeL', 'ShoeR'].map((key) => joint(actor, key));
        const upper = ['HandL', 'HandR', 'Head'];
        const rest = upper.map((key) => joint(actor, key));
        function offsets() {
            return upper.flatMap((key, i) => joint(actor, key).sub(rest[i]!).toArray());
        }
        const motion = [0.3, 0.6, 0.9, 1.2, 1.79].flatMap((seconds) => {
            expect(actor.celebrate(id, seconds)).toBe(true);
            expect(portrait.confirm(seconds)).toBe(true);
            expect(joint(actor, 'ShoeL').distanceTo(feet[0]!)).toBeLessThan(0.005);
            expect(joint(actor, 'ShoeR').distanceTo(feet[1]!)).toBeLessThan(0.005);
            return offsets();
        });
        expect(Math.max(...motion.map(Math.abs)), name).toBeGreaterThan(0.01);
        reactions.add(motion.map((value) => Math.round(value * 100)).join());
        expect(actor.celebrate(id, 1.81)).toBe(false);
        expect(portrait.confirm(1.81)).toBe(false);
        expect(Math.max(...offsets().map(Math.abs))).toBeLessThan(0.005);

        // An immediate next draw may interrupt a raised-hand pose.
        actor.celebrate(id, 0.6);
        actor.work(id, 0);
        expect(Math.max(...offsets().map(Math.abs))).toBeLessThan(0.005);
    }
    expect(reactions.size).toBe(NAMES.length);
});

it('자리 연출은 같은 시각에 같은 자세를 만들고 도중에 끝내도 원래 착석 자세로 돌아간다', () => {
    for (const { id, facing } of seats) {
        const actor = createOccupant(new Scene(), NAMES[id]!);
        const walk = createWalk(seats[id]!);
        actor.sit(walk.sample(walk.duration), id);
        actor.atDesk(id, 0);
        const rest = poseOf(actor);
        const card = SEATS_CARD[id]!;
        actor.reactToSeat(id, card, 0.5);
        const peak = poseOf(actor);
        const gaze = actor.mesh.skeleton.getBoneByName('Head')!.getWorldDirection(new Vector3());
        if (card === EVENT_CARD.SUN) {
            const side = facing === 1 ? 'L' : 'R';
            const wrist = joint(actor, 'Hand' + side);
            const eyes = joint(actor, 'Blink');
            expect(wrist.y).toBeGreaterThan(eyes.y);
            expect(wrist.distanceTo(eyes)).toBeLessThan(0.2);
            expect(palmNormal(actor, side).y).toBeLessThan(-0.6);
            expect(gaze.x).toBeGreaterThan(0.3);
        } else if (card === EVENT_CARD.INDEPENDENT) {
            for (const hand of ['HandL', 'HandR'])
                expect(joint(actor, hand).y).toBeGreaterThan(joint(actor, 'Blink').y);
        } else if (card === EVENT_CARD.SEASON) expect(gaze.x).toBeLessThan(-0.8);
        else if (card === EVENT_CARD.TREE) expect(gaze.x).toBeGreaterThan(0.8);

        actor.reactToSeat(id, card, 0.5);
        expect(poseOf(actor)).toEqual(peak);
        actor.atDesk(id, 0);
        expect(poseOf(actor)).toEqual(rest);
        actor.reactToSeat(id, card, 0.8);
        actor.reactToSeat(id, card, 1);
        expect(poseOf(actor)).toEqual(rest);
    }
});

it('물방울을 피할 때 무릎이 상판 아래에 머물고 높이 조절 책상은 양손이 따라간다', () => {
    const actor = createOccupant(new Scene(), 'david');
    for (const id of [7, 12]) {
        const walk = createWalk(seats[id]!);
        actor.sit(walk.sample(walk.duration), id);
        const pelvis = joint(actor, 'Pelvis');
        for (let frame = 0; frame <= 60; frame++) {
            const t = frame / 60;
            actor.reactToSeat(id, SEATS_CARD[id]!, t);
            expect(joint(actor, 'Pelvis').distanceTo(pelvis)).toBeLessThan(0.005);
            for (const side of ['L', 'R']) {
                if (id === 7) {
                    expect(joint(actor, 'Shin' + side).y).toBeLessThan(0.6);
                    if (t === 0.5) expect(joint(actor, 'Shoe' + side).y).toBeGreaterThan(0.21);
                } else {
                    const hand = joint(actor, 'Hand' + side);
                    expect(Math.abs(hand.y - deskLift(t) - 0.895)).toBeLessThan(0.012);
                }
            }
        }
    }
});

it('13명이 각 좌석으로 걸어갈 때 코너에서도 양 발목이 교차하지 않는다', () => {
    const actors = NAMES.map((name) => createOccupant(new Scene(), name));
    for (const seat of seats) {
        const { sample, approachMs } = createWalk(seat);
        for (const actor of actors) {
            let minWidth = Infinity;
            for (let ms = 0; ms < approachMs; ms += 1000 / 30) {
                actor.pose(sample(ms), seat.id, ms);
                // Compare ankles across the body, independent of the heading in the office.
                const left = actor.root.worldToLocal(joint(actor, 'ShoeL'));
                const right = actor.root.worldToLocal(joint(actor, 'ShoeR'));
                minWidth = Math.min(minWidth, right.x - left.x);
            }
            expect(minWidth, `${actor.mesh.name}, seat ID ${seat.id}`).toBeGreaterThan(0);
        }
    }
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

it('착석 인사에서 오른손바닥이 상대를 따라 좌우로 돌아가고 회전이 누적되지 않는다', () => {
    for (const seat of [seats[6]!, seats[7]!, seats[12]!]) {
        const { sample, duration } = createWalk(seat);
        const actor = createOccupant(new Scene(), 'david');
        actor.sit(sample(duration), seat.id);
        const rest = palmNormal(actor, 'R');
        function wave(x: number, seated: boolean, forward = 1.5) {
            const target = actor.root.position
                .clone()
                .add(new Vector3(x, 0, forward * seat.facing));
            actor.work(seat.id, 0, { target, progress: 0.5, wave: true, seated });
            return palmNormal(actor, 'R');
        }
        for (const seated of [false, true]) {
            const left = wave(-2, seated);
            expect(left.x).toBeLessThan(-0.1);
            expect(wave(-2, seated).distanceTo(left)).toBeLessThan(0.001);
            const right = wave(2, seated);
            expect(right.x).toBeGreaterThan(0.1);
            expect(left.z * seat.facing).toBeGreaterThan(0.5);
            expect(right.z * seat.facing).toBeGreaterThan(0.5);
            // A guest crossing just behind the wrist must not flip the palm.
            const x = joint(actor, 'HandR').x - actor.root.position.x;
            expect(wave(x - 0.02, seated, -0.1).dot(wave(x + 0.02, seated, -0.1))).toBeGreaterThan(
                0.95
            );
            actor.work(seat.id, 0);
            expect(palmNormal(actor, 'R').distanceTo(rest)).toBeLessThan(0.005);
        }
    }
});

it('새 이웃을 향해 고개를 끄덕이고 등 뒤라면 통로 쪽으로만 돌아본 뒤 업무 자세를 되찾는다', () => {
    for (const guest of seats) {
        const { target, cues } = planNeighbors(guest, NAMES)!;
        for (const { seatId, start, duration, wave } of cues) {
            const seat = seats[seatId]!;
            const walk = createWalk(seat);
            const actor = createOccupant(new Scene(), NAMES[seatId]!);
            actor.sit(walk.sample(walk.duration), seatId);
            const head = actor.mesh.skeleton.getBoneByName('Head')!;
            const rest = head.getWorldDirection(new Vector3());
            const look = (progress: number) => {
                actor.work(
                    seatId,
                    0,
                    reactionAt(cues, seatId, start + progress * duration, target)
                );
                return head.getWorldDirection(new Vector3());
            };
            const glance = look(0.25);
            const nod = look(0.46);
            expect(nod.y).toBeLessThan(glance.y - 0.12);
            expect(look(0.65).y).toBeGreaterThan(nod.y + 0.12);
            const behind = (target.z - seat.chair[1]) * seat.facing < 0;
            const aisle = Math.sign(target.x - seat.chair[0]) || -Math.sign(seat.chair[0]);
            expect(nod.x * aisle).toBeGreaterThan(behind ? 0.7 : 0.15);
            expect(nod.z * seat.facing).toBeGreaterThan(0.36);
            if (wave) expect(joint(actor, 'HandR').y).toBeGreaterThan(1.1);
            actor.work(seatId, 0);
            expect(head.getWorldDirection(new Vector3()).distanceTo(rest)).toBeLessThan(0.005);
        }
    }
});

it.each([0, 6, 12])('좌석 ID %i에서 분리형 키보드와 포인팅 장치에 손을 맞춘다', (id) => {
    const seat = seats[id]!;
    const route = createWalk(seat);
    const { split, pad, ball } = inputTargets;
    for (const name of ['potato', 'albert', 'david', 'arnold', 'alvin', 'sam'] as const) {
        const actor = createOccupant(new Scene(), name);
        actor.sit(route.sample(route.duration), id);
        const horizontal = (point: Vector3) => (seat.chair[0] - point.x) * seat.facing;
        const left = joint(actor, 'HandL');
        const heights: number[] = [];
        const xs: number[] = [];
        for (let ms = 0; ms < 5500; ms += 50) {
            actor.work(id, ms);
            const right = joint(actor, 'HandR');
            const x = horizontal(right);
            if (name === 'potato' || name === 'albert') {
                const l = horizontal(joint(actor, 'HandL'));
                if (x - l < 0.3) continue;
                expect(Math.abs(l - (split.x - split.halfSpacing))).toBeLessThan(0.02);
                expect(Math.abs(x - (split.x + split.halfSpacing))).toBeLessThan(0.02);
            } else {
                if (x < 0.27) continue;
                expect(joint(actor, 'HandL').distanceTo(left)).toBeLessThan(0.005);
            }
            xs.push(x);
            heights.push(right.y - (id === 12 ? 0.799 : 0.754));
        }
        expect(xs.length, name).toBeGreaterThan(25);
        if (name === 'david' || name === 'arnold') {
            expect(Math.min(...xs)).toBeLessThan(pad.x);
            expect(Math.max(...xs)).toBeGreaterThan(pad.x + 0.025);
            expect(Math.min(...heights)).toBeCloseTo(0.062, 2);
        } else if (name === 'alvin' || name === 'sam') {
            expect(Math.abs(Math.max(...xs) - ball.x)).toBeLessThan(0.04);
            expect(Math.min(...heights)).toBeGreaterThan(0.1);
        }
    }
});

it('듀얼 모니터 사용자만 좌우 화면을 차례로 본다', () => {
    for (const [i, name] of NAMES.entries()) {
        const seat = seats[i]!;
        const route = createWalk(seat);
        const actor = createOccupant(new Scene(), name);
        actor.sit(route.sample(route.duration), seat.id);
        const head = actor.mesh.skeleton.getBoneByName('Head')!;
        const gaze: number[] = [];
        for (let ms = 0; ms < 16000; ms += 100) {
            actor.work(seat.id, ms);
            gaze.push(-seat.facing * head.getWorldDirection(new Vector3()).x);
        }
        const left = gaze.findIndex((x) => x < -0.28);
        const right = gaze.findIndex((x) => x > 0.28);
        if (deskProfiles[name].screens.monitors === 2) {
            expect(left, name).toBeGreaterThan(0);
            expect(right, name).toBeGreaterThan(left);
        } else {
            expect([left, right], name).toEqual([-1, -1]);
        }
    }
});

it('업무 사이에 어깨를 풀고 기지개를 켤 때도 발을 고정한다', () => {
    const actor = createOccupant(new Scene(), 'david');
    const route = createWalk(seats[12]!);
    actor.sit(route.sample(route.duration), 12);
    const foot = joint(actor, 'ShoeR');
    const shoulder = joint(actor, 'ArmR');
    let stretched = false,
        rolled = false;
    for (let ms = 0; ms < 125000; ms += 150) {
        actor.work(12, ms);
        const height = joint(actor, 'HandR').y;
        if (height > 1.3 && joint(actor, 'HandL').y > 1.3) stretched = true;
        if (height < 0.93 && joint(actor, 'ArmR').y - shoulder.y > 0.032) rolled = true;
        if (ms < 18000) expect(stretched || rolled).toBe(false);
        expect(joint(actor, 'ShoeR').distanceTo(foot)).toBeLessThan(0.005);
    }
    expect(stretched && rolled).toBe(true);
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

it('엔딩에서 13명 모두 착석한 채 전체 시점 카메라를 보며 손을 흔들고 책상으로 돌아온다', () => {
    const camera = new Vector3(1, 1, 1).normalize();
    const across = new Vector3(1, 0, -1).normalize();
    for (const seat of seats) {
        const { id, facing } = seat;
        const actor = createOccupant(new Scene(), NAMES[id]!);
        const route = createWalk(seat);
        actor.sit(route.sample(route.duration), id);
        const head = actor.mesh.skeleton.getBoneByName('Head')!;
        const gaze = () => head.getWorldDirection(new Vector3());
        const initial = gaze();
        const side = facing === 1 ? 'L' : 'R';
        const hand = 'Hand' + side;
        const rest = joint(actor, hand);
        const anchors = ['Pelvis', 'ShoeL', 'ShoeR', facing === 1 ? 'HandR' : 'HandL'];
        const fixed = anchors.map((key) => joint(actor, key));

        function wave(seconds: number) {
            expect(actor.finale(id, seconds)).toBe(seconds < 2.6);
            const wrist = joint(actor, hand);
            if (seconds >= 1 && seconds <= 1.6) {
                expect(palmNormal(actor, side).dot(camera)).toBeGreaterThan(0.75);
                const forearm = wrist.clone().sub(joint(actor, 'Forearm' + side));
                expect(forearm.normalize().y).toBeGreaterThan(0.75);
            }
            anchors.forEach((key, i) => {
                expect(joint(actor, key).distanceTo(fixed[i]!)).toBeLessThan(0.005);
            });
            return wrist;
        }

        expect(wave(0).distanceTo(rest)).toBeLessThan(0.005);
        const inward = wave(1.05);
        const photo = wave(1.3);
        expect(gaze().dot(camera)).toBeGreaterThan(0.9);
        expect(photo.y).toBeGreaterThan(1.25);
        expect(photo.dot(across) - inward.dot(across)).toBeGreaterThan(0.08);
        expect(photo.dot(across) - wave(1.55).dot(across)).toBeGreaterThan(0.08);
        expect(wave(2.61).distanceTo(rest)).toBeLessThan(0.005);
        expect(gaze().distanceTo(initial)).toBeLessThan(0.005);
    }
});
