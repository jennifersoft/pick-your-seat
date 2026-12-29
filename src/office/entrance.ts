import { MathUtils, OrthographicCamera, Spherical, Vector3 } from 'three';
import { endZ, room } from './layout';

const { clamp, lerp, smoothstep } = MathUtils;
export const entranceLeadMs = 1700;
export const entranceEndMs = 3000;

const opening = 520;
const fullyOpen = 1120;
const closing = 2200;
const shut = 2740;

function phaseAt(ms: number) {
    if (ms < opening) return 'approach';
    if (ms < fullyOpen) return 'opening';
    if (ms < closing) return 'entering';
    if (ms < shut) return 'closing';
}

export function sampleEntrance(ms: number) {
    return {
        phase: phaseAt(ms),
        open: smoothstep(ms, opening, fullyOpen) * (1 - smoothstep(ms, closing, shut)),
        step: clamp(1 + (ms - entranceLeadMs) / 650, 0, 1)
    };
}

// Capture the player's pan, orbit and zoom before walk() resets the map.
// On the way out, blend into the live tracking camera or plan view instead.
export function createEntranceCamera(map: OrthographicCamera, center: Vector3) {
    const camera = map.clone();
    const from = center.clone();
    const offset = map.position.clone().sub(from);
    const zoom = map.zoom;
    const direction = new Spherical();
    const target = new Vector3();
    function frame(ms: number, walker: Vector3) {
        const approach = smoothstep(ms, 0, 640);
        const back = smoothstep(ms, 1520, entranceEndMs);
        const close = approach * (1 - back);
        const height = map.top - map.bottom;
        const aspect = (map.right - map.left) / height;
        const focusHeight = Math.max(3.24, 2.25 / aspect);
        camera.top = map.top;
        camera.bottom = map.bottom;
        camera.left = map.left;
        camera.right = map.right;
        const baseZoom = approach < 1 ? zoom : map.zoom;
        camera.zoom = baseZoom * (height / (focusHeight * baseZoom)) ** close;
        camera.updateProjectionMatrix();

        const follow = smoothstep(ms, 1550, 2070);
        target.set(
            lerp(room.entranceX, walker.x, follow),
            lerp(1.34, 1.04, follow),
            lerp(-endZ + 0.22, walker.z, follow)
        );
        const pan = smoothstep(ms, 0, 510) * (1 - smoothstep(ms, 2030, entranceEndMs));
        target.lerp(approach < 1 ? from : center, 1 - pan);
        direction.setFromVector3(
            approach < 1 ? offset : camera.position.subVectors(map.position, center)
        );
        // Rise over the presentation screen as the character turns into the aisle.
        const elevation = lerp(0.29, 0.795, smoothstep(ms, 1540, 2230));
        camera.position
            .setFromSphericalCoords(
                direction.radius,
                lerp(direction.phi, Math.PI / 2 - elevation, pan),
                lerp(direction.theta, lerp(0.08, 0.2, smoothstep(ms, 590, 1930)), close)
            )
            .add(target);
        camera.lookAt(target);
        camera.updateMatrixWorld();
    }
    return { camera, frame };
}
