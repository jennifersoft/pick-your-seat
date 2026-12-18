import { ExtrudeGeometry, MeshBasicMaterial, Shape, type Group } from 'three';
import { desk, seats, table } from './layout';
import { group, white, frame, black, steel, type Kit } from './model';
import { painted } from './surfaces';
import { deskItems } from './deskItems';

const tau = Math.PI * 2;

function chair(kit: Kit, parent: Group, seatColor: number, meeting = false) {
    const { box, cylinder, contact } = kit;
    contact(parent, 0, 0, 1.16, 1.13);
    cylinder(parent, steel, 0, 0.26, 0, 0.039, 0.4);
    for (let i = 0; i < 5; i++) {
        const spoke = group(parent, 0, 0, 0, (i * tau) / 5);
        box(spoke, frame, 0.144, 0.113, 0, 0.32, 0.036, 0.047).rotation.z = -0.17;
        contact(spoke, 0.29, 0, 0.218, 0.176);
        cylinder(spoke, black, 0.29, 0.045, 0, 0.041, 0.049).rotation.x = Math.PI / 2;
    }
    box(parent, seatColor, 0, 0.465, 0, 0.51, 0.104, 0.49, 0.045);
    const back = group(parent, 0, 0.49, 0.214, 0.0);
    back.rotation.x = 0.13;
    const h = meeting ? 0.365 : 0.605;
    box(back, white, 0, h * 0.5, 0, 0.505, h, 0.068, 0.032);
    box(back, seatColor, 0, h * 0.5, 0.006, 0.448, h - 0.05, 0.077, 0.033);
    if (meeting) {
        box(back, white, 0, 0.042, 0.029, 0.448, 0.051, 0.092, 0.02);
        for (const side of [-1, 1]) {
            box(back, white, 0.232 * side, 0.167, 0, 0.044, 0.356, 0.071, 0.018);
            box(parent, white, 0.247 * side, 0.575, 0.102, 0.039, 0.205, 0.045).rotation.x = -0.63;
            box(parent, white, 0.247 * side, 0.656, 0.005, 0.056, 0.035, 0.249, 0.015);
        }
        return;
    }
    box(back, frame, 0, 0.235, 0.061, 0.066, 0.48, 0.045);
    for (let j = 0; j < 5; j++)
        box(back, 0xaca9a2, 0, 0.118 + j * 0.088, -0.033, 0.42, 0.006, 0.004);
    box(back, 0x64594c, 0, 0.182, 0.045, 0.449, 0.146, 0.028, 0.012);
    box(parent, black, 0, 0.387, 0, 0.29, 0.074, 0.233, 0.025);
    box(parent, black, 0.167, 0.366, 0.054, 0.129, 0.016, 0.072, 0.007);
    for (const side of [-1, 1]) {
        box(back, white, 0.203 * side, 0.327, 0.058, 0.049, 0.505, 0.053, 0.021);
        box(back, steel, 0.135 * side, 0.706, 0.007, 0.039, 0.103, 0.031, 0.013);
    }
    box(back, frame, 0, 0.27, 0.057, 0.48, 0.078, 0.041, 0.018);
    box(back, frame, 0, 0.636, 0, 0.234, 0.12, 0.036);
    box(back, seatColor, 0, 0.71, 0, 0.296, 0.157, 0.095, 0.045);
    for (const side of [-1, 1]) {
        box(parent, frame, side * 0.267, 0.54, 0, 0.041, 0.224, 0.05);
        box(parent, white, side * 0.267, 0.658, -0.02, 0.076, 0.036, 0.245, 0.015);
    }
}

function curvedTop() {
    const w = desk.width / 2,
        d = desk.depth / 2;
    const s = new Shape();
    s.moveTo(-w, -d);
    s.lineTo(w, -d);
    s.lineTo(w, d);
    s.lineTo(0.64, d);
    s.bezierCurveTo(0.35, d, 0.44, d - 0.23, 0.08, d - 0.23);
    s.lineTo(-0.08, d - 0.23);
    s.bezierCurveTo(-0.44, d - 0.23, -0.35, d, -0.64, d);
    s.lineTo(-w, d);
    s.closePath();
    // Extrusion points down so the top surface stays at desk height.
    return new ExtrudeGeometry(s, {
        depth: 0.035,
        curveSegments: 8,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 2
    }).rotateX(Math.PI / 2);
}

