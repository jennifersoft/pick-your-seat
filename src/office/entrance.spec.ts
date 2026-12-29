import { OrthographicCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createEntranceCamera, entranceEndMs, entranceLeadMs, sampleEntrance } from './entrance';
import { endZ, room } from './layout';

it('문이 발 앞에서 열리고 일반 보행이 시작된 뒤 닫힌다', () => {
    expect(sampleEntrance(0)).toMatchObject({ open: 0, step: 0 });
    expect(sampleEntrance(820)).toMatchObject({ open: 0.5, step: 0 });
    const moving = sampleEntrance(1300);
    expect(moving.open).toBe(1);
    expect(moving.step).toBeGreaterThan(0);
    expect(moving.step).toBeLessThan(1);
    expect(sampleEntrance(entranceLeadMs)).toMatchObject({ open: 1, step: 1 });
    expect(sampleEntrance(2470)).toMatchObject({ open: 0.5, step: 1 });
    expect(sampleEntrance(entranceEndMs)).toEqual({ phase: undefined, open: 0, step: 1 });
});

it.each([true, false])('회전·확대 후 입장 전후의 화면 좌표가 이어진다 (평면 %s)', (plan) => {
    const map = new OrthographicCamera(-12, 12, 8.6, -9.4, 0.1, 90);
    const center = new Vector3(-1, 0.7, 2);
    map.position.set(-16, 12, -21);
    map.zoom = 1.9;
    const points = [new Vector3(room.entranceX, 2.19, -endZ), new Vector3(4, 0, 5)];
    function projectedRoom() {
        map.lookAt(center);
        map.updateMatrixWorld();
        map.updateProjectionMatrix();
        return points.map((point) => point.clone().project(map));
    }
    const before = projectedRoom();
    const shot = createEntranceCamera(map, center);
    const walker = new Vector3(room.entranceX, 0, -endZ - 0.55);
    // The viewer resets the map and starts tracking before the first frame.
    center.set(0, plan ? 0 : 1.1, 0);
    map.position.copy(center).add(plan ? new Vector3(0, 27, 0.003) : new Vector3(18, 18, 18));
    map.zoom = 1;
    shot.frame(0, walker);
    for (const [i, p] of before.entries()) {
        expect(points[i]!.clone().project(shot.camera).distanceTo(p)).toBeLessThan(1e-8);
    }

    // Resize to portrait during the close-up. Leave room for the tallest hat.
    map.left = -6;
    map.right = 6;
    shot.frame(1150, walker);
    for (const y of [0, 2.05]) {
        const point = walker.clone().setY(y).project(shot.camera);
        expect(Math.abs(point.y)).toBeLessThan(0.9);
    }
    if (!plan) {
        const travel = new Vector3(1.72, 0, -4.89);
        center.add(travel);
        map.position.add(travel);
        map.zoom = 2.55;
    }
    const after = projectedRoom();
    shot.frame(entranceEndMs, walker);
    for (const [i, p] of after.entries()) {
        expect(points[i]!.clone().project(shot.camera).distanceTo(p)).toBeLessThan(1e-8);
    }
});
