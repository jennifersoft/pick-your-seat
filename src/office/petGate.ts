import { Group, MathUtils, type Vector3 } from 'three';
import { endZ, seatEntrance, seats, type Seat } from './layout';
import { frame, group, white, type Kit } from './model';

// This barrier belongs to the opening, not the desk's local coordinate system.
// Keep it out of the desk batches so a later arrival can use the shared entry.
export function createPetGate(kit: Kit, seat: Seat) {
    const { x, start, end, wrapRack } = seatEntrance(seat);
    const center = (start + end) / 2;
    const half = (end - start) / 2;
    const neighbor = seats.find(
        (other) =>
            other.id !== seat.id && other.desk[0] === seat.desk[0] && other.opening === seat.opening
    );
    const root = new Group();
    root.position.set(x, 0, center);
    const { box, bake } = kit;

    function panel(parent: Group, a: number, b: number) {
        const width = b - a;
        for (const y of [0.04, 0.606]) box(parent, white, 0, y, (a + b) / 2, 0.03, 0.044, width);
        const gaps = Math.ceil(width / 0.084);
        for (let i = 1; i < gaps; i++) {
            box(parent, white, 0, 0.323, a + (i / gaps) * width, 0.018, 0.524, 0.02);
        }
        for (const z of [a, b]) box(parent, white, 0, 0.326, z, 0.036, 0.61, 0.033);
    }

    const edge = half - 0.023;
    for (const sign of [-1, 1]) {
        const z = sign * edge;
        box(root, frame, 0, 0.026, z, 0.077, 0.052, 0.045);
        box(root, frame, 0, 0.624, z, 0.047, 0.043, 0.045);
    }
    const latch = (parent: Group, z: number) => {
        box(parent, 0x778284, 0, 0.625, z, 0.05, 0.055, 0.103);
        box(parent, 0x36999a, 0, 0.657, z, 0.033, 0.012, 0.052);
    };
    if (!neighbor) {
        panel(root, -edge, edge);
        // Seat 01 has a coat stand instead of the glass return at seat 13.
        // Continue around its circular base, all the way to the front wall.
        if (wrapRack) {
            const inset = 0.26;
            panel(group(root, 0, 0, -edge, Math.PI / 2), 0.035, inset - 0.035);
            panel(group(root, inset), -endZ + 0.08 - center, -edge);
        }
        latch(root, edge - 0.095);
        bake(root);
        return { root };
    }

    // Two sliding leaves overlap the fixed side panels when open.
    const travel = 0.53;
    panel(root, -edge, -travel);
    panel(root, travel, edge);
    bake(root);
    const inset = 0.042 * Math.sign(x);
    const left = group(root, inset);
    const right = group(root, inset);
    panel(left, -travel, -0.018);
    panel(right, 0.018, travel);
    latch(left, -0.059);
    bake(left, false);
    bake(right, false);

    function follow(destination?: Seat, walker?: Vector3, reduced = false) {
        let open = 0;
        if (walker && destination?.id === neighbor?.id) {
            const distance = Math.hypot(walker.x - x, walker.z - center);
            const inside = Math.abs(walker.x) > Math.abs(x);
            open = reduced
                ? Number(distance < 0.94)
                : 1 - MathUtils.smoothstep(distance, 0.66, inside ? 1.26 : 1.64);
        }
        left.position.z = -travel * open;
        right.position.z = travel * open;
    }
    return { root, follow };
}
