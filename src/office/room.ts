import { rearDetails } from './rear';
import {
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    MathUtils,
    MeshBasicMaterial,
    MeshStandardMaterial,
    Scene,
    Shape
} from 'three';
import { group, white, frame, steel, black, timber, type Kit } from './model';
import {
    crossDividers,
    dividerX,
    endZ,
    entranceGlass,
    entranceRack,
    fixedWalls,
    partitions,
    room,
    sideX
} from './layout';
import { blind, ceilingLight, floorboards, oak, painted } from './surfaces';
import { snowyWindows } from './snow';
import { coatStand, plant } from './fixtures';
import { meetingArea, workstations } from './furniture';

const { width, depth, height, entranceX } = room;
const doorWidth = 1.08;
const doorHeight = 2.19;
const jamb = 0.065;
const frameWidth = doorWidth + 2 * jamb;

function exitSign(kit: Kit, p: Group, x: number) {
    kit.box(p, frame, x, 2.36, 0.033, 0.414, 0.187, 0.065);
    const sign = new MeshBasicMaterial({
        map: painted(256, 104, (ctx) => {
            ctx.fillStyle = '#309b7a';
            ctx.fillRect(0, 0, 256, 104);
            ctx.font = 'bold 73px Arial';
            ctx.fillStyle = 'white';
            ctx.fillText('EXIT', 46, 78);
        })
    });
    kit.panel(p, sign, x, 2.36, 0.067, 0.38, 0.16);
}

// Keep a single wall with the original room-wide plaster UVs and projected light.
function entranceWall(kit: Kit, p: Group) {
    const left = entranceX - doorWidth / 2;
    const right = entranceX + doorWidth / 2;
    const outline = new Shape();
    outline.moveTo(-sideX, 0);
    outline.lineTo(left, 0);
    outline.lineTo(left, doorHeight);
    outline.lineTo(right, doorHeight);
    outline.lineTo(right, 0);
    outline.lineTo(sideX, 0);
    outline.lineTo(sideX, height);
    outline.lineTo(-sideX, height);
    outline.closePath();
    const geometry = new ExtrudeGeometry(outline, { depth: 0.136, bevelEnabled: false });
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < position.count; i++) {
        const v = normal.getY(i) === 0 ? position.getY(i) / height : 0.5;
        uv.setXY(i, position.getX(i) / width + 0.5, v);
    }
    kit.wall(p, 0, 0, -0.136, 1, 1, 1, 'front').geometry = geometry;

    for (const side of [-1, 1]) {
        const x = entranceX + (side * (doorWidth + jamb)) / 2;
        kit.box(p, timber, x, doorHeight / 2, 0.04, jamb, doorHeight, 0.086);
    }
    kit.box(p, timber, entranceX, doorHeight + 0.025, 0.04, frameWidth, 0.05, 0.086);
}

function endWall(kit: Kit, p: Group, rear: boolean) {
    const { box, cylinder } = kit;
    const x = rear ? 0.12 : entranceX;
    if (rear) kit.wall(p, 0, height / 2, -0.068, width, height, 0.136, 'rear');
    else entranceWall(kit, p);
    // Mount the beam on the inner face (z = 0) so its ends never overlap the plaster.
    const beamDepth = 0.103;
    box(p, kit.beam, 0, height - 0.15, beamDepth / 2, width, 0.294, beamDepth);
    exitSign(kit, p, x);
    if (rear) {
        const doorW = 1.23;
        box(p, timber, x, 1.12, 0.04, doorW + 0.13, 2.24, 0.086);
        box(p, white, x, 1.095, 0.089, doorW, 2.19, 0.068, 0.012);
        box(p, kit.windowGlass, x, 1.12, 0.132, doorW - 0.134, 1.99, 0.012);
        box(p, frame, x, 1.12, 0.144, 0.045, 2, 0.03);
    } else {
        cylinder(p, 0xb22519, x + 0.91, 0.258, 0.2, 0.116, 0.437);
        cylinder(p, black, x + 0.91, 0.516, 0.2, 0.032, 0.11);
        box(p, black, x + 0.88, 0.565, 0.2, 0.16, 0.03, 0.05);
        box(p, white, x + 0.91, 0.26, 0.315, 0.11, 0.16, 0.009);
        kit.cable(p, black, 0.012, [
            [x + 0.893, 0.537, 0.194],
            [x + 0.762, 0.488, 0.193],
            [x + 0.776, 0.286, 0.242]
        ]);
        box(p, frame, x + 0.702, 1.212, 0.019, 0.103, 0.17, 0.035);
        box(p, white, x + 0.702, 1.214, 0.041, 0.074, 0.116, 0.017);
        box(p, frame, 0, 2.491, 0.063, 1.328, 0.069, 0.089);
        box(p, 0x353532, 0, 2.451, 0.083, 1.301, 0.02, 0.042);
    }
}

