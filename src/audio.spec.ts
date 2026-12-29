import { afterEach, expect, it, vi } from 'vitest';

function audio() {
    return Object.assign(new EventTarget(), {
        muted: false,
        paused: false,
        play: vi.fn().mockResolvedValue(undefined)
    }) as unknown as HTMLAudioElement;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

it('재생 중인 배경음과 새 효과음에 음소거를 적용하고 다음 방문에도 유지한다', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => storage.get(key),
        setItem: (key: string, value: string) => storage.set(key, value)
    });
    const { playSound, toggleMute } = await import('./audio');
    const music = audio();
    const effect = audio();
    await playSound(music);
    expect(music.muted).toBe(false);
    toggleMute();
    expect(music.muted).toBe(true);
    await playSound(effect);
    expect(effect.muted).toBe(true);
    vi.resetModules();
    expect((await import('./audio')).isMuted.value).toBe(true);
    toggleMute();
    expect(music.muted).toBe(false);
    expect(effect.muted).toBe(false);
    expect(music.play).toHaveBeenCalledTimes(1);
});

it('저장소 사용이 차단되어도 음소거가 동작하며 종료한 효과음은 추적하지 않는다', async () => {
    vi.stubGlobal('localStorage', undefined);
    const { playSound, toggleMute } = await import('./audio');
    const effect = audio();
    await playSound(effect);
    Object.assign(effect, { ended: true });
    effect.dispatchEvent(new Event('ended'));
    toggleMute();
    expect(effect.muted).toBe(false);
    const music = audio();
    await playSound(music);
    expect(music.muted).toBe(true);
    music.dispatchEvent(new Event('pause'));
    toggleMute();
    expect(music.muted).toBe(false);
});
