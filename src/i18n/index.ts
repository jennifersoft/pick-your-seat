import { computed, readonly, ref } from 'vue';
import ko from './ko';
import en from './en';

const translations = { ko, en };
export type Locale = keyof typeof translations;
const preference = 'pick-your-seat.language';
const current = ref<Locale>('ko');
export const locale = readonly(current);
export const messages = computed(() => translations[current.value]);

function supported(value: string | null): value is Locale {
    return value !== null && Object.hasOwn(translations, value);
}

// A shared link overrides preferences for this visit without changing the saved language.
export function resolveLocale(
    query: string | null,
    saved: string | null,
    languages: readonly string[]
): Locale {
    if (supported(query)) return query;
    if (supported(saved)) return saved;
    for (const language of languages) {
        const code = language.split('-')[0]!.toLowerCase();
        if (supported(code)) return code;
    }
    return 'en';
}

function applyLocale(next: Locale) {
    current.value = next;
    document.documentElement.lang = next;
}

export function initLocale() {
    let saved = null;
    try {
        saved = localStorage.getItem(preference);
    } catch {
        // Storage may be blocked by browser privacy settings.
    }
    applyLocale(
        resolveLocale(new URLSearchParams(location.search).get('lang'), saved, navigator.languages)
    );
}

export function selectLocale(next: Locale) {
    applyLocale(next);
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    history.replaceState(history.state, '', url);
    try {
        localStorage.setItem(preference, next);
    } catch {
        // The URL still preserves the selection across reloads.
    }
}