function monitor(
    kit: Kit,
    p: Group,
    x: number,
    y: number,
    z: number,
    yaw: number,
    display: 'off' | 'dark' | 'light'
) {
    const { box, cylinder } = kit;
    const base = group(p, x, y, z, yaw);
    box(base, steel, 0, 0.014, 0, 0.28, 0.022, 0.19, 0.008);
    cylinder(base, black, 0, 0.16, -0.015, 0.025, 0.31);
    box(base, black, 0, 0.335, 0, 0.61, 0.366, 0.043, 0.015);
    box(base, 0x222b36, 0, 0.344, 0.023, 0.585, 0.325, 0.005);
    if (display !== 'off')
        kit.panel(
            base,
            display === 'light' ? kit.lightDisplay : kit.monitorDisplay,
            0,
            0.344,
            0.027,
            0.579,
            0.321
        );
    box(base, frame, 0, 0.161, 0.023, 0.037, 0.004, 0.002);
}

export function workstations(kit: Kit, root: Group) {
    const { box, oval, contact, add } = kit;
    const surface = curvedTop();
    for (const {
        id,
        desk: [x, z],
        facing
    } of seats) {
        const station = group(root, x, 0, z, facing < 0 ? 0 : Math.PI);
        const y = id === 12 ? 0.79 : 0.745;
        const side = (x < 0 ? -1 : 1) * -facing;
        contact(station, 0, 0, 2.55, 1.6);
        add(station, surface, white, 0, y, 0);
        for (const offset of [-0.82, 0.82]) {
            box(station, black, offset, y * 0.48, 0, 0.066, y - 0.065, 0.108);
            box(station, black, offset, 0.041, 0, 0.095, 0.066, 0.73, 0.015);
        }
        const cabinet = group(station, side * 0.725, 0, 0.47);
        box(cabinet, 0xd9c5a8, 0, 0.307, 0, 0.355, 0.583, 0.49, 0.014);
        for (let j = 0; j < 3; j++) {
            box(cabinet, 0xe5d7c4, 0, 0.124 + 0.19 * j, 0.247, 0.347, 0.182, 0.018);
            box(cabinet, steel, 0, 0.19 + 0.19 * j, 0.26, 0.135, 0.013, 0.016);
        }
        const display = id === 8 || id === 10 || id === 0 ? 'light' : id === 12 ? 'dark' : 'off';
        const single = id === 2 || id === 5 || id === 7;
        if (id === 2) box(station, 0xe5a139, 0, y + 0.058, -0.18, 0.599, 0.115, 0.305, 0.017);
        const monitors = single ? [0] : [-0.307, 0.307];
        for (const m of monitors) {
            monitor(kit, station, m, y + (id === 2 ? 0.118 : 0), -0.188, -m * 0.7, display);
        }
        contact(station, 0, -0.194, 1.62, 0.56, y + 0.011);
        box(
            station,
            id % 3 === 1 ? 0x37404a : 0xbcc3c7,
            0.02,
            y + 0.014,
            0.134,
            0.76,
            0.009,
            0.213,
            0.004
        );
        box(
            station,
            id % 3 === 1 ? black : white,
            -0.066,
            y + 0.033,
            0.139,
            0.393,
            0.023,
            0.127,
            0.01
        );
        for (let row = 0; row < 5; row++)
            for (let key = 0; key < 17; key++) {
                const space = row === 4 && key >= 4 && key <= 9;
                if (space && key !== 4) continue;
                box(
                    station,
                    id % 3 === 1 ? 0x4b4e52 : 0xdddfe0,
                    -0.066 + (key - 8 + (space ? 2.5 : 0)) * 0.022,
                    y + 0.048,
                    0.095 + row * 0.022,
                    space ? 0.128 : 0.019,
                    0.006,
                    0.019
                );
            }
        oval(station, white, 0.25, y + 0.04, 0.14, 0.034, 0.023, 0.058);
        deskItems(kit, station, id, y, side);
        chair(
            kit,
            group(station, 0, 0, desk.seatOffset),
            [0xcac4b9, 0xb3b8ba, 0xddd9cb, 0xaaa9a7][id % 4]!
        );
        if (id === 5 || id === 1) {
            box(
                station,
                id === 5 ? 0x47454a : 0xe3e1d9,
                0,
                0.9,
                desk.seatOffset + 0.272,
                0.45,
                0.38,
                0.117,
                0.057
            );
        }
    }
}