function entranceDoor(kit: Kit, front: Group) {
    const { box, panel, bake } = kit;
    // Pivot at the room-facing left edge. The door swings into the room, away
    // from the arriving character and the turn to the right of the threshold.
    const hinge = group(front, entranceX - doorWidth / 2, 0, 0.123);
    const leaf = group(hinge, doorWidth / 2, 0, -0.123);
    box(leaf, 0x423a35, 0, doorHeight / 2, 0.089, doorWidth, doorHeight, 0.068, 0.012);
    box(leaf, black, 0.397, 1.16, 0.146, 0.092, 0.238, 0.052, 0.02);
    box(leaf, steel, 0.397, 1.16, 0.174, 0.079, 0.201, 0.011);
    box(leaf, steel, 0.34, 0.967, 0.18, 0.173, 0.041, 0.094, 0.017);
    kit.cylinder(leaf, steel, 0.397, 0.962, 0.141, 0.052, 0.044).rotation.x = Math.PI / 2;
    box(leaf, steel, -0.284, 2.09, 0.174, 0.26, 0.068, 0.088);
    kit.cable(leaf, steel, 0.012, [
        [-0.341, 2.09, 0.211],
        [-0.505, 2.09, 0.276],
        [-doorWidth / 2, 2.154, 0.123]
    ]);
    const sign = new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        map: painted(512, 100, (ctx) => {
            ctx.font = 'bold 53px Arial';
            ctx.fillStyle = '#fafafa';
            ctx.fillText('R&D CENTER', 73, 70);
        })
    });
    panel(leaf, sign, 0, 1.6, 0.126, 0.74, 0.145);
    bake(hinge, false);

    // Only the view through the doorway needs a corridor. Face its surfaces
    // inwards and remove it entirely from the closed diorama's silhouette.
    const hall = group(front, entranceX);
    const length = 1.15;
    const finish = new MeshBasicMaterial({
        map: painted(16, 256, (ctx) => {
            const light = ctx.createLinearGradient(0, 0, 0, 256);
            light.addColorStop(0, '#d1a779');
            light.addColorStop(0.14, '#ffe8bb');
            light.addColorStop(0.87, '#b19278');
            light.addColorStop(1, '#79614d');
            ctx.fillStyle = light;
            ctx.fillRect(0, 0, 16, 256);
            ctx.fillStyle = '#795c45';
            ctx.fillRect(0, 242, 16, 14);
        })
    });
    panel(hall, finish, 0, doorHeight / 2, -length, doorWidth, doorHeight);
    for (const side of [-1, 1]) {
        const x = (side * doorWidth) / 2;
        const span = length - 0.136;
        const face = panel(hall, finish, x, doorHeight / 2, -length + span / 2, span, doorHeight);
        face.rotation.y = (-side * Math.PI) / 2;
    }
    panel(hall, 0xa68466, 0, 0, -length / 2, doorWidth, length).rotation.x = -Math.PI / 2;
    panel(hall, white, 0, doorHeight, -length / 2, doorWidth, length).rotation.x = Math.PI / 2;
    bake(hall, false);
    // A depth-only roof keeps the short corridor behind the wall as the camera
    // rises. It must cover oblique sight lines as well as a straight plan view.
    const mask = panel(
        hall,
        new MeshBasicMaterial({ colorWrite: false }),
        0,
        height,
        -length / 2,
        width,
        length
    );
    mask.rotation.x = -Math.PI / 2;
    mask.renderOrder = -1;
    hall.visible = false;

    return (fraction: number) => {
        const open = MathUtils.clamp(fraction, 0, 1);
        hinge.rotation.y = (-open * Math.PI) / 2;
        hall.visible = open > 0;
    };
}

