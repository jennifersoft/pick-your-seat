import {
    BufferGeometry,
    Color,
    DoubleSide,
    Float32BufferAttribute,
    MathUtils,
    MeshBasicMaterial,
    OrthographicCamera,
    type DirectionalLight,
    type Group,
    type Scene
} from 'three';
import { EVENT_CARD, type Card } from '@/components/types';
import { type Seat, sideX, room } from './layout';
import { group, type Kit } from './model';
import type { createRoom } from './room';
import { deskPlacement } from './furniture';
import { deskLift } from './seatTiming';
import { painted } from './surfaces';

const { smoothstep, lerp } = MathUtils;

// Look across the aisle at the window. Keep the close-up independent of the
// overhead camera so a floor-plan draw returns to exactly the same projection.
export function frameSeat(
    camera: OrthographicCamera,
    seat: Seat,
    card: Card,
    aspect: number,
    t: number
) {
    const {
        chair: [x, z],
        facing
    } = seat;
    const aisle = x < 0 ? 1 : -1;
    let height = 2.1;
    let width = 2.05;
    if (card === EVENT_CARD.SUN) {
        camera.position.set(x - 0.82, 1.96, z + facing * 1.24);
        camera.lookAt(x, 1.33, z + facing * 0.1);
        height = 1.82;
    } else if (card === EVENT_CARD.TREE) {
        // Include both the rear palm and its new caretaker, behind the copier.
        camera.position.set(-2.72, 2.04, 4.33);
        camera.lookAt(-2.64, 1.16, 5.76);
        width = 4.28;
        height = 3.12;
    } else if (card === EVENT_CARD.WATER) {
        camera.position.set(x - 1.33, 1.08, z + 0.42);
        camera.lookAt(x - 0.1, 0.68, z - 0.12);
        height = 2.37;
        width = 1.9;
    } else if (card === EVENT_CARD.CENTER) {
        camera.position.set(x - 0.91, 1.23, z - 0.19);
        camera.lookAt(x, 0.89, z - 0.38);
        height = 2.32;
    } else {
        const seasons = card === EVENT_CARD.SEASON;
        const level = seasons ? 1.32 : 1.16;
        camera.position.set(x + aisle * 1.05, seasons ? 1.56 : 1.78, z + facing * 0.66);
        camera.lookAt(x, level, z + facing * 0.03);
        if (seasons) height = 1.72;
    }
    // Leave space for the compact header and controls even in portrait.
    const half = Math.max(height, width / aspect) * (0.56 - 0.06 * smoothstep(t, 0, 0.68));
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
}

function sunlight(scene: Scene, kit: Kit, fill: DirectionalLight) {
    const beams = group(scene);
    beams.visible = false;
    // Thin ribbons of light leave the gaps between the slats. Their common
    // slope puts the middle band at eye level one metre in from the window.
    const vertices: number[] = [];
    const uv: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < 7; i++) {
        const y = 1.77 + i * 0.059;
        const spread = 0.11 + 0.035 * Math.cos(4 * i);
        const j = i * 4;
        vertices.push(0, y, 0, 0, y + 0.046, 0, -2.55, y - 1.7, 0, -2.55, y - 1.7 + spread, 0);
        uv.push(0, 0, 0, 1, 1, 0, 1, 1);
        indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const light = new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        map: painted(256, 128, (ctx) => {
            const shaft = ctx.createLinearGradient(0, 0, 256, 0);
            shaft.addColorStop(0, '#fffed6');
            shaft.addColorStop(0.42, '#ffef9e9a');
            shaft.addColorStop(0.57, '#ffdc6d34');
            shaft.addColorStop(1, '#ffc14a00');
            ctx.fillStyle = shaft;
            ctx.fillRect(0, 0, 256, 128);
            ctx.globalCompositeOperation = 'destination-in';
            const edge = ctx.createLinearGradient(0, 0, 0, 128);
            edge.addColorStop(0, 'transparent');
            edge.addColorStop(0.46, 'white');
            edge.addColorStop(0.54, 'white');
            edge.addColorStop(1, 'transparent');
            ctx.fillStyle = edge;
            ctx.fillRect(0, 0, 256, 128);
        })
    });
    kit.add(beams, geometry, light, 0, 0, 0);
    const glow = new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        map: painted(128, 128, (ctx) => {
            const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
            halo.addColorStop(0, '#ffffed');
            halo.addColorStop(0.36, '#ffee9ed6');
            halo.addColorStop(1, '#ffd26800');
            ctx.fillStyle = halo;
            ctx.fillRect(0, 0, 128, 128);
        })
    });
    const halo = kit.panel(beams, glow, -0.01, 1.93, 0, 2.6, 2.6);
    halo.rotation.y = -Math.PI / 2;
    const color = fill.color.clone();
    const warm = new Color(0xffc65b);
    const intensity = fill.intensity;
    return (seat: Seat, t: number) => {
        const amount = smoothstep(t, 0.04, 0.32) * (1 - smoothstep(t, 0.7, 0.98));
        const z = seat.chair[1];
        const bay = (Math.sign(z) * room.depth) / 8;
        const startZ = bay + MathUtils.clamp(z - bay, -0.86, 0.86);
        beams.visible = amount > 0;
        beams.position.set(sideX - 0.18, 0, startZ);
        // Angle rays from the nearest window to the chair, even beside a mullion.
        beams.matrixAutoUpdate = false;
        beams.matrix
            .makeShear(0, startZ - z - seat.facing * (0.17 + 0.08 * t), 0, 0, 0, 0)
            .setPosition(beams.position);
        beams.matrixWorldNeedsUpdate = true;
        light.opacity = 0.95 * amount;
        glow.opacity = 0.98 * amount;
        fill.color.copy(color).lerp(warm, amount);
        fill.intensity = intensity + 2.8 * amount;
    };
}

