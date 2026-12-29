import { Box3, Group, InstancedMesh, MeshBasicMaterial, Raycaster, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { NAMES } from '@/components/types';
import { createKit } from './model';
import { desk, dividerX, endZ, routeTo, seatEntrance, seats } from './layout';
import { deskPlacement } from './furniture';
import { createDeskSetup, createFloorSetup } from './deskItems';
import { deskProfiles } from './deskProfiles';
import { createPetGate } from './petGate';
import { createWalk } from './walk';

// Test the actual geometry and batching without a browser canvas.
vi.mock('./surfaces', () => {
    const texture = () => new Texture();
    return {
        oak: texture,
        desktop: texture,
        beamGrain: texture,
        plaster: texture,
        windowView: texture,
        softShadow: texture
    };
});

it('외장 모니터 수와 개인 장비가 멤버를 따라가며 노트북은 따로 계산한다', () => {
    // Inspect individual models before they are batched by material.
    const kit = { ...createKit(), bake() {} };
    const singles = ['alvin', 'arnold', 'potato', 'ryan', 'yoha'];
    expect(Object.keys(deskProfiles).sort()).toEqual(NAMES);
    for (const name of NAMES) {
        const desktop = createDeskSetup(kit, name);
        expect(desktop.getObjectsByProperty('name', 'monitor'), name).toHaveLength(
            singles.includes(name) ? 1 : 2
        );
        expect(desktop.getObjectsByProperty('name', 'laptop'), name).toHaveLength(
            deskProfiles[name].laptop ? 1 : 0
        );
        const bounds = new Box3().setFromObject(desktop, true);
        expect(bounds.min.y, name).toBeGreaterThan(-0.008);
        expect(bounds.max.y, name).toBeLessThan(0.76);
        expect(Math.max(-bounds.min.x, bounds.max.x), name).toBeLessThan(desk.width / 2);
        expect(Math.max(-bounds.min.z, bounds.max.z), name).toBeLessThan(desk.depth / 2);
    }
    expect(deskProfiles.arnold.screens.stand).toBe('arm');
    expect(deskProfiles.arnold.laptop).toBe('open-center');
    expect(deskProfiles.potato.input).toMatchObject({
        keyboard: 'split-violet',
        pointer: 'middle-pad'
    });
    expect(deskProfiles.aiden.floor).toBe('dog');
    expect(NAMES.filter((name) => deskProfiles[name].floor === 'visitorChair')).toEqual(['albert']);
});

it('연두색 의자는 양쪽 서랍 옆에서 Albert 쪽을 향하고 창턱과 겹치지 않는다', () => {
    const kit = { ...createKit(), bake() {} };
    for (const side of [-1, 1]) {
        const floor = createFloorSetup(kit, 'albert', side)!;
        const chair = floor.children.find((part) => part instanceof Group)!;
        const towardsAlbert = new Vector3(0, 0, desk.seatOffset).sub(chair.position).normalize();
        const forward = new Vector3(0, 0, -1).applyQuaternion(chair.quaternion);
        expect(forward.dot(towardsAlbert)).toBeGreaterThan(0.98);
        const bounds = new Box3().setFromObject(chair, true);
        expect(bounds.max.y).toBeGreaterThan(0.8);
        expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThan(1.16 - 0.217);
    }
});

it('Aiden의 방석과 그릇은 서랍 옆에 두고 흰 안전문은 13개 자리 각각의 입구를 막는다', () => {
    const kit = createKit();
    for (const seat of seats) {
        const { side } = deskPlacement(seat);
        const supplies = createFloorSetup(kit, 'aiden', side)!;
        expect(new Box3().setFromObject(supplies).max.y).toBeLessThan(0.2);
        const { root } = createPetGate(kit, seat);
        const bounds = new Box3().setFromObject(root);
        const { start, end } = seatEntrance(seat);
        expect(root.position.x).toBeCloseTo(
            seat.id === 12 ? -1.11 : Math.sign(seat.desk[0]) * dividerX
        );
        expect(bounds.min.z).toBeCloseTo(seat.id === 6 ? -endZ + 0.06 : start, 2);
        expect(bounds.max.z).toBeCloseTo(end, 2);
        expect(bounds.min.z).toBeLessThan(seat.opening);
        expect(bounds.max.z).toBeGreaterThan(seat.opening);
        expect(bounds.max.y).toBeGreaterThan(0.6);
    }
});

it('공용 안전문은 같은 입구로 들어오는 멤버가 통과할 때만 열리고 건너뛰어도 닫힌다', () => {
    const kit = createKit();
    const ray = new Raycaster();
    for (const id of [1, 2, 3, 4, 7, 8, 9, 10]) {
        const seat = seats[id]!;
        const neighbor = seats[id % 2 ? id + 1 : id - 1]!;
        const opposite = seats[(id + 6) % 12]!;
        const { root, follow } = createPetGate(kit, seat);
        const { x, z } = root.position;
        function blocked(offset: number) {
            root.updateMatrixWorld();
            ray.set(new Vector3(x - 0.5, 0.606, z + offset), new Vector3(1, 0, 0));
            return ray.intersectObject(root).length > 0;
        }
        follow!(opposite, root.position);
        expect(blocked(0.2)).toBe(true);
        const route = createWalk(neighbor);
        for (const reduced of [false, true]) {
            let crossed = false;
            for (let t = 0; t < route.duration; t += 25) {
                const { position } = route.sample(t);
                follow!(neighbor, position, reduced);
                if (Math.abs(position.x - x) > 0.34) continue;
                crossed = true;
                expect(blocked(-0.38) || blocked(0.38)).toBe(false);
            }
            expect(crossed).toBe(true);
            expect(blocked(-0.2)).toBe(true);
        }
        follow!(neighbor, root.position);
        follow!();
        expect(blocked(0.2)).toBe(true);
    }
});

it('멤버별 모니터와 열린 노트북에 서로 다른 화면을 배치하고 같은 앱은 텍스처를 공유한다', () => {
    const kit = createKit();
    const workspaces = new Set<string>();
    const displays = new Set<MeshBasicMaterial>();
    for (const name of NAMES) {
        const profile = deskProfiles[name];
        const apps = [...profile.screens.apps];
        workspaces.add(apps.join('/'));
        if (profile.laptopApp) apps.push(profile.laptopApp);
        expect(new Set(apps).size, name).toBe(apps.length);

        const screens = [];
        for (const mesh of createDeskSetup(kit, name).children) {
            if (!(mesh instanceof InstancedMesh)) continue;
            const display = mesh.material;
            if (display instanceof MeshBasicMaterial && display.name) {
                expect(display.map).toBeInstanceOf(Texture);
                expect(mesh.count).toBe(1);
                displays.add(display);
                screens.push(display.name);
            }
        }
        expect(screens, name).toEqual(apps);
    }
    expect(workspaces.size).toBe(NAMES.length);
    expect(displays.size).toBe(new Set([...displays].map((display) => display.name)).size);
});

it('양쪽 벽과 프린터 앞 모두 바닥 소품을 통로와 의자를 피해 서랍 옆에 배치한다', () => {
    const kit = createKit();
    // Include the same 14 cm walking clearance as the static furniture tests.
    const paths = seats.flatMap((seat) => {
        const path = routeTo(seat).map(([x, z]) => new Vector3(x, 0, z));
        return path
            .slice(1)
            .map((p, i) => new Box3().setFromPoints([path[i]!, p]).expandByScalar(0.14));
    });
    for (const name of NAMES) {
        const top = createDeskSetup(kit, name);
        expect(top.children.every((m) => m instanceof InstancedMesh)).toBe(true);
        expect(top.children.length).toBeGreaterThan(0);
        for (const seat of seats) {
            const { side, x, z, yaw } = deskPlacement(seat);
            const floor = createFloorSetup(kit, name, side);
            if (!deskProfiles[name].floor) {
                expect(floor).toBeUndefined();
                continue;
            }
            const root = new Group();
            root.add(floor!);
            root.scale.x = side;
            const bounds = new Box3().setFromObject(root);
            expect(bounds.min.x, name).toBeGreaterThan(0.37);
            expect(bounds.max.x, name).toBeLessThan(1.03);
            expect(bounds.min.z, name).toBeGreaterThan(0.715);
            expect(bounds.max.z, name).toBeLessThan(1.36);
            root.scale.x = 1;
            root.position.set(x, 0, z);
            root.rotation.y = yaw;
            const world = new Box3().setFromObject(root);
            expect(
                paths.some((path) => path.intersectsBox(world)),
                name + ' seat ' + seat.id
            ).toBe(false);
        }
    }
});