function windowWall(kit: Kit, wall: Group, glass: MeshBasicMaterial, blinds: boolean) {
    const { box, panel, cylinder } = kit;
    const shades = new MeshBasicMaterial({ map: blind() });
    kit.wall(wall, 0, height / 2, -0.077, depth, height, 0.15);
    for (let i = 0; i < 4; i++) {
        const x = ((i - 1.5) * depth) / 4;
        const bay = group(wall, x, 0, 0);
        box(bay, kit.beam, 0, 1.54, 0.012, 2.29, 1.46, 0.055);
        box(bay, 0x95714b, 0, 1.54, 0.04, 2.22, 1.4, 0.042);
        box(bay, white, 0, 1.54, 0.066, 2.18, 1.355, 0.023);
        box(bay, kit.beam, 0, 2.242, 0.081, 2.29, 0.058, 0.18);
        for (const side of [-1, 1]) box(bay, kit.post, side * 1.12, 1.54, 0.08, 0.047, 1.43, 0.18);
        for (let j = -1; j <= 1; j++) {
            const sash = group(bay, j * 0.708, 1.54, 0.084);
            box(sash, 0xa59f94, 0, 0, 0, 0.707, 1.33, 0.018);
            box(sash, white, 0, 0, 0.016, 0.698, 1.32, 0.022);
            panel(sash, glass, 0, 0, 0.03, 0.602, 1.219);
            const drop = blinds ? 0.41 - ((i * 3 + j + 1) % 4) * 0.042 : 0.075;
            panel(sash, shades, 0, 0.607 - drop / 2, 0.041, 0.593, drop);
            for (const y of [0.601, 0.604 - drop]) {
                box(sash, frame, 0, y, 0.05, 0.6, 0.016, 0.019);
                for (const side of [-1, 1])
                    box(sash, steel, side * 0.254, y, 0.063, 0.018, 0.025, 0.008);
            }
            for (const y of [-0.49, 0.49]) cylinder(sash, 0xe5e3da, 0.339, y, 0.038, 0.012, 0.084);
            box(sash, frame, -0.325, 0, 0.04, 0.025, 0.127, 0.03);
            box(sash, white, -0.325, 0, 0.067, 0.024, 0.03, 0.048);
            box(sash, 0xe9e8e3, -0.344, -0.05, 0.091, 0.02, 0.134, 0.017).rotation.z = -0.34;
        }
        box(bay, kit.beam, 0, 0.824, 0.098, 2.32, 0.056, 0.238);
        if (blinds && i === 1) {
            cylinder(bay, 0x254032, 0.37, 0.958, 0.16, 0.044, 0.212);
            cylinder(bay, black, 0.37, 1.066, 0.16, 0.046, 0.01);
            for (const u of [0.64, 0.88]) {
                cylinder(bay, white, u, 0.887, 0.15, 0.048, 0.07);
                kit.oval(bay, 0x8d9a55, u, 0.957, 0.15, 0.031, 0.05, 0.031);
            }
        }
        if (!blinds && i === 0) {
            for (let b = 0; b < 14; b++) {
                const bx = -0.71 + b * 0.031;
                const h = 0.2 + (b % 5) * 0.013;
                box(
                    bay,
                    [0x485581, 0x924a3f, 0xdfc997, 0x435675, 0xb3b7cb][b % 5]!,
                    bx,
                    0.853 + h / 2,
                    0.136,
                    0.029,
                    h,
                    0.14
                );
                box(bay, 0xf1ede5, bx, 0.94, 0.209, 0.028, 0.107, 0.006);
            }
            for (let j = 0; j < 4; j++)
                box(
                    bay,
                    j % 2 ? white : 0x7e8ba2,
                    -0.04,
                    0.87 + j * 0.036,
                    0.14,
                    0.246,
                    0.035,
                    0.17
                ).rotation.y = 0.08 * j;
        }
        if (!blinds && i === 3) {
            for (let j = 0; j < 6; j++)
                box(
                    bay,
                    j % 2 ? 0xefece1 : 0xcdc3aa,
                    -0.22,
                    0.865 + j * 0.026,
                    0.14,
                    0.19,
                    0.025,
                    0.16
                ).rotation.y = Math.sin(j) * 0.15;
        }
        box(bay, frame, 0, 0.357, 0.008, 0.125, 0.086, 0.025);
        for (const dx of [-0.03, 0.03])
            cylinder(bay, 0xbab8af, dx, 0.357, 0.023, 0.021, 0.007).rotation.x = Math.PI / 2;
    }
    const beamY = height - 0.145;
    const beamHeight = 0.294;
    // Stop the posts at the beam so their tops cannot z-fight with the white wall cap.
    const postHeight = beamY - beamHeight / 2;
    for (let i = -2; i <= 2; i++) {
        const x = (i * depth) / 4;
        box(wall, kit.post, x, postHeight / 2, 0.025, 0.223, postHeight, 0.201);
        for (const dx of [-0.067, 0.067])
            for (const y of [2.36, 2.46]) {
                cylinder(wall, steel, x + dx, y, 0.135, 0.018, 0.018).rotation.x = Math.PI / 2;
                cylinder(wall, frame, x + dx, y, 0.15, 0.009, 0.018).rotation.x = Math.PI / 2;
            }
    }
    box(wall, kit.beam, 0, beamY, 0.06, depth + 0.16, beamHeight, 0.196);
}