export function meetingArea(kit: Kit, root: Group) {
    const { box, contact, oval } = kit;
    const length = table.end - table.start;
    const mid = (table.start + table.end) / 2;
    contact(root, 0, mid, 2.2, length + 1);
    box(root, kit.oakTop, 0, 0.731, mid, table.width, 0.086, length, 0.02);
    for (const end of [table.start + 0.26, table.end - 0.26]) {
        for (const x of [-0.46, 0.46]) box(root, white, x, 0.36, end, 0.067, 0.72, 0.078);
        box(root, white, 0, 0.05, end, 0.955, 0.081, 0.08);
    }
    for (let i = 0; i < 5; i++) {
        for (const side of [-1, 1]) {
            const c = group(
                root,
                side * (0.86 + (i % 3) * 0.048),
                0,
                table.start + 0.46 + i * 0.754,
                (side * Math.PI) / 2 + Math.sin(i) * 0.14
            );
            c.scale.setScalar(0.91);
            chair(kit, c, [0x9fa6a7, 0xbccc78, 0xe1e4df, 0xbcc58d, 0x9fa6a7][i]!, true);
        }
    }
    for (const z of [mid - 0.65, mid + 0.65]) box(root, 0x504e4a, 0, 0.776, z, 0.088, 0.009, 0.24);
    box(root, white, -0.17, 0.784, -0.89, 0.3, 0.03, 0.212).rotation.y = 0.07;
    box(root, 0x2c3238, 0, 0.805, -3.82, 0.34, 0.056, 0.23, 0.019);
    presentationScreen(kit, group(root, 0, 0, table.start - 0.24));
    const keyboard = group(root, -0.19, 0.786, -3.639, 0.19);
    box(keyboard, black, 0, 0, 0, 0.4, 0.019, 0.156, 0.007);
    for (let i = 0; i < 5; i++)
        for (let j = 0; j < 17; j++)
            box(
                keyboard,
                0x54565c,
                -0.178 + j * 0.022,
                0.012,
                -0.047 + i * 0.023,
                0.019,
                0.006,
                0.02
            );
    oval(keyboard, black, -0.281, 0.018, 0, 0.036, 0.025, 0.058);
    const notes = group(root, 0.171, 0.778, -1.125, -0.17);
    box(notes, white, 0, 0.009, 0, 0.211, 0.017, 0.291);
    for (let i = 0; i < 7; i++)
        box(notes, 0x9c9b9e, -0.018, 0.018, -0.112 + i * 0.025, 0.096 + 0.006 * i, 0.001, 0.005);
    box(notes, 0x395875, 0.069, 0.024, 0, 0.011, 0.012, 0.147).rotation.y = -0.153;
    box(root, 0xf5f3eb, 0.279, 0.813, -0.563, 0.353, 0.077, 0.3, 0.029);
    kit.cable(root, white, 0.006, [
        [0.231, 0.848, -0.503],
        [0.151, 0.849, -0.431],
        [0.013, 0.798, -0.394],
        [-0.04, 0.76, -0.188],
        [0.102, 0.705, 0.042]
    ]);
    const storage = group(root, 0, 0, 0.18);
    box(storage, white, 0, 0.379, 0, 1.73, 0.754, 0.43, 0.013);
    for (const x of [-0.54, 0, 0.54]) {
        box(storage, frame, x, 0.381, -0.22, 0.534, 0.69, 0.01);
        box(storage, white, x, 0.381, -0.23, 0.529, 0.684, 0.011);
    }
    box(storage, 0x9a9185, 0, 0.757, 0, 1.78, 0.021, 0.461);
    kit.contact(storage, 0.061, 0, 0.446, 0.364, 0.771);
    kit.cylinder(storage, 0xa1a18e, 0.061, 0.825, 0, 0.118, 0.118);
    kit.cylinder(storage, 0x463322, 0.061, 0.886, 0, 0.111, 0.009);
    for (let i = 0; i < 7; i++) {
        const sprig = group(storage, 0.061, 0.889, 0, i * 2.4);
        const h = 0.124 + Math.sin(i) * 0.057;
        kit.cable(sprig, 0x526b37, 0.003, [
            [0, 0, 0],
            [0.053, h * 0.8, 0],
            [0.096, h, 0]
        ]);
        oval(sprig, i % 2 ? 0x566b31 : 0x7a8f43, 0.1, h, 0, 0.037, 0.013, 0.021).rotation.z = 0.25;
    }
    box(storage, white, -0.619, 0.874, 0, 0.245, 0.211, 0.193, 0.021);
    box(storage, steel, -0.619, 0.891, -0.101, 0.071, 0.024, 0.009);
    const label = new MeshBasicMaterial({
        map: painted(256, 72, (ctx) => {
            ctx.fillStyle = '#f5f5ef';
            ctx.fillRect(0, 0, 256, 72);
            ctx.fillStyle = '#20231f';
            ctx.font = 'bold 53px Arial';
            ctx.fillText('TRASH', 28, 56);
        })
    });
    kit.panel(storage, label, 0.54, 0.55, -0.24, 0.28, 0.08).rotation.y = Math.PI;
}

