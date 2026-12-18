import {
    CubicBezierCurve3,
    Float32BufferAttribute,
    Group,
    LatheGeometry,
    Mesh,
    MeshStandardMaterial,
    Path,
    SphereGeometry,
    TubeGeometry,
    Vector3
} from 'three';

function ceramicBody() {
    // Trace the flower.svg outline up to the rolled lip and back down inside.
    const p = new Path();
    p.moveTo(0, -113.5);
    p.lineTo(13, -113.5);
    p.bezierCurveTo(22.05, -113.5, 28.85, -105.25, 27.15, -96.38);
    p.lineTo(16.93, -43.2);
    p.bezierCurveTo(14.76, -31.85, 14.85, -20.22, 17.18, -8.92);
    p.lineTo(21.94, 13.27);
    p.bezierCurveTo(22.32, 15.1, 19.14, 15.42, 18.82, 13.86);
    p.lineTo(13.9, -8.5);
    p.lineTo(0, -8.5);
    const profile = p.getPoints(16);
    const segments = 64;
    const ceramic = new LatheGeometry(profile, segments);
    const colors: number[] = [];
    for (let i = 0; i <= segments; i++) {
        profile.forEach((point, j) => {
            const shade = j < profile.length - 4 ? 1 : point.y > 12 ? 0.28 : 0.025;
            colors.push(shade, shade, shade);
        });
    }
    ceramic.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return new Mesh(
        ceramic,
        new MeshStandardMaterial({ color: 0xfffdf8, vertexColors: true, roughness: 0.49 })
    );
}

export function makeVase(): { root: Group; sprigs: Group[] } {
    const root = new Group();
    const vase = new Group();
    root.add(vase);
    vase.rotation.x = Math.PI / 18;
    vase.scale.y = 0.996;
    vase.position.set(0.075, 0.33, 0);
    const body = ceramicBody();
    body.position.x = -0.93;
    vase.add(body);

    const green = new MeshStandardMaterial({ color: 0x50d866, roughness: 0.56 });
    const bud = new SphereGeometry(10.79, 32, 20);
    const stems = [
        [-3, -4, -12, 32, -29, 82, -18.2, 103.7, -4, 0xff6075],
        [0, 0, -5, 42, 10, 63, 27.55, 80.5, -2, 0xff8645],
        [-7, 1, -12, 21, -16, 32, -27.7, 41.9, 5, 0xff6075],
        [-6, 5, -3, 21, -1, 45, -4.1, 71.5, 7, 0xffacff],
        [0, 5, 1, 14, 8, 28, 14, 34, 6, 0]
    ] as const;
    const sprigs: Group[] = [];
    for (const [x, z, ax, ay, bx, by, endX, endY, endZ, color] of stems) {
        // Pivot each stem and its bloom together inside the vase.
        const sprig = new Group();
        sprig.position.set(x, -7, z);
        vase.add(sprig);
        sprigs.push(sprig);
        const end = new Vector3(endX, endY, endZ).sub(sprig.position);
        const curve = new CubicBezierCurve3(
            new Vector3(),
            new Vector3(ax, ay, z).sub(sprig.position),
            new Vector3(bx, by, endZ).sub(sprig.position),
            end
        );
        sprig.add(new Mesh(new TubeGeometry(curve, 30, 2.12, 10), green));
        if (!color) continue;
        const bloom = new Mesh(bud, new MeshStandardMaterial({ color, roughness: 0.53 }));
        bloom.position.copy(end);
        sprig.add(bloom);
    }
    return { root, sprigs };
}
