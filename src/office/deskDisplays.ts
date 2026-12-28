import {
    DataTexture,
    LinearFilter,
    LinearMipmapLinearFilter,
    MeshBasicMaterial,
    SRGBColorSpace,
    Vector3,
    type Group
} from 'three';
import { black, frame, group, steel, white, type Kit } from './model';

export interface DeskDisplays {
    monitors: 1 | 2;
    stand:
        | 'silver'
        | 'black'
        | 'arm'
        | 'books'
        | 'ochre'
        | 'glass'
        | 'mixed'
        | 'imac'
        | 'asymmetric'
        | 'left-shelf'
        | 'white-risers';
    display: 'off' | 'dark' | 'light' | 'mountain' | 'light-code';
    webcam?: boolean;
}

// A tiny original alpine wallpaper shared between the two lock screens.
function mountains() {
    const width = 192,
        height = 108;
    const pixels = new Uint8Array(width * height * 4);
    for (let col = 0; col < width; col++) {
        const x = col / width;
        const rocks = Math.sin(91 * x) * 0.018 + Math.sin(154 * x) * 0.01;
        const ridge = 0.77 - Math.abs(x - 0.58) * 1.18 + rocks + 0.057 * Math.cos(37 * x);
        for (let row = 0; row < height; row++) {
            const y = row / height;
            let rgb = [227 - 125 * y, 223 - 92 * y, 239 - 53 * y];
            if (y < 0.47 + 0.087 * Math.sin(18 * x) + rocks) rgb = [133, 147, 183];
            if (y < ridge) {
                const sun = x < 0.58 + 0.11 * (0.72 - y) + rocks;
                if (y > 0.56 + 0.052 * Math.sin(48 * x) + rocks)
                    rgb = sun ? [247, 244, 249] : [177, 192, 221];
                else rgb = sun ? [88, 105, 146] : [58, 67, 100];
            }
            if (y < 0.15 + 0.14 * Math.abs(2 * x - 1) + rocks) rgb = [38, 51, 75];
            pixels.set([...rgb, 255], (row * width + col) * 4);
        }
    }
    const map = new DataTexture(pixels, width, height);
    map.colorSpace = SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    map.needsUpdate = true;
    return new MeshBasicMaterial({ map });
}

// The elbow folds out behind the floating screen, leaving room for the laptop.
function monitorArm(kit: Kit, p: Group, height: number) {
    const { box, cylinder, rod, cable } = kit;
    const post = new Vector3(0.384, 0.2, -0.211);
    const elbow = new Vector3(0.185, 0.28, -0.184);
    const hinge = new Vector3(0, height, -0.079);
    box(p, black, post.x, 0.016, post.z, 0.105, 0.032, 0.082);
    cylinder(p, black, post.x, 0.132, post.z, 0.021, 0.226);
    cylinder(p, steel, post.x, 0.249, post.z, 0.018, 0.008);
    const brace = (a: Vector3, b: Vector3) => {
        const mid = a.clone().lerp(b, 0.5);
        const strut = box(p, black, mid.x, mid.y, mid.z, 0.044, a.distanceTo(b), 0.034);
        strut.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
    };
    brace(post, elbow);
    brace(elbow, hinge);
    rod(p, steel, elbow.clone().setY(0.24), hinge.clone().setY(height - 0.044), 0.009);
    for (const joint of [post, elbow, hinge]) {
        cylinder(p, 0x15191f, joint.x, joint.y, joint.z, 0.031, 0.081);
        cylinder(p, steel, joint.x, joint.y + 0.041, joint.z, 0.019, 0.004);
    }
    box(p, black, 0, height, -0.046, 0.11, 0.11, 0.038);
    cable(p, black, 0.005, [
        [-0.09, height - 0.11, -0.031],
        [0.04, height - 0.198, -0.08],
        [0.2, 0.22, -0.146],
        [post.x, 0.144, post.z],
        [post.x + 0.018, 0.013, post.z]
    ]);
}