function presentationScreen(kit: Kit, tv: Group) {
    const { box, cylinder, oval, cable } = kit;
    for (const x of [-0.48, 0.48]) {
        box(tv, black, x, 0.086, 0, 0.055, 0.069, 0.62);
        for (const z of [-0.27, 0.27])
            cylinder(tv, black, x, 0.045, z, 0.047, 0.041).rotation.z = Math.PI / 2;
    }
    box(tv, black, 0, 0.092, 0, 0.95, 0.06, 0.067);
    box(tv, black, 0, 0.73, -0.108, 0.088, 1.28, 0.065);
    box(tv, black, 0, 1.37, 0, 1.55, 0.905, 0.079, 0.025);
    box(tv, 0x191d26, 0, 1.375, 0.042, 1.518, 0.85, 0.007);
    box(tv, white, 0, 1.37, -0.054, 1.526, 0.893, 0.046, 0.016);
    for (const side of [-1, 1]) {
        box(tv, black, 0.201 * side, 1.37, -0.098, 0.043, 0.505, 0.024);
        for (const dy of [-0.207, 0.207])
            cylinder(tv, steel, 0.201 * side, 1.37 + dy, -0.117, 0.008, 0.021).rotation.x =
                Math.PI / 2;
        for (const dx of [0.336, 0.722])
            for (const dy of [-0.406, 0.401]) {
                cylinder(tv, steel, dx * side, 1.37 + dy, -0.079, 0.006, 0.006).rotation.x =
                    Math.PI / 2;
            }
    }
    for (let j = 0; j < 2; j++) box(tv, black, 0, 1.33 + j * 0.133, -0.12, 0.611, 0.068, 0.029);
    box(tv, black, 0, 1.835, 0, 0.15, 0.064, 0.055, 0.021);
    cylinder(tv, 0x435368, 0, 1.835, 0.03, 0.021, 0.019).rotation.x = Math.PI / 2;
    box(tv, black, 0, 0.58, -0.12, 0.49, 0.031, 0.363);
    box(tv, 0x3b3a39, -0.097, 0.617, -0.192, 0.217, 0.051, 0.191, 0.011);
    oval(tv, 0x53ac79, -0.119, 0.62, -0.288, 0.005, 0.004, 0.003);
    const unit = group(tv, -0.427, 1.286, -0.106);
    box(unit, frame, 0, 0, 0, 0.281, 0.218, 0.056, 0.008);
    for (let i = 0; i < 18; i++)
        box(unit, steel, -0.119 + 0.014 * i, 0.086, -0.029, 0.006, 0.022, 0.003);
    for (let i = 0; i < 5; i++)
        box(unit, i < 3 ? black : white, -0.09 + 0.04 * i, -0.11, -0.018, 0.025, 0.025, 0.022);
    box(unit, black, 0.039, -0.072, -0.029, 0.139, 0.037, 0.006);
    const card = group(tv, -0.551, 1.61, -0.079, Math.PI);
    box(card, white, 0, 0, 0, 0.178, 0.229, 0.003);
    box(card, steel, 0, 0.083, 0.002, 0.1, 0.009, 0.001);
    for (const side of [-1, 1])
        for (let row = 0; row < 6; row++) {
            box(card, 0xacb9c7, 0.048 * side, 0.048 - row * 0.023, 0.003, 0.039, 0.014, 0.002);
        }
    for (let i = 0; i < 3; i++) {
        const x = -0.52 + 0.04 * i;
        cable(tv, i === 1 ? white : 0x29282a, 0.004, [
            [x, 1.17, -0.124],
            [x + 0.01, 1.083, -0.131],
            [-0.36, 0.892 - i * 0.072, -0.163],
            [-0.261, 0.629, -0.244],
            [-0.143, 0.629, -0.224]
        ]);
    }
    cable(tv, white, 0.006, [
        [-0.39, 1.17, -0.106],
        [-0.339, 1.063, -0.113],
        [-0.153, 1.139, -0.128],
        [-0.194, 1.322, -0.12]
    ]);
    cable(tv, black, 0.006, [
        [0, 1.825, -0.021],
        [0, 1.826, -0.086],
        [0.023, 1.721, -0.096],
        [0.074, 1.48, -0.103],
        [0.058, 0.825, -0.148],
        [0.147, 0.589, -0.161]
    ]);
    cable(tv, 0x232228, 0.006, [
        [-0.097, 0.632, -0.227],
        [-0.173, 0.632, -0.264],
        [-0.109, 0.291, -0.197],
        [0.07, 0.149, -0.051],
        [0.137, 0.684, 0.188],
        [0.135, 0.789, 0.345],
        [0.037, 0.795, 0.482],
        [-0.052, 0.795, 0.667]
    ]);
    cable(tv, 0x353536, 0.004, [
        [-0.435, 1.175, -0.125],
        [-0.363, 0.941, -0.153],
        [-0.437, 0.692, -0.049],
        [-0.291, 0.673, 0.167],
        [-0.249, 0.793, 0.361],
        [-0.159, 0.785, 0.478]
    ]);
}
