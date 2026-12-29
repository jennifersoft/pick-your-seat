import { Group } from 'three';
import type { MemberName } from '@/components/types';
import { black, frame, group, steel, type Kit } from './model';
import { deskProfiles } from './deskProfiles';
import { deskInputs } from './deskInputs';
import { deskDisplays } from './deskDisplays';
import { laptopStand, placeAccessory } from './deskAccessories';

export { createFloorSetup } from './deskFloor';

type Laptop = NonNullable<(typeof deskProfiles)[MemberName]['laptop']>;

function laptop(kit: Kit, surface: Group, kind: Laptop) {
    const { box, contact, panel } = kit;
    const left = kind === 'open-left' || kind === 'closed-left';
    const open = kind === 'open-left' || kind === 'open-center';
    const vertical = kind === 'vertical';
    const x = left ? -0.767 : vertical ? -0.809 : kind === 'closed-right' ? 0.745 : -0.034;
    const pos = group(
        surface,
        x,
        0,
        left || vertical || kind === 'closed-right' ? -0.068 : -0.101,
        left ? 0.34 : kind === 'closed-right' ? -0.268 : 0
    );
    pos.name = 'laptop';
    const color =
        kind === 'open-left' || vertical
            ? 0x30323b
            : kind === 'closed-center'
              ? 0x585765
              : 0xbfc2c9;
    if (vertical) {
        contact(pos, 0, 0, 0.25, 0.435, 0.002);
        box(pos, steel, 0, 0.01, 0, 0.126, 0.018, 0.241);
        for (const side of [-1, 1]) box(pos, black, side * 0.02, 0.03, 0, 0.015, 0.054, 0.24);
        box(pos, color, 0, 0.125, 0, 0.019, 0.214, 0.32, 0.007);
        for (let j = 0; j < 12; j++)
            box(pos, black, 0.011, 0.16, -0.107 + j * 0.019, 0.003, 0.083, 0.01);
        return;
    }
    const h = left ? 0.163 : kind === 'open-center' ? 0.027 : 0.089;
    if (left || kind === 'closed-right') laptopStand(kit, pos, h, left ? black : frame);
    else if (!open) box(pos, steel, 0, 0.043, -0.031, 0.18, 0.081, 0.038);
    contact(pos, 0, 0, 0.344, 0.254, 0.002);
    const base = group(pos, 0, h, 0);
    base.rotation.x = left ? 0.305 : open ? 0.105 : 0.46;
    box(base, color, 0, 0, 0, 0.3, 0.018, 0.203, 0.006);
    if (!open) {
        panel(base, 0x403f48, 0, 0.01, 0, 0.026, 0.026).rotation.x = -Math.PI / 2;
        return;
    }
    box(base, black, 0, 0.01, -0.029, 0.262, 0.004, 0.101);
    for (let i = 0; i < 5; i++)
        for (let k = 0; k < 13; k++)
            kit.keycap(
                base,
                0x383a42,
                (k - 6) * 0.0196,
                0.013,
                -0.069 + i * 0.019,
                0.018,
                0.003,
                0.016
            );
    box(base, steel, 0, 0.01, 0.06, 0.109, 0.002, 0.059);
    const lid = group(base, 0, 0.007, -0.099);
    lid.rotation.x = left ? -0.615 : -0.342;
    box(lid, color, 0, 0.099, 0, 0.3, 0.202, 0.013, 0.006);
    panel(lid, black, 0, 0.1, 0.007, 0.296, 0.194);
    panel(lid, left ? kit.monitorDisplay : kit.lightDisplay, 0, 0.101, 0.008, 0.285, 0.176);
}

export function createDeskSetup(kit: Kit, name: MemberName) {
    const profile = deskProfiles[name];
    const surface = new Group();
    surface.name = name;
    deskDisplays(kit, surface, profile.screens);
    deskInputs(kit, surface, profile.input);
    if (profile.laptop) laptop(kit, surface, profile.laptop);
    for (const [item, x, z, yaw] of profile.items) {
        const origin = group(surface, x, 0, z, yaw);
        origin.name = item;
        placeAccessory(kit, origin, item);
    }
    kit.bake(surface);
    return surface;
}
