import { createPinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EVENT_CARD, MemberStep, NAMES, SceneStep } from '@/components/types';
import { useSceneStore } from '../scene';

beforeEach(() => {
    const entries = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, data: string) => entries.set(key, data),
        removeItem: (key: string) => entries.delete(key)
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

it('첫 추첨부터 저장하고 새해에 둘러보기에서 게임을 시작해도 기존 자리와 이동 목적지를 유지한다', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31) });
    const draw = vi.spyOn(Math, 'random').mockReturnValue(0);
    const scene = useSceneStore(createPinia());
    scene.startGame();
    expect(useSceneStore(createPinia()).restoreGame()).toBe(false);
    scene.startFindSeat('yoha');
    scene.seatDown();
    scene.closeCardLayer();
    scene.confirmAndNext();
    scene.startFindSeat('david');

    vi.setSystemTime(new Date(2027, 0, 1));
    const resumed = useSceneStore(createPinia());
    resumed.startGame();
    expect(resumed.sceneStep).toBe(SceneStep.Office);
    expect(resumed.playYear).toBe(2026);
    expect(resumed.seats[0]).toBe('yoha');
    expect(resumed.playerStep).toBe(MemberStep.Finding);
    expect(resumed.currentPlayerNameOrNull).toBe('david');
    expect(resumed.goingSeatIndex).toBe(1);
    expect(resumed.seats[1]).toBeNull();
    resumed.seatDown();
    expect(resumed.seats[1]).toBe('david');
    expect(draw).toHaveBeenCalledTimes(2);
});

it('확인 전에는 카드를 복원하고 확인 후에는 카드나 당첨 리액션을 다시 보여주지 않는다', () => {
    const scene = useSceneStore(createPinia());
    scene.startGame();
    scene.startFindSeat('potato');
    scene.seatDown();
    const open = useSceneStore(createPinia());
    expect(open.restoreGame()).toBe(true);
    expect(open.playerStep).toBe(MemberStep.Found);
    expect(open.cardOrNull).toBe(scene.cardOrNull);
    open.closeCardLayer();

    const closed = useSceneStore(createPinia());
    expect(closed.restoreGame()).toBe(true);
    expect(closed.playerStep).toBe(MemberStep.Found);
    expect(closed.cardOrNull).toBeNull();
    expect(closed.celebrationStart).toBeNull();
    closed.confirmAndNext();
    const next = useSceneStore(createPinia());
    expect(next.restoreGame()).toBe(true);
    expect(next.playerStep).toBe(MemberStep.Ready);
    expect(next.seats).toEqual(scene.seats);
});

it('완료된 좌석표는 초기화하기 전까지 새로고침해도 유지한다', () => {
    const scene = useSceneStore(createPinia());
    scene.startGame();
    for (const name of NAMES) {
        scene.startFindSeat(name);
        scene.seatDown();
        scene.closeCardLayer();
        scene.confirmAndNext();
    }
    const results = useSceneStore(createPinia());
    expect(results.restoreGame()).toBe(true);
    expect(results.seatsFull).toBe(true);
    expect(results.playerStep).toBe(MemberStep.Ready);
    expect(results.seats).toEqual(scene.seats);
    results.reset();
    expect(useSceneStore(createPinia()).restoreGame()).toBe(false);
});

it('잘못된 저장값은 일부도 반영하지 않고 삭제한다', () => {
    const key = 'pick-your-seat.game.v1';
    const empty = Array(NAMES.length).fill(null);
    const walking = {
        year: 2026,
        seats: empty,
        step: MemberStep.Finding,
        member: 'david',
        index: 0,
        cardOpen: false
    };
    for (const bad of [
        '{',
        { year: 0 },
        { seats: [] },
        { seats: [null, 'yoha', 'yoha', ...empty.slice(3)] },
        { seats: [null, 'unknown', ...empty.slice(2)] },
        { seats: ['yoha', ...empty.slice(1)] },
        { seats: [null, 'david', ...empty.slice(2)] },
        { member: 'unknown' },
        { index: NAMES.length },
        { cardOpen: true },
        { step: MemberStep.Found },
        { step: MemberStep.Ready },
        { step: 99 }
    ]) {
        sessionStorage.setItem(
            key,
            typeof bad === 'string' ? bad : JSON.stringify({ ...walking, ...bad })
        );
        const scene = useSceneStore(createPinia());
        expect(scene.restoreGame()).toBe(false);
        expect(scene.sceneStep).toBe(SceneStep.Intro);
        expect(scene.seats).toEqual(empty);
        expect(sessionStorage.getItem(key)).toBeNull();
    }
});

it('저장소 접근이 차단되어도 추첨과 초기화가 가능하다', () => {
    const blocked = () => {
        throw new Error('Storage unavailable');
    };
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    const scene = useSceneStore(createPinia());
    scene.startGame();
    scene.startFindSeat('alvin');
    scene.seatDown();
    expect(scene.seats).toContain('alvin');
    scene.reset();
    expect(scene.sceneStep).toBe(SceneStep.Intro);
});