function ceiling(kit: Kit, p: Group) {
    const { box, cylinder, panel } = kit;
    const panels = new MeshBasicMaterial({ color: 0xffffff });
    const halo = new MeshBasicMaterial({
        map: ceilingLight(),
        transparent: true,
        depthWrite: false
    });
    const wash = halo.clone();
    wash.opacity = 0.37;
    const ceilingBoard = new MeshStandardMaterial({ color: 0xf8f8f6, emissive: 0x706f6e });
    box(p, ceilingBoard, 0, height + 0.05, 0, width, 0.112, depth);
    for (const z of [-3.2, 0, 3.2]) {
        const beam = group(p, 0, height - 0.145, z);
        box(beam, kit.beam, 0, 0, 0, width, 0.294, 0.216);
        for (const side of [-1, 1]) {
            box(beam, 0xdbceb0, side * 4.98, -0.155, 0, 0.21, 0.022, 0.208);
            for (const u of [4.83, 4.94, 5.05])
                for (const y of [-0.068, 0.069]) {
                    cylinder(beam, 0xb5ab98, side * u, y, 0, 0.018, 0.233).rotation.x = Math.PI / 2;
                    cylinder(beam, steel, side * u, y, 0, 0.011, 0.255).rotation.x = Math.PI / 2;
                }
        }
        for (const x of [-3.82, -1.68, 1.68, 3.82]) {
            panel(beam, wash, x, -0.085, 0.11, 1.32, 0.73);
            const far = panel(beam, wash, x, -0.085, -0.11, 1.32, 0.73);
            far.rotation.y = Math.PI;
        }
    }
    for (const x of [-3.82, -1.65, 1.65, 3.82])
        for (const z of [-4.8, -1.6, 1.6, 4.8]) {
            box(p, frame, x, height - 0.014, z, 0.29, 0.022, 0.105);
            box(p, 0x787775, x, height - 0.023, z, 0.273, 0.008, 0.085);
            for (const dx of [-0.089, 0, 0.089]) {
                cylinder(p, white, x + dx, height - 0.03, z, 0.041, 0.011);
                cylinder(p, panels, x + dx, height - 0.039, z, 0.034, 0.01);
            }
            panel(p, halo, x, height - 0.048, z, 0.92, 0.67).rotation.x = Math.PI / 2;
        }
    for (const z of [-4.45, 2.45]) {
        const vent = group(p, 0, height, z);
        box(vent, white, 0, -0.05, 0, 0.96, 0.11, 0.96, 0.026);
        box(vent, 0x6e6a65, 0, -0.109, 0, 0.574, 0.018, 0.574);
        for (let i = -12; i <= 12; i++) {
            box(vent, frame, 0, -0.125, i * 0.023, 0.582, 0.017, 0.009);
            box(vent, frame, i * 0.023, -0.125, 0, 0.009, 0.017, 0.582);
        }
        for (let j = 0; j < 4; j++) {
            const vane = group(vent, 0, 0, 0, (Math.PI * j) / 2);
            box(vane, 0x53544f, 0, -0.105, 0.384, 0.71, 0.01, 0.074);
            box(vane, white, 0, -0.127, 0.411, 0.671, 0.017, 0.083).rotation.x = 0.43;
        }
        cylinder(vent, white, 0, -0.147, 0, 0.074, 0.094);
        for (let j = 0; j < 8; j++) {
            const blade = group(vent, 0, -0.182, 0, (Math.PI * j) / 4);
            box(blade, frame, 0, 0, 0.154, 0.012, 0.009, 0.26);
            box(blade, white, 0, 0, 0.31, 0.097, 0.009, 0.198).rotation.z = 0.28;
        }
    }
    const projector = group(p, 0, height - 0.46, -1.14);
    cylinder(projector, steel, 0, 0.27, 0, 0.026, 0.415);
    cylinder(projector, black, 0, 0.439, 0, 0.071, 0.029);
    box(projector, white, 0, 0, 0, 0.348, 0.129, 0.275, 0.027);
    box(projector, 0x313338, 0, 0, -0.137, 0.298, 0.078, 0.008);
    cylinder(projector, black, -0.091, 0, -0.146, 0.042, 0.043).rotation.x = Math.PI / 2;
    cylinder(projector, 0x4c5a64, -0.091, 0, -0.17, 0.029, 0.008).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++)
        box(projector, frame, 0.012 + i * 0.01, 0, -0.144, 0.005, 0.067, 0.009);
}

