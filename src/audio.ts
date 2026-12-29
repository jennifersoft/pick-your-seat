import { readonly, ref } from 'vue';

const preference = 'pick-your-seat.muted';
const muted = ref(false);
export const isMuted = readonly(muted);
const playing = new Set<HTMLAudioElement>();

try {
    muted.value = localStorage.getItem(preference) === 'true';
} catch {
    // Storage may be blocked by the browser.
}

export function toggleMute() {
    muted.value = !muted.value;
    for (const sound of playing) sound.muted = muted.value;
    try {
        localStorage.setItem(preference, String(muted.value));
    } catch {
        // The selection still works for the current visit.
    }
}

function release(this: HTMLAudioElement) {
    // A queued pause event can arrive after the next walk has already started.
    if (this.paused || this.ended || this.error) playing.delete(this);
}

export async function playSound(sound: HTMLAudioElement) {
    // Keep playback in sync with the animation even when the user unmutes mid-walk.
    sound.muted = muted.value;
    playing.add(sound);
    sound.addEventListener('pause', release);
    sound.addEventListener('ended', release);
    sound.addEventListener('error', release);
    try {
        await sound.play();
    } catch (error) {
        release.call(sound);
        // A scene change can interrupt a pending play request.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.warn('오디오를 재생할 수 없습니다.', sound.src, error);
    }
}
