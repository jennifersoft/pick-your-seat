import {
    BoxGeometry,
    BufferGeometry,
    CylinderGeometry,
    TorusGeometry,
    CatmullRomCurve3,
    Group,
    InstancedMesh,
    SkinnedMesh,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    SphereGeometry,
    Vector3,
    type Material,
    type Object3D,
    type Texture
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { oak, softShadow, windowView, desktop, beamGrain, plaster } from './surfaces';
import type { Screen } from './monitorArt';
import type { Lighting } from './lighting';

type Finish = Material | number;
export const white = 0xfaf9f5,
    frame = 0xd5d6d2,
    steel = 0x8a9093,
    black = 0x23272c;
export const timber = 0xc38a4c,
    darkWood = 0x986238;

export function group(parent: Object3D, x = 0, y = 0, z = 0, rotation = 0) {
    const part = new Group();
    part.position.set(x, y, z);
    part.rotation.y = rotation;
    parent.add(part);
    return part;
}

export function createKit(lighting?: Lighting) {
    const shapes = createShapeKit();
    const oakTop = new MeshStandardMaterial({
        map: lighting?.oak ?? oak(5),
        color: 0xfff7ef,
        roughness: 0.42
    });
    const deskTop = new MeshStandardMaterial({ color: 0xf5f6fa, roughness: 0.57 });
    lighting?.apply(oakTop, 'desks');
    lighting?.apply(deskTop, 'desks');

    // Reuse a small set of static screens across the game, including the laptops.
    const displays = new Map<Screen, MeshBasicMaterial>();
    function monitorDisplay(app: Screen) {
        let display = displays.get(app);
        if (!display) {
            display = new MeshBasicMaterial({ map: desktop(app) });
            display.name = app;
            displays.set(app, display);
        }
        return display;
    }

    const post = new MeshStandardMaterial({ map: beamGrain(false), color: 0xf1eded });
    const beam = new MeshStandardMaterial({ map: beamGrain(true), color: 0xf1eded });
    const plasterFinish = new MeshStandardMaterial({ map: plaster() });
    const panelShape = new BoxGeometry();
    // Keep the horizontal cut faces white in plan view.
    const { normal, uv } = panelShape.attributes;
    for (let i = 0; i < normal!.count; i++) {
        if (normal!.getY(i) !== 0) uv!.setY(i, 0.5);
    }
    const windowGlass = new MeshBasicMaterial({ map: windowView() });
    const glass = new MeshStandardMaterial({
        color: 0xe2eef1,
        opacity: 0.68,
        transparent: true,
        depthWrite: false
    });
    function wall(
        p: Object3D,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        end?: 'front' | 'rear'
    ) {
        const finish = end && lighting ? plasterFinish.clone() : plasterFinish;
        if (end) lighting?.apply(finish, end);
        const part = shapes.add(p, panelShape, finish, x, y, z);
        part.scale.set(w, h, d);
        return part;
    }
    return {
        ...shapes,
        lighting,
        deskTop,
        wall,
        beam,
        post,
        monitorDisplay,
        oakTop,
        windowGlass,
        glass
    };
}
export type Kit = ReturnType<typeof createKit>;

function createShapeKit() {
    const unit = new BoxGeometry();
    // Bake keycaps separately so the overview can keep only their coloured tops.
    const keys = new BoxGeometry();
    keys.name = 'keycaps';
    const tube = new CylinderGeometry(1, 1, 1, 24);
    const wire = new CylinderGeometry(1, 1, 1, 6);
    const ringShape = new TorusGeometry(1, 0.075, 6, 36);
    const ball = new SphereGeometry(1, 10, 7);
    const face = new PlaneGeometry();
    const curves = new Map<string, BufferGeometry>();
    const colors = new Map<number, MeshStandardMaterial>();
    const solid = new MeshStandardMaterial({ roughness: 0.61 });
    const shadow = new MeshBasicMaterial({
        map: softShadow(),
        transparent: true,
        depthWrite: false
    });

    function material(finish: Finish) {
        if (typeof finish !== 'number') return finish;
        let mat = colors.get(finish);
        if (!mat) {
            mat = new MeshStandardMaterial({ color: finish });
            colors.set(finish, mat);
        }
        return mat;
    }

    function add(
        parent: Object3D,
        geo: BufferGeometry,
        finish: Finish,
        x: number,
        y: number,
        z: number
    ) {
        const mesh = new Mesh(geo, material(finish));
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }
    function box(
        p: Object3D,
        c: Finish,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        r = 0
    ) {
        if (r) {
            const key = [w, h, d, r].join(',');
            if (!curves.has(key)) curves.set(key, new RoundedBoxGeometry(w, h, d, 1, r));
            return add(p, curves.get(key)!, c, x, y, z);
        }
        const part = add(p, unit, c, x, y, z);
        part.scale.set(w, h, d);
        return part;
    }
    function keycap(
        p: Object3D,
        color: number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number
    ) {
        add(p, keys, color, x, y, z).scale.set(w, h, d);
    }
    function cylinder(
        p: Object3D,
        c: Finish,
        x: number,
        y: number,
        z: number,
        r: number,
        h: number
    ) {
        const part = add(p, r < 0.015 ? wire : tube, c, x, y, z);
        part.scale.set(r, h, r);
        return part;
    }
    function rod(p: Object3D, c: Finish, a: Vector3, b: Vector3, r: number) {
        const mid = a.clone().lerp(b, 0.5);
        const part = cylinder(p, c, mid.x, mid.y, mid.z, r, a.distanceTo(b));
        part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
        return part;
    }
    function ring(p: Object3D, c: Finish, x: number, y: number, z: number, r: number) {
        const part = add(p, ringShape, c, x, y, z);
        part.scale.setScalar(r);
        return part;
    }
    // Share the same narrow cylinder for all cable segments in a baked section.
    function cable(p: Object3D, c: Finish, r: number, points: [number, number, number][]) {
        const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
        const path = curve.getPoints((points.length - 1) * 4);
        const up = new Vector3(0, 1, 0);
        for (let i = 1; i < path.length; i++) {
            const a = path[i - 1]!,
                b = path[i]!;
            const mid = a.clone().lerp(b, 0.5);
            const piece = add(p, wire, c, mid.x, mid.y, mid.z);
            piece.scale.set(r, a.distanceTo(b) + r * 0.56, r);
            piece.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
        }
    }
    function oval(
        p: Object3D,
        c: Finish,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number
    ) {
        const part = add(p, ball, c, x, y, z);
        part.scale.set(w, h, d);
        return part;
    }
    function panel(p: Object3D, c: Finish, x: number, y: number, z: number, w: number, h: number) {
        const part = add(p, face, c, x, y, z);
        part.scale.set(w, h, 1);
        return part;
    }
    function contact(p: Object3D, x: number, z: number, w: number, d: number, y = 0.005) {
        panel(p, shadow, x, y, z, w, d).rotation.x = -Math.PI / 2;
    }
    // Batch repeated parts of each independently visible section into shared draw calls.
    function bake(section: Group, cast = true, contactOpacity = 1) {
        section.updateWorldMatrix(true, true);
        const inverse = section.matrixWorld.clone().invert();
        const batches = new Map<
            string,
            Mesh<BufferGeometry, MeshStandardMaterial | MeshBasicMaterial>[]
        >();
        // Only plain colour swatches share the solid shader. Keep custom finishes intact.
        const swatches = new Set(colors.values());
        section.traverse((obj) => {
            if (!(obj instanceof Mesh)) return;
            const key =
                obj.geometry.id + '-' + (swatches.has(obj.material) ? 'solid' : obj.material.id);
            if (!batches.has(key)) batches.set(key, []);
            batches.get(key)!.push(obj);
        });
        section.clear();
        for (const [key, items] of batches) {
            const first = items[0]!;
            let mat = key.endsWith('-solid') ? solid : first.material;
            if (mat === shadow && contactOpacity !== 1) {
                mat = shadow.clone();
                mat.opacity = contactOpacity;
            }
            const mesh = new InstancedMesh(first.geometry, mat, items.length);
            items.forEach((item, i) => {
                mesh.setMatrixAt(i, item.matrixWorld.premultiply(inverse));
                if (mat === solid) mesh.setColorAt(i, item.material.color);
            });
            mesh.castShadow =
                cast &&
                first.geometry !== wire &&
                !mat.transparent &&
                !(mat instanceof MeshBasicMaterial);
            mesh.receiveShadow = !mat.transparent;
            section.add(mesh);
        }
    }
    return { ring, cable, add, box, keycap, oval, cylinder, panel, rod, contact, bake };
}

export function disposeModel(root: Object3D) {
    const resources = new Set<Material | Texture | BufferGeometry | InstancedMesh>();
    root.traverse((obj) => {
        if (!(obj instanceof Mesh)) return;
        if (obj instanceof InstancedMesh) resources.add(obj);
        if (obj instanceof SkinnedMesh) obj.skeleton.dispose();
        resources.add(obj.geometry);
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
    });
    for (const resource of resources) resource.dispose();
}
