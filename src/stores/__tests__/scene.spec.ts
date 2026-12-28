import { createPinia } from 'pinia';
import { afterEach, expect, it, vi } from 'vitest';
import { EVENT_CARD, MemberStep, NAMES, SceneStep } from '@/components/types';
import { useSceneStore } from '../scene';

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('새해가 되어도 게임을 시작한 연도를 유지하고 새 게임에서만 갱신한다', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 59) });
    const scene = useSceneStore(createPinia());
    scene.startGame();
    vi.advanceTimersByTime(1000);
    expect(scene.playYear).toBe(2026);
    scene.reset();
    scene.startGame();
    expect(scene.playYear).toBe(2027);
});

it('빈자리 중 마지막 자리를 뽑으면 중앙 좌석 카드가 나오고 확인 후 다음 멤버를 받는다', () => {
    const scene = useSceneStore(createPinia());
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    scene.startGame();
    scene.startFindSeat('aiden');
    scene.seatDown();
    expect(scene.seats[12]).toBe('aiden');
    expect(scene.cardOrNull).toBe(EVENT_CARD.CENTER);
    expect(scene.playerStep).toBe(MemberStep.Found);

    scene.closeCardLayer();
    expect(scene.cardOrNull).toBeNull();
    scene.confirmAndNext();
    expect(scene.currentPlayerNameOrNull).toBeNull();
    expect(scene.playerStep).toBe(MemberStep.Ready);
    scene.startFindSeat('david');
    expect(scene.goingSeatIndex).toBe(11);
});

it('카드를 처음 닫은 시각만 공유하고 다음 멤버와 새 게임에 넘기지 않는다', () => {
    const scene = useSceneStore(createPinia());
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    scene.startGame();
    scene.closeCardLayer();
    expect(scene.celebrationStart).toBeNull();
    scene.startFindSeat('david');
    scene.seatDown();
    expect(scene.celebrationStart).toBeNull();
    scene.closeCardLayer();
    clock.mockReturnValue(900);
    scene.closeCardLayer();
    expect(scene.celebrationStart).toBe(0);
    scene.confirmAndNext();
    expect(scene.celebrationStart).toBeNull();
    scene.startFindSeat('potato');
    scene.seatDown();
    scene.closeCardLayer();
    expect(scene.celebrationStart).toBe(900);
    scene.reset();
    expect(scene.celebrationStart).toBeNull();
});

it('13명에게 서로 다른 자리를 배정하고 게임을 다시 시작하면 모든 좌석이 비워진다', () => {
    const scene = useSceneStore(createPinia());
    scene.startGame();
    expect(scene.sceneStep).toBe(SceneStep.Office);
    expect(scene.seats).toHaveLength(13);

    for (const name of NAMES) {
        expect(scene.seatsFull).toBe(false);
        scene.startFindSeat(name);
        expect(scene.seats[scene.goingSeatIndex]).toBeNull();
        scene.seatDown();
        expect(scene.cardOrNull).not.toBeNull();
        scene.closeCardLayer();
        scene.confirmAndNext();
    }

    expect(scene.seatsFull).toBe(true);
    expect([...scene.seats].sort()).toEqual(NAMES);
    scene.reset();
    expect(scene.sceneStep).toBe(SceneStep.Intro);
    expect(scene.goingSeatIndex).toBe(-1);
    expect(scene.currentPlayerNameOrNull).toBeNull();
    expect(scene.seatsFull).toBe(false);
    expect(scene.seats).toEqual(Array(13).fill(null));
});

it('연속 클릭과 뒤늦은 도착으로 다시 추첨하거나 카드를 두 번 열지 않는다', () => {
    const scene = useSceneStore(createPinia());
    const draw = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    scene.startGame();
    scene.startFindSeat('david');
    scene.startFindSeat('kevin');
    const id = scene.goingSeatIndex;
    scene.seatDown();
    scene.confirmAndNext();
    expect(scene.playerStep).toBe(MemberStep.Found);
    scene.closeCardLayer();
    scene.seatDown();
    expect(scene.cardOrNull).toBeNull();
    scene.confirmAndNext();
    scene.startFindSeat('david');
    expect(scene.playerStep).toBe(MemberStep.Ready);
    expect(scene.seats[id]).toBe('david');
    expect(draw).toHaveBeenCalledTimes(1);
    scene.reset();
    scene.seatDown();
    expect(scene.seats.every((seat) => seat === null)).toBe(true);
});
