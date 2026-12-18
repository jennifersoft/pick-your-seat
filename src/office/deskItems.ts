import { CylinderGeometry, DoubleSide, MeshStandardMaterial, type Group } from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { black, frame, group, steel, white, type Kit } from './model';
import { desk } from './layout';

const covers = [0x485980, 0x9d483e, 0xeab34e, 0x254d67, 0xf1f0e7, 0x77677b];
function bookPile(kit: Kit, parent: Group, x: number, y: number, z: number, count: number) {
    const stack = group(parent, x, y, z);
    for (let i = 0; i < count; i++) {
        const book = group(
            stack,
            Math.sin(i) * 0.013,
            0.017 + i * 0.034,
            0,
            0.15 * Math.sin(i * 2.4)
        );
        const cover = covers[(count + i) % covers.length]!;
        kit.box(book, cover, 0, 0, 0, 0.236, 0.033, 0.172);
        kit.box(book, 0xfaf6eb, 0, 0, 0.006, 0.233, 0.027, 0.166);
        kit.box(book, white, 0.017, 0.017, -0.027, 0.123, 0.001, 0.011);
        kit.box(book, 0x99a5bb, 0.02, 0.017, -0.003, 0.114, 0.001, 0.006);
    }
}
function deskFan(kit: Kit, p: Group, x: number) {
    const { cylinder, ring, box, contact } = kit;
    const fan = group(p, x, 0, -0.053, -Math.sign(x) * 0.48);
    contact(fan, 0, 0, 0.218, 0.211, 0.005);
    cylinder(fan, white, 0, 0.014, 0, 0.072, 0.018);
    cylinder(fan, frame, 0, 0.094, 0, 0.012, 0.173);
    const motor = group(fan, 0, 0.187, 0.012);
    motor.rotation.x = -0.18;
    cylinder(motor, 0xb4b9b9, 0, 0, 0, 0.096, 0.055).rotation.x = Math.PI / 2;
    ring(motor, white, 0, 0, 0.029, 0.096);
    ring(motor, white, 0, 0, 0.033, 0.058);
    for (let i = 0; i < 16; i++) {
        const spoke = group(motor);
        spoke.rotation.z = (i * Math.PI) / 16;
        box(spoke, white, 0, 0, 0.034, 0.003, 0.192, 0.004);
    }
    cylinder(motor, white, 0, 0, 0.036, 0.024, 0.014).rotation.x = Math.PI / 2;
}
function centralDesk(kit: Kit, station: Group, y: number) {
    const { box, contact, cylinder, cable } = kit;
    const tower = group(station, 0.803, 0, 1.09, -Math.PI / 2);
    contact(tower, 0, 0, 0.72, 0.7);
    box(tower, 0x191c21, 0, 0.266, 0, 0.424, 0.506, 0.25, 0.019);
    box(tower, 0x292e38, 0, 0.264, 0.126, 0.39, 0.465, 0.004);
    for (const z of [-0.11, 0.11]) {
        cylinder(tower, 0x191d23, z, 0.345, 0.13, 0.078, 0.007).rotation.x = Math.PI / 2;
        kit.ring(tower, 0x454e60, z, 0.345, 0.136, 0.063);
    }
    for (let i = 0; i < 9; i++)
        box(tower, 0x121318, 0, 0.118 + i * 0.012, 0.13, 0.338, 0.005, 0.006);
    box(tower, 0x96ccff, 0.151, 0.445, 0.135, 0.033, 0.006, 0.004);
    cable(station, black, 0.008, [
        [0.86, 0.51, 1.01],
        [0.92, 0.53, 0.856],
        [0.949, 0.187, 0.559],
        [0.881, 0.157, 0.212],
        [0.884, y, -0.38]
    ]);
    // Return along the partition outside the opening to the central seat.
    cable(station, 0x526fa7, 0.007, [
        [-1.22, 0.02, -0.55],
        [-1.217, 0.022, -0.12],
        [-1.21, 0.012, 0.397],
        [-1.15, 0.013, 0.489],
        [-1.021, 0.011, 0.488],
        [-0.969, 0.036, 0.095],
        [-0.914, 0.334, -0.13],
        [-0.905, 0.702, -0.13]
    ]);
    box(station, frame, -1.045, 0.097, 0.061, 0.032, 0.101, 0.409);
    box(station, white, -1.021, 0.096, 0.111, 0.022, 0.067, 0.181);
    for (const z of [0.053, 0.116, 0.18])
        cylinder(station, steel, -1.005, 0.1, z, 0.022, 0.009).rotation.z = Math.PI / 2;
    box(station, 0x3e2f35, -0.26, y + 0.041, 0.29, 0.279, 0.045, 0.166, 0.017).rotation.y = 0.16;
    const board = group(station, 0, 0.228, 2.579);
    box(board, frame, 0, 0.823, 0, 1.75, 1.884, 0.04);
    box(board, 0xe2e2dc, 0, 0.835, -0.022, 1.685, 1.786, 0.025);
    for (const side of [-1, 1]) {
        box(board, white, 0.721 * side, -0.143, 0, 0.038, 0.143, 0.053);
        box(board, frame, 0.721 * side, -0.175, -0.091, 0.051, 0.031, 0.289);
        cylinder(board, black, 0.721 * side, -0.198, -0.202, 0.028, 0.029).rotation.z = Math.PI / 2;
    }
}
// A towel falls over the headrest with a longer fold on the back.
const cloth = new ParametricGeometry(
    (u, v, out) => {
        const t = 1 - 2 * u,
            a = (v - 0.5) * Math.PI;
        const edge = Math.pow(Math.abs(t), 6);
        const drape = Math.sin(a);
        const fold = Math.sin(12 * t + v * 3) * 0.011 + Math.sin(19 * t) * 0.006;
        out.set(
            t * (0.219 + 0.029 * Math.abs(drape)),
            1.262 +
                0.065 * Math.cos(a) -
                0.218 * edge -
                0.095 * drape * drape -
                0.18 * v ** 5 +
                fold,
            0.319 + drape * (0.112 + fold + 0.023 * edge)
        );
    },
    31,
    18
);
const bin = new CylinderGeometry(0.128, 0.082, 0.273, 24, 1, true);
export function deskItems(kit: Kit, station: Group, id: number, y: number, side: number) {
    const { box, cylinder, contact, ring, cable } = kit;
    const surface = group(station, 0, y + 0.009, 0);
    const aisle = -side;
    // Devices and loose objects stay with the desks regardless of the draw.
    if ([0, 1, 2, 5, 7, 11].includes(id)) deskFan(kit, surface, side * 0.801);
    if ([3, 6, 9, 10, 12].includes(id)) {
        const laptop = group(surface, side * 0.779, 0.014, -0.131, -side * 0.24);
        box(laptop, steel, 0, 0, 0, 0.294, 0.018, 0.207, 0.008);
        box(laptop, black, 0, 0.01, -0.028, 0.265, 0.003, 0.104);
        box(laptop, 0xc8ccce, 0, 0.01, 0.059, 0.104, 0.002, 0.061);
        box(laptop, steel, 0, 0.114, -0.114, 0.294, 0.21, 0.016, 0.006).rotation.x = -0.215;
        box(laptop, 0x394353, 0, 0.115, -0.103, 0.279, 0.182, 0.005).rotation.x = -0.215;
        contact(surface, side * 0.762, -0.129, 0.484, 0.372, 0.002);
    }
    if (id === 5 || id === 11 || id === 10) {
        bookPile(kit, surface, aisle * 0.734, 0.002, 0.202, id === 10 ? 6 : 3);
        box(surface, 0x7c558f, aisle * 0.647, 0.015, 0.361, 0.14, 0.012, 0.013).rotation.y = 0.18;
    }
    if ([0, 3, 5, 7, 9].includes(id))
        bookPile(kit, surface, side * 0.755, 0.002, 0.238, id === 7 ? 2 : 4);
    if (id === 7 || id === 11) {
        for (let i = 0; i < 6; i++) {
            const item = group(surface, side * (0.702 + 0.035 * i), 0.01, -0.329, -0.05);
            item.rotation.z = -side * 0.09;
            const h = 0.194 + (i % 3) * 0.034;
            box(item, covers[i]!, 0, h / 2, 0, 0.032, h, 0.135);
            box(item, 0xede4d1, 0, 0.072, 0.069, 0.026, 0.057, 0.004);
        }
    }
    if ([1, 2, 4, 8, 9].includes(id)) {
        const tablet = group(surface, aisle * 0.725, 0, 0.226, aisle * 0.176);
        box(tablet, 0x666871, 0, 0.009, 0, 0.235, 0.017, 0.157, 0.008);
        box(tablet, 0x222734, 0, 0.018, 0, 0.223, 0.003, 0.141);
        cylinder(tablet, white, 0, 0.013, 0.09, 0.006, 0.174).rotation.z = Math.PI / 2;
    }
    if (id === 8 || id === 12) {
        const color = id === 8 ? 0xb4ae9f : 0xd4d5d5;
        kit.add(
            station,
            cloth,
            new MeshStandardMaterial({ color, side: DoubleSide }),
            0,
            0,
            desk.seatOffset
        );
    }
    if (id === 5 || id === 1) {
        for (const dx of [-1, 1]) {
            const sleeve = box(
                station,
                id === 5 ? 0x3d3c42 : 0xe3e1d9,
                dx * 0.216,
                0.839,
                desk.seatOffset + 0.332,
                0.168,
                0.518,
                0.113,
                0.055
            );
            sleeve.rotation.z = 0.165 * dx;
        }
    }
    if (id === 10 || id === 1) {
        const bag = group(station, side * 0.754, 0.603, 0.62, side * 0.21);
        box(bag, 0x484952, 0, 0.156, 0, 0.312, 0.32, 0.166, 0.06);
        box(bag, 0x34343a, 0, 0.119, 0.081, 0.257, 0.194, 0.081, 0.039);
        cable(bag, 0x242630, 0.012, [
            [-0.05, 0.293, 0],
            [-0.038, 0.355, 0],
            [0.061, 0.35, 0],
            [0.081, 0.23, 0]
        ]);
    }
    if (id === 1 || id === 2 || id === 6 || id === 11) {
        const x = aisle * 0.967;
        contact(station, x, 0.49, 0.49, 0.495);
        kit.add(
            station,
            bin,
            new MeshStandardMaterial({ color: 0xf2f1e9, side: DoubleSide }),
            x,
            0.144,
            0.49
        );
        cylinder(station, 0xcfcac0, x, 0.113, 0.49, 0.099, 0.019);
        ring(station, white, x, 0.28, 0.49, 0.128).rotation.x = Math.PI / 2;
    }
    if (id === 5) {
        const trays = group(station, side * 0.947, 0, 0.73);
        box(trays, 0xbaac93, 0, 0.348, 0, 0.238, 0.684, 0.337);
        for (let j = 0; j < 10; j++) {
            box(trays, 0x858687, 0, 0.053 + 0.061 * j, 0.176, 0.21, 0.056, 0.021);
            box(trays, 0xd5d4cc, 0.034, 0.061 + j * 0.061, 0.188, 0.119, 0.019, 0.008);
        }
        bookPile(kit, station, side * 0.615, 0.604, 0.628, 3);
    }
    if (id === 12) centralDesk(kit, station, y);
    const mug = group(
        surface,
        aisle * 0.717,
        0,
        [1, 2, 4, 8, 9, 10, 11].includes(id) ? -0.08 : 0.149
    );
    const glaze = id % 2 === 1 ? white : 0x486265;
    contact(mug, 0, 0, 0.202, 0.209, 0.002);
    cylinder(mug, glaze, 0, 0.061, 0, 0.042, 0.12);
    cylinder(mug, 0x5a3e29, 0, 0.121, 0, 0.039, 0.002);
    ring(mug, glaze, 0, 0.121, 0, 0.04).rotation.x = Math.PI / 2;
    ring(mug, glaze, aisle * 0.045, 0.068, 0, 0.033);
    const folder = group(surface, aisle * 0.726, 0.007, -0.342, aisle * 0.137);
    box(folder, 0x928368, 0, 0, 0, 0.248, 0.012, 0.194);
    box(folder, 0xfffcf5, 0, 0.009, 0, 0.221, 0.006, 0.172).rotation.y = -0.067;
    for (let j = 0; j < 4; j++)
        box(folder, 0xb6bdd4, 0, 0.013, -0.054 + j * 0.02, 0.146, 0.001, 0.002);
    if (id === 12 || id === 11 || id === 4) {
        box(surface, black, 0.289, 0.021, -0.202, 0.082, 0.022, 0.076);
        box(surface, black, 0.289, 0.522, -0.188, 0.046, 0.046, 0.023);
        box(surface, black, 0.289, 0.545, -0.188, 0.074, 0.045, 0.056, 0.015);
        cylinder(surface, 0x284252, 0.287, 0.545, -0.157, 0.014, 0.009).rotation.x = Math.PI / 2;
    }
    for (const dx of [-1, 1]) {
        cable(surface, id % 2 ? black : 0xafb3b5, 0.004, [
            [dx * 0.25, 0.18, -0.247],
            [dx * 0.19, 0.038, -0.219],
            [dx * 0.127, 0.014, -0.144],
            [dx * 0.099, 0.015, -0.295],
            [dx * 0.235, 0.011, -0.407]
        ]);
        cylinder(surface, 0x595a5c, 0.235 * dx, 0.006, -0.406, 0.039, 0.008);
    }
}
