import {
    CanvasTexture,
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    Mesh,
    MeshStandardMaterial,
    PlaneGeometry,
    Shape
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function plastic(color: number) {
    return new MeshStandardMaterial({ color, roughness: 0.44 });
}

export function makeBlocks(): Group {
    // Keep the original 25° tilt inside the group that floats with the pointer.
    const root = new Group();
    const toy = new Group();
    root.add(toy);
    toy.rotation.set(-0.23, 0.24, (-25 * Math.PI) / 180, 'ZXY');

    const unit = 10.8;
    const blue = plastic(0x199fdf);
    const violet = plastic(0x6933a4);
    const lime = plastic(0x9aca43);
    const green = plastic(0x159631);
    const rows = [[lime, blue, lime], [violet, violet], [plastic(0xffdb41)], []];
    const block = new RoundedBoxGeometry(2 * unit - 0.1, unit - 0.08, 12, 2, 0.68);
    const wedge = new Shape();
    wedge.moveTo(0, 0);
    wedge.lineTo(unit - 1.87, 0);
    wedge.lineTo(0, unit - 1.87);
    wedge.closePath();
    const slope = new ExtrudeGeometry(wedge, {
        depth: unit,
        bevelSize: 0.56,
        bevelThickness: 0.56,
        bevelSegments: 3
    });
    for (const [row, colors] of rows.entries()) {
        const y = -13.3 + row * unit;
        const edge = colors.length * unit;
        for (const side of [-1, 1]) {
            const material = row === 0 ? green : !edge && side === 1 ? violet : blue;
            const tip = new Mesh(slope, material);
            tip.scale.x = side;
            tip.position.set(side * (edge + 0.62), y + 0.62, -unit / 2);
            toy.add(tip);
        }
        for (const [i, material] of colors.entries()) {
            const part = new Mesh(block, material);
            part.position.set(-edge + (2 * i + 1) * unit, y + unit / 2, 0);
            toy.add(part);
        }
    }

    function base(y: number, w: number, h: number, depth: number, color: number) {
        const part = new Mesh(new RoundedBoxGeometry(w, h, depth, 2, 0.68), plastic(color));
        part.position.y = y;
        toy.add(part);
    }
    base(-15.8, 87, 4.95, 12.25, 0xe43429);
    base(-22.25, 25.2, 8, 11.8, 0xd82523);
    base(-27.8, 25.2, 4, 11.8, 0x195376);
    const wheelShape = new CylinderGeometry(3.48, 3.48, unit, 28);
    const orange = plastic(0xff9f08);
    for (const x of [-35.6, -24.8, 20.8, 31.6]) {
        const wheel = new Mesh(wheelShape, orange);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, -21.6, 0);
        toy.add(wheel);
    }
    return root;
}

export function makeKeys(): Group {
    const root = new Group();
    function key(
        x: number,
        y: number,
        w: number,
        h: number,
        depth: number,
        color: number,
        tilt: number,
        yaw: number,
        roll: number,
        label?: 'S' | 'Enter'
    ) {
        const group = new Group();
        group.position.set(x, y, 0);
        group.rotation.set(tilt, yaw, roll, 'ZXY');
        root.add(group);

        // Taper the rounded sides towards the printed face.
        const body = new RoundedBoxGeometry(w, h, depth, 4, 2.55);
        const pos = body.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const t = pos.getZ(i) / depth;
            pos.setXY(i, pos.getX(i) * (1 - 0.12 * t), pos.getY(i) * (1 - 0.14 * t));
        }
        body.computeVertexNormals();
        group.add(new Mesh(body, plastic(color)));
        if (!label) return;

        const ink = document.createElement('canvas');
        ink.width = 512;
        ink.height = 256;
        const ctx = ink.getContext('2d');
        if (!ctx) return;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = label === 'S' ? '600 212px Georgia,serif' : '600 104px Arial,sans-serif';
        ctx.fillText(label, 256, 135);
        const decal = new CanvasTexture(ink);
        decal.anisotropy = 4;
        const print = new Mesh(
            new PlaneGeometry(label === 'S' ? 35 : 36, 20),
            new MeshStandardMaterial({
                map: decal,
                transparent: true,
                depthWrite: false,
                roughness: 0.93
            })
        );
        print.position.z = depth / 2 + 0.035;
        group.add(print);
    }
    key(-61, -25.4, 31, 27, 11, 0xee3e2b, -0.83, 0.31, 0.415);
    key(-6.25, 24.5, 36, 33, 13, 0x39a8e1, -0.83, -0.16, -0.195, 'S');
    key(54, 7.6, 52, 30, 12, 0x13a67d, -0.91, -0.04, -0.113, 'Enter');
    return root;
}
