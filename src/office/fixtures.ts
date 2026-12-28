import { CatmullRomCurve3, CylinderGeometry, Vector3, type Group } from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { group, white, frame, steel, black, timber, darkWood, type Kit } from './model';

const tau = Math.PI * 2;

// The small entrance plant has long, split leaves. The rear pot has fronds on tall canes.
export function plant(kit: Kit, parent: Group, x: number, z: number, rear = false) {
    const { add, rod, cylinder, ring, contact } = kit;
    const base = group(parent, x, 0, z);
    const color = rear ? white : 0xe6d4b6;
    const h = rear ? 0.624 : 0.287,
        r = rear ? 0.247 : 0.149;
    const y = rear ? 0.092 : 0.044;
    contact(base, 0, 0, r * 4, r * 4);
    cylinder(base, rear ? frame : darkWood, 0, y * 0.8, 0, r, y * 0.44);
    if (rear)
        for (const side of [-1, 1])
            for (const dx of [-1, 1])
                cylinder(base, black, 0.128 * dx, 0.031, side * 0.128, 0.029, 0.022).rotation.x =
                    Math.PI / 2;
    add(base, new CylinderGeometry(r, r * 0.74, h, 32), color, 0, y + h / 2, 0);
    ring(base, color, 0, y + h, 0, r * 0.987).rotation.x = Math.PI / 2;
    cylinder(base, rear ? 0x847458 : 0x504037, 0, y + h + 0.001, 0, r * 0.928, 0.01);
    for (let j = 1; j < 55; j++) {
        const a = j * 2.4,
            d = r * 0.86 * Math.sqrt(j / 55);
        kit.oval(
            base,
            j % 2 ? 0x917c5f : 0x60533b,
            Math.cos(a) * d,
            h + y + 0.006,
            Math.sin(a) * d,
            0.014,
            0.009,
            0.012
        );
    }
    const blade = new ParametricGeometry(
        (u, v, out) => {
            const a = -v * tau;
            const width = 0.052 * Math.sin(Math.PI * Math.pow(u, 0.81));
            out.set(
                u,
                0.072 * Math.sin(Math.PI * u) - 0.28 * u * u + width * 0.21 * Math.cos(a),
                width * Math.sin(a)
            );
        },
        5,
        4
    );
    const greens = [0x59743b, 0x3b6131, 0x73924b, 0x405d34, 0x204732];
    function frond(start: Vector3, yaw: number, tilt: number, len: number) {
        const branch = group(base, start.x, start.y, start.z, yaw);
        branch.rotation.order = 'YXZ';
        branch.rotation.z = tilt;
        const tip = new Vector3(len, 0.055, 0);
        rod(branch, 0x647043, new Vector3(), tip, 0.003);
        const pairs = rear ? 8 : 5;
        for (let k = 0; k < pairs; k++)
            for (const side of [-1, 1]) {
                const u = (k + 0.7) / pairs;
                const leaf = add(
                    branch,
                    blade,
                    greens[(k * 3 + side + 1) % 5]!,
                    len * u,
                    0.055 * u,
                    0
                );
                leaf.rotation.order = 'YXZ';
                leaf.rotation.y = side * (1.21 - 0.78 * u);
                leaf.rotation.z = Math.sin(k * 3.71) * 0.21 - 0.19 * u;
                leaf.scale.setScalar((0.75 + 0.25 * Math.cos(u * Math.PI)) * len * 0.75);
            }
    }
    for (let i = 0; i < (rear ? 8 : 3); i++) {
        const a = i * 2.399;
        const foot = new Vector3(r * 0.27 * Math.sin(a), y + h, Math.cos(a) * r * 0.22);
        const top = new Vector3(
            Math.sin(a) * (rear ? 0.227 : 0.127),
            rear ? 1.44 + 0.125 * i : [1.34, 1.5, 0.69][i]!,
            Math.cos(a) * (rear ? 0.22 : 0.099)
        );
        const mid = foot.clone().lerp(top, 0.59);
        mid.x -= 0.04 * Math.cos(a);
        rod(base, darkWood, foot, mid, rear ? 0.011 : 0.007);
        rod(base, 0x736039, mid, top, rear ? 0.007 : 0.005);
        const count = rear ? 6 : 8;
        for (let j = 0; j < count; j++) {
            const center = top.clone().lerp(mid, (j * (rear ? 0.047 : 0.009)) / (top.y - mid.y));
            frond(
                center,
                a + 2.4 * j,
                (rear ? 0.63 : 0.36) - j * 0.126,
                (rear ? 0.315 : i === 2 ? 0.126 : 0.215) * (1 + 0.18 * Math.sin(j * 8))
            );
        }
    }
}