function dividers(kit: Kit, p: Group) {
    const { box, panel, glass } = kit;
    for (const side of [-1, 1]) {
        const x = side * dividerX;
        for (const z of crossDividers) {
            box(p, white, x + side * 1.136, 0.62, z, 2.25, 1.24, 0.055);
            box(p, glass, x + side * 1.136, 1.39, z, 2.25, 0.305, 0.025, 0.012);
        }
        for (const [i, [a, b]] of partitions(side).entries()) {
            const z = (a + b) / 2;
            const section = group(p, x, 0, z, (-side * Math.PI) / 2);
            const span = b - a;
            kit.wall(section, 0, 1.04, 0, span, 2.08, 0.083);
            if (i === 1) {
                box(section, frame, 0, 1.34, 0.055, span - 0.04, 1.31, 0.023);
                box(section, 0xeaf0ef, 0, 1.34, 0.078, span - 0.063, 1.28, 0.033);
                box(section, white, 0, 2.013, 0.052, span, 0.037, 0.104);
                box(section, steel, 0.867, 0.713, 0.121, 0.149, 0.03, 0.073);
                box(section, white, 0.867, 0.74, 0.121, 0.154, 0.029, 0.078);
                box(section, white, 0, 0.664, 0.085, span, 0.06, 0.156);
                for (let j = 0; j < 5; j++) {
                    const dx = -0.586 + j * 0.275;
                    box(section, frame, dx, 0.712, 0.139, 0.13, 0.024, 0.023);
                    box(
                        section,
                        [0x252933, 0xc84040, 0x527cba][j % 3]!,
                        dx + 0.063,
                        0.712,
                        0.139,
                        0.042,
                        0.025,
                        0.024
                    );
                }
            } else {
                const num = side === 1 ? i + 1 : 6 - i;
                const ink = new MeshBasicMaterial({
                    alphaTest: 0.45,
                    map: painted(256, 320, (ctx) => {
                        ctx.fillStyle = '#202223';
                        ctx.font = '900 189px Arial';
                        ctx.fillText(String(num), 68, 171);
                        ctx.font = 'bold 24px Arial';
                        ctx.fillText('SECTION', 72, 211);
                        ctx.fillRect(43, 224, 170, 8);
                        ctx.font = 'bold 15px Arial';
                        ctx.fillText('JENNIFERSOFT INC.', 52, 256);
                        ctx.fillText('DEVELOPMENT TEAM', 42, 276);
                    })
                });
                panel(
                    section,
                    ink,
                    (i === 0 ? 1 : -1) * side * (span / 2 - 0.32),
                    1.51,
                    0.043,
                    0.533,
                    0.666
                );
            }
        }
    }
    for (const [x, z, w, d] of fixedWalls) kit.wall(p, x, 1.04, z, w, 2.08, d);
    const [x, z, thickness, span] = entranceGlass;
    const frosted = glass.clone();
    // Diffuse window light above the desk and a warmer reflection near the floor.
    frosted.map = painted(8, 128, (ctx) => {
        const light = ctx.createLinearGradient(0, 0, 0, 128);
        light.addColorStop(0, '#dbe7f0');
        light.addColorStop(0.32, '#f2fcff');
        light.addColorStop(0.72, '#b4acaa');
        light.addColorStop(1, '#d4d6e0');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, 8, 128);
    });
    frosted.opacity = 0.82;
    box(p, frosted, x, 1.045, z, thickness, 2.07, span, 0.009);
    box(p, steel, x, 0.006, z, 0.024, 0.012, span);
    for (const y of [0.36, 1.93]) {
        box(p, steel, x, y, z - span / 2 + 0.008, 0.038, 0.04, 0.036, 0.004);
    }
}

