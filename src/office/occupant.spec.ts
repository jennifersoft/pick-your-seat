import { Box3, InstancedMesh, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { NAMES } from '@/components/types';
import { seats } from './layout';
import { createKit } from './model';
import { createOccupant } from './occupant';
import { createWalk } from './walk';

// Exercise the real geometry without needing a browser to paint the room textures.
vi.mock('./surfaces', () => ({
    oak: () => null,
    desktop: () => null,
    beamGrain: () => null,
    plaster: () => null,
    windowView: () => null,
    softShadow: () => null
}));

const kit = createKit();
it.each(NAMES)('%s의 이동을 건너뛰어도 같은 3D 캐릭터와 착석 자세가 남는다', (name) => {
    const seat = seats[NAMES.indexOf(name)]!;
    const { duration, sample } = createWalk(seat);
    const actor = createOccupant(new Scene(), kit, name);
    const skipped = createOccupant(new Scene(), kit, name);

    actor.pose(sample(1300), seat.id);
    const walking = new Box3().setFromObject(actor.root, true);
    expect(walking.min.y).toBeGreaterThanOrEqual(0);
    expect(walking.max.y).toBeGreaterThan(1.7);
    actor.pose(sample(duration - 200), seat.id);

    const finalPose = sample(duration);
    function seatFigure(figure: typeof actor) {
        figure.pose(finalPose, seat.id);
        kit.bake(figure.root);
        return figure.root.children.map((mesh) => {
            if (!(mesh instanceof InstancedMesh)) throw new Error('Expected batched geometry');
            return [mesh.instanceMatrix.array, mesh.instanceColor?.array];
        });
    }
    expect(seatFigure(actor)).toEqual(seatFigure(skipped));
    const seated = new Box3().setFromObject(actor.root);
    expect(seated.max.y).toBeLessThan(walking.max.y - 0.15);
    expect(seated.max.y).toBeGreaterThan(1.4);
    expect(actor.root.position.toArray()).toEqual([seat.chair[0], 0, seat.chair[1]]);
});
