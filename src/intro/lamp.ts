import {
    CircleGeometry,
    CylinderGeometry,
    Group,
    LatheGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    ShaderMaterial,
    TorusGeometry,
    Vector2,
    Vector3
} from 'three';

function makeBeam() {
    const power = { value: 1 };
    const material = new ShaderMaterial({
        uniforms: { power },
        transparent: true,
        depthWrite: false,
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float power;
            varying vec2 vUv;
            void main() {
                float t = 1.0 - vUv.y;
                float reach = t * 148.0;
                float d = abs((vUv.x - 0.5) * 520.0);
                float radius = 25.2 + reach * 0.49;
                float edge = 1.4 + t * t * 47.0 + t * 12.0;
                float soft = 1.0 - smoothstep(radius - edge, radius + edge, d);
                float falloff = pow(max(0.0, 1.0 - t), 1.75);
                float glow = exp(-reach * 0.039 - d * d * 0.00061);
                float core = 1.0 - 0.28 * smoothstep(0.04, 0.98, d / radius);
                float intensity = power * soft * (0.92 * falloff * core + 0.18 * glow);
                vec3 hue = mix(vec3(1.0, 0.627, 0.031), vec3(1.0, 0.82, 0.42), glow);
                gl_FragColor = vec4(hue, clamp(intensity, 0.0, 0.99));
            }
        `
    });
    const beam = new Mesh(new PlaneGeometry(520, 148), material);
    beam.position.set(0, -74, -36);
    beam.renderOrder = -2;
    return { beam, power };
}

export function makeLamp() {
    const root = new Group();
    const ivory = new MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.47 });
    const pin = new MeshStandardMaterial({ color: 0xbcbab4, roughness: 0.36 });
    const light = new MeshBasicMaterial({ color: 0xffecaf });

    function lathe(profile: [number, number][]) {
        const points = profile.map(([radius, height]) => new Vector2(radius, height));
        return new Mesh(new LatheGeometry(points, 72), ivory);
    }

    const base = lathe([
        [0, -4],
        [27, -4],
        [28.3, -3.4],
        [29, -2],
        [29, 0],
        [28.4, 1.2],
        [26, 2.25],
        [17, 3.3],
        [8, 3.7],
        [6, 4.5],
        [5.3, 7],
        [0, 7]
    ]);
    base.position.set(111, -88, 0);
    base.rotation.x = 0.325;
    root.add(base);

    type Point = [number, number, number];
    function rod(from: Point, to: Point, radius: number, material = ivory) {
        const a = new Vector3(...from);
        const b = new Vector3(...to);
        const arm = new Mesh(new CylinderGeometry(radius, radius, a.distanceTo(b), 32), material);
        arm.position.lerpVectors(a, b, 0.5);
        arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize());
        root.add(arm);
    }

    rod([111, -84, 0], [124, 18, 0], 3.56);
    rod([124, 18, 0], [54, 100, 0], 3.7);
    rod([54, 100, 0], [1, 48, 0], 3.69);
    for (const [x, y] of [
        [124, 18],
        [54, 100]
    ] as const) {
        rod([x, y, -5.3], [x, y, 5.3], 8.45);
        rod([x, y, 5.4], [x, y, 6.25], 4.3, pin);
        rod([x, y, 6.3], [x, y, 6.64], 2.5);
    }

    const pivot = new Group();
    pivot.position.set(1, 49, 0);
    root.add(pivot);
    const head = new Group();
    head.position.y = -35;
    pivot.add(head);
    const shade = lathe([
        [25.2, 0.3],
        [26.7, 0.2],
        [27.6, 0.95],
        [27.5, 2],
        [10.5, 32.8],
        [9.6, 33.6],
        [8.2, 34],
        [7.4, 35],
        [7.4, 39],
        [6.8, 40.2],
        [0, 40.2]
    ]);
    shade.position.y = 1.5;
    const face = new Mesh(new CircleGeometry(26, 64), light);
    face.rotation.x = Math.PI / 2;
    face.position.y = 0.4;
    const rim = new Mesh(new TorusGeometry(26, 0.85, 10, 72), light);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.2;
    shade.add(face, rim);

    // Keep the light in the screen plane while the shade tilts toward the viewer.
    const { beam, power: brightness } = makeBeam();
    head.add(shade, beam);

    function tilt(tx: number, ty: number, power: number) {
        pivot.rotation.z = -0.44 + 0.07 * tx;
        shade.rotation.x = -0.31 + 0.1 * ty;
        brightness.value = power;
    }
    tilt(0, 0, 1);
    return { root, tilt };
}