export function createRoom(scene: Scene, kit: Kit) {
    const shell = group(scene);
    const { box, panel, bake } = kit;
    box(shell, 0xd4bc9b, 0, -0.143, 0, width + 0.21, 0.28, depth + 0.21, 0.048);
    const floor = new MeshStandardMaterial({
        map: kit.lighting ? oak(62) : floorboards(),
        roughness: 0.61
    });
    kit.lighting?.apply(floor, 'floor');
    panel(shell, floor, 0, 0, 0, width, depth).rotation.x = -Math.PI / 2;
    for (const x of [-sideX, sideX]) {
        box(shell, white, x, 0.105, 0, 0.11, 0.21, depth);
    }
    box(shell, white, 0, 0.105, endZ, width, 0.21, 0.12);
    for (const side of [-1, 1]) {
        const edge = side * sideX;
        const trim = entranceX + (side * frameWidth) / 2;
        box(shell, white, (edge + trim) / 2, 0.105, -endZ, Math.abs(edge - trim), 0.21, 0.12);
    }
    bake(shell, false);
    const front = group(scene, 0, 0, -endZ);
    const rear = group(scene, 0, 0, endZ, Math.PI);
    const left = group(scene, -sideX, 0, 0, Math.PI / 2);
    const right = group(scene, sideX, 0, 0, -Math.PI / 2);
    endWall(kit, front, false);
    endWall(kit, rear, true);
    const snow = snowyWindows();
    windowWall(kit, left, snow.glass, false);
    windowWall(kit, right, snow.glass, true);
    const roof = group(scene);
    ceiling(kit, roof);
    for (const wall of [front, rear, left, right, roof]) bake(wall, false);
    const setEntranceOpen = entranceDoor(kit, front);

    const walls = group(scene);
    dividers(kit, walls);
    bake(walls);
    const floorObjects = group(scene);
    const animated = group(scene);
    const lift = group(animated);
    workstations(kit, floorObjects, lift);
    bake(lift);
    meetingArea(kit, floorObjects);
    const grow = rearDetails(kit, floorObjects, animated);
    // Leave room for the leaf to swing past the plant in the narrow recess.
    const corner = group(floorObjects, -2.66, 0, -6.12);
    corner.scale.set(0.63, 0.93, 0.63);
    plant(kit, corner, 0, 0);
    coatStand(kit, floorObjects, -2.63, -4.14);
    coatStand(kit, floorObjects, -1.46, 0.81);
    coatStand(kit, floorObjects, 1.437, 1.611, 'metal');
    coatStand(kit, floorObjects, entranceRack.x, entranceRack.z, 'entrance');
    const purifier = group(floorObjects, 1.47, 0, 0.095);
    const grille = new MeshStandardMaterial({
        map: painted(1024, 448, (ctx) => {
            ctx.fillStyle = '#f5f5f3';
            ctx.fillRect(0, 0, 1024, 448);
            ctx.fillStyle = '#828487';
            for (let row = 0; row < 35; row++)
                for (let j = 0; j < 64; j++) {
                    ctx.beginPath();
                    ctx.arc(8 + (row % 2) * 8 + 16 * j, 6 + row * 13, 4.3, 0, Math.PI * 2);
                    ctx.fill();
                }
        })
    });
    kit.contact(purifier, 0, 0, 0.896, 0.86);
    kit.cylinder(purifier, black, 0, 0.032, 0, 0.215, 0.064);
    kit.add(purifier, new CylinderGeometry(0.232, 0.216, 0.531, 48), grille, 0, 0.327, 0);
    kit.cylinder(purifier, white, 0, 0.683, 0, 0.232, 0.182);
    kit.cylinder(purifier, black, 0, 0.782, 0, 0.231, 0.025);
    kit.ring(purifier, white, 0, 0.796, 0, 0.22).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++)
        kit.ring(purifier, 0x46484b, 0, 0.797, 0, 0.044 + 0.029 * i).rotation.x = Math.PI / 2;
    kit.cylinder(purifier, 0x222528, 0, 0.803, 0, 0.104, 0.022);
    // The floor pass already contains static contact shadows. Keep live ones at full opacity.
    bake(floorObjects, true, kit.lighting ? 0.21 : 1);
    return {
        front,
        setEntranceOpen,
        rear,
        left,
        right,
        roof,
        walls,
        floorObjects,
        animated,
        lift,
        grow,
        snowTime: snow.seconds,
        season: snow.season
    };
}