function leak(scene: Scene, kit: Kit) {
    const water = group(scene);
    water.visible = false;
    const blue = new MeshBasicMaterial({ color: 0x46bdf3, transparent: true, depthWrite: false });
    const glint = new MeshBasicMaterial({ color: 0xe6fcff, transparent: true, depthWrite: false });
    const pool = kit.oval(water, blue, 0, 0.015, 0, 1, 1, 1);
    const drops = [0.27, 0.475, 0.68].map((hit, i) => {
        const drop = group(water, (i - 1) * 0.082, 0, Math.sin(i * 4) * 0.082);
        const bead = group(drop);
        kit.oval(bead, blue, 0, 0, 0, 0.056, 0.08, 0.056);
        kit.oval(bead, glint, -0.051, 0.014, 0, 0.012, 0.027, 0.015);
        const ripple = kit.ring(drop, glint, 0, 0.031, 0, 1);
        ripple.rotation.x = Math.PI / 2;
        const spray = Array.from({ length: 7 }, (_, k) => {
            const a = 2.4 * k + i;
            return {
                bead: kit.oval(drop, k % 3 ? blue : glint, 0, 0, 0, 1, 1, 1),
                x: 0.26 * Math.cos(a),
                z: 0.26 * Math.sin(a),
                height: 0.09 + (k % 3) * 0.046
            };
        });
        return { hit, bead, ripple, spray };
    });
    return (seat: Seat, t: number) => {
        const fade = 1 - smoothstep(t, 0.8, 0.97);
        water.visible = t > 0 && fade > 0;
        water.position.set(seat.chair[0] - 0.44, 0, seat.chair[1] + 0.05);
        blue.opacity = 0.74 * fade;
        glint.opacity = fade;
        const size = smoothstep(t, 0.24, 0.72);
        pool.scale.set(0.44 * size, 0.012, 0.32 * size);
        for (const { hit, bead, ripple, spray } of drops) {
            const fall = (t - hit + 0.24) / 0.24;
            bead.visible = fall >= 0 && fall < 1;
            bead.position.y = 0.04 + 1.93 * (1 - fall * fall);
            const p = (t - hit) / 0.194;
            ripple.visible = p >= 0 && p < 1;
            if (!ripple.visible) {
                for (const part of spray) part.bead.visible = false;
                continue;
            }
            const r = lerp(0.025, 0.32, Math.sqrt(p));
            ripple.scale.set(r, r, 0.08);
            for (const part of spray) {
                part.bead.visible = true;
                part.bead.position.set(
                    part.x * p,
                    0.025 + 4 * part.height * p * (1 - p),
                    part.z * p
                );
                part.bead.scale.setScalar(0.025 * (1 - p));
            }
        }
    };
}

export function createSeatEffects(
    scene: Scene,
    kit: Kit,
    model: ReturnType<typeof createRoom>,
    fill: DirectionalLight
) {
    let sun: ReturnType<typeof sunlight> | undefined;
    let water: ReturnType<typeof leak> | undefined;
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.02, 24);
    function play(card: Card, seat: Seat, top: Group, t: number) {
        switch (card) {
            case EVENT_CARD.SUN:
                (sun ??= sunlight(scene, kit, fill))(seat, t);
                break;
            case EVENT_CARD.WATER:
                (water ??= leak(scene, kit))(seat, t);
                break;
            case EVENT_CARD.SEASON:
                model.season.value = t === 1 ? -1 : t;
                break;
            case EVENT_CARD.TREE:
                model.grow(t);
                break;
            case EVENT_CARD.CENTER:
                model.lift.position.y = deskLift(t);
                top.position.y = deskPlacement(seat).y + 0.009 + model.lift.position.y;
                break;
        }
    }
    return { camera, play };
}