export function coatStand(
    kit: Kit,
    p: Group,
    x: number,
    z: number,
    style: 'wood' | 'metal' | 'entrance' = 'wood'
) {
    const { box, rod, ring, contact, oval } = kit;
    const metal = style !== 'wood';
    const atEntrance = style === 'entrance';
    // Keep the jacket parallel to the entrance wall, clear of the approach to seat 1.
    const rack = group(p, x, 0, z, atEntrance ? 1.25 : x > 0 ? Math.PI : 0);
    contact(rack, 0, 0, 0.81, 0.82);
    if (metal) {
        ring(rack, white, 0, 0.026, 0, 0.205).rotation.x = Math.PI / 2;
        for (let j = 0; j < 3; j++)
            box(group(rack, 0, 0, 0, (j * tau) / 3), white, 0.101, 0.04, 0, 0.208, 0.023, 0.034);
        kit.cylinder(rack, white, 0, 0.91, 0, 0.017, 1.79);
    } else {
        box(rack, kit.beam, 0, 0.016, 0, 0.429, 0.032, 0.429, 0.012);
        box(rack, kit.post, 0, 0.916, 0, 0.053, 1.81, 0.053);
    }
    for (let i = 0; i < 7; i++) {
        if (i === 1) continue;
        const hook = group(rack, 0, 1.586 - 0.125 * i, 0, ((i - 1) * Math.PI) / 2 + 0.45);
        if (metal) rod(hook, white, new Vector3(), new Vector3(0.134, 0.093, 0), 0.012);
        else box(hook, kit.beam, 0.083, 0.073, 0, 0.224, 0.027, 0.029).rotation.z = 0.69;
    }
    const coat = group(rack, 0.116, 1.49, 0.046, 0.26);
    const jacket = atEntrance ? 0x949599 : 0x222329;
    const trim = atEntrance ? 0x64676c : 0x18191e;
    oval(coat, trim, 0, -0.28, 0, 0.099, 0.397, 0.245);
    for (let j = 0; j < 7; j++) {
        const scale = [0.76, 0.96, 1, 1.01, 1.05, 1.1, 1.105][j]!;
        const band = box(coat, jacket, 0, -0.104 * j, 0, 0.199, 0.131, 0.462, 0.062);
        band.rotation.x = Math.sin(j * 0.9) * 0.065;
        band.scale.z = scale;
    }
    for (const sign of [-1, 1]) {
        const sleeve = group(coat, 0.024, -0.081, 0.181 * sign);
        sleeve.rotation.x = -sign * 0.187;
        sleeve.rotation.z = 0.145 * sign;
        for (let i = 0; i < 6; i++) {
            const piece = box(sleeve, jacket, 0, -0.093 * i, 0, 0.174, 0.135, 0.158, 0.06);
            piece.scale.x = 1.06 - i * 0.061;
            piece.rotation.z = Math.sin(i) * 0.091;
        }
        box(sleeve, trim, 0, -0.537, 0, 0.115, 0.053, 0.112, 0.026);
    }
    oval(coat, trim, -0.041, 0.018, 0, 0.126, 0.134, 0.165);
    oval(coat, jacket, -0.013, 0.035, 0, 0.154, 0.093, 0.18);
    box(coat, trim, 0.1, -0.319, 0, 0.009, 0.707, 0.018);
    box(coat, steel, 0.109, -0.068, 0, 0.012, 0.052, 0.014);
}

// Continuous bucket seat with splayed wooden legs and thin crossed steel braces.
export function visitorChair(kit: Kit, parent: Group) {
    const chair = group(parent, 4.675, 0, -2.116, Math.PI * 0.53);
    const profile = new CatmullRomCurve3([
        new Vector3(0.12, 0.43, -0.249),
        new Vector3(0.224, 0.452, -0.17),
        new Vector3(0.226, 0.434, 0.056),
        new Vector3(0.201, 0.49, 0.168),
        new Vector3(0.165, 0.686, 0.216),
        new Vector3(0.14, 0.827, 0.263),
        new Vector3(0.084, 0.86, 0.258)
    ]);
    const shell = new ParametricGeometry(
        (u, v, out) => {
            const { x, y, z } = profile.getPoint(u);
            const a = -v * tau,
                t = Math.cos(a);
            const bow = 0.046 * t * t * Math.sin(Math.PI * u) + Math.sin(a) * 0.014;
            out.set(x * t, y + bow * (1 - u), z - bow * u);
        },
        28,
        32
    );
    kit.add(chair, shell, 0xe2d655, 0, 0, 0);
    kit.contact(chair, 0, 0, 0.96, 0.85);
    for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
            const foot = new Vector3(dx * 0.186, 0.013, dz * 0.186);
            const mount = new Vector3(dx * 0.106, 0.416, dz * 0.107);
            kit.rod(chair, timber, foot, mount, 0.017);
            kit.rod(
                chair,
                black,
                foot.clone().lerp(mount, 0.39),
                new Vector3(-dx * 0.11, 0.36, dz * 0.107),
                0.0045
            );
            kit.rod(
                chair,
                black,
                foot.clone().lerp(mount, 0.29),
                new Vector3(dx * 0.106, 0.4, -dz * 0.108),
                0.0045
            );
            kit.cylinder(chair, black, foot.x, 0.012, foot.z, 0.018, 0.021);
        }
}
