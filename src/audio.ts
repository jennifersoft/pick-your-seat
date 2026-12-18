// Changing scenes can stop a sound before the browser has finished starting it.
export async function playSound(sound: HTMLAudioElement) {
    try {
        await sound.play();
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.warn('오디오를 재생할 수 없습니다.', sound.src, error);
    }
}