function riser(kit: Kit, p: Group, stand: DeskDisplays['stand']) {
    const { box, cylinder } = kit;
    if (stand === 'white-risers') {
        for (const y of [0.02, 0.06]) {
            box(p, frame, 0, y, 0, 0.266, 0.04, 0.182);
            box(p, white, 0, y, 0, 0.268, 0.037, 0.184);
        }
        return 0.08;
    }
    if (stand === 'books') {
        [0x797397, 0xebece9, 0x4e6cc6].forEach((color, i) => {
            const book = group(p, (1 - i) * 0.01, 0.02 + i * 0.04, 0, (1 - i) * 0.073);
            box(book, color, 0, 0, 0, 0.336, 0.04, 0.219);
            box(book, white, 0, 0, 0.004, 0.332, 0.032, 0.214);
        });
        return 0.12;
    }
    if (stand === 'ochre') {
        box(p, 0xe2982d, 0, 0.084, 0, 0.603, 0.168, 0.245, 0.021);
        for (const side of [-1, 1]) {
            const fold = box(p, 0xd48c22, side * 0.292, 0.081, 0, 0.036, 0.159, 0.25, 0.016);
            fold.rotation.z = side * 0.154;
        }
        // Ryan keeps both drink containers on the cloth-covered shelf.
        const bottle = group(p, -0.203, 0.168, 0.079);
        cylinder(bottle, white, 0, 0.102, 0, 0.037, 0.204);
        cylinder(bottle, steel, 0, 0.204, 0, 0.036, 0.005);
        cylinder(bottle, white, 0, 0.216, 0, 0.036, 0.019);
        const tumbler = group(p, 0.193, 0.168, 0.081);
        cylinder(tumbler, 0xb0b5bb, 0, 0.083, 0, 0.043, 0.166);
        cylinder(tumbler, black, 0, 0.166, 0, 0.039, 0.002);
        kit.ring(tumbler, 0xe6ebee, 0, 0.167, 0, 0.042).rotation.x = Math.PI / 2;
        return 0.168;
    }
    if (stand === 'glass' || stand === 'imac' || stand === 'left-shelf') {
        for (const side of [-1, 1]) {
            for (const z of [-0.082, 0.082])
                cylinder(p, steel, 0.217 * side, 0.046, z, 0.014, 0.092);
        }
        box(p, kit.glass, 0, 0.094, 0, 0.513, 0.012, 0.219);
        box(p, 0x94aca9, 0, 0.094, 0.109, 0.513, 0.009, 0.004);
        return 0.1;
    }
    return 0;
}

export function deskDisplays(kit: Kit, surface: Group, screens: DeskDisplays) {
    const { box, cylinder, panel, cable, contact } = kit;
    const { stand, monitors, display, webcam } = screens;
    const mountain = display === 'mountain' ? mountains() : undefined;
    for (let i = 0; i < monitors; i++) {
        const imac = stand === 'imac' && i === 0;
        const small = stand === 'asymmetric' && i === 1;
        const square = stand === 'books';
        const arm = stand === 'arm';
        const wide = monitors === 1 || (stand === 'asymmetric' && !small);
        const width = square ? 0.511 : small ? 0.478 : wide ? 0.69 : 0.61;
        const height = square ? 0.426 : width * 0.58;
        const side = monitors === 1 ? 0 : i === 0 ? -1 : 1;
        const x = arm ? 0.085 : side * (width / 2 + 0.003) + (stand === 'asymmetric' ? 0.06 : 0);
        const p = group(surface, x, 0, -0.255, arm ? -0.12 : -side * 0.233);
        p.name = 'monitor';
        const leftOnly = stand === 'imac' || stand === 'left-shelf';
        const lift = riser(kit, p, leftOnly && i === 1 ? 'silver' : stand);
        const center = arm ? 0.49 : lift + height / 2 + (lift ? 0.105 : 0.15);
        const darkStand =
            stand === 'black' || stand === 'asymmetric' || (stand === 'mixed' && i === 0);
        const color = imac ? 0xaaa2e3 : square ? white : darkStand ? black : 0xafb4b9;
        if (arm) monitorArm(kit, p, center);
        else {
            contact(p, 0, 0, 0.54, 0.28, 0.002);
            box(p, color, 0, lift + 0.008, 0, 0.24, 0.016, 0.169);
            box(p, color, 0, lift + (center - lift) / 2, -0.068, 0.06, center - lift, 0.033);
            box(p, color, 0, center, -0.049, 0.095, 0.085, 0.058);
            cable(p, color === black ? black : steel, 0.003, [
                [0.081, center - height * 0.32, -0.019],
                [0.053, lift + 0.11, -0.106],
                [0.037, 0.015, -0.137],
                [0.13, 0.009, -0.15]
            ]);
        }
        const casing = imac ? color : square ? white : 0x242833;
        const chin = imac ? 0.047 : 0.01;
        box(p, casing, 0, center, 0, width, height, 0.038, 0.011);
        box(
            p,
            imac ? white : casing,
            0,
            center + chin / 2,
            0.019,
            width - 0.004,
            height - chin - 0.004,
            0.005
        );
        const screenHeight = height - chin - 0.017;
        const active = !small && display !== 'off';
        const light = display === 'light' || (display === 'light-code' && i === 0);
        panel(
            p,
            active ? (mountain ?? (light ? kit.lightDisplay : kit.monitorDisplay)) : 0x131822,
            0,
            center + chin / 2,
            0.022,
            width - 0.022,
            screenHeight
        );
        if (webcam && i === monitors - 1) {
            const y = center + height / 2;
            box(p, black, 0, y, -0.003, 0.046, 0.029, 0.055);
            cylinder(p, black, 0, y + 0.02, 0.017, 0.032, 0.04).rotation.x = Math.PI / 2;
            cylinder(p, 0x5894bc, 0, y + 0.02, 0.038, 0.015, 0.004).rotation.x = Math.PI / 2;
        }
    }
}
