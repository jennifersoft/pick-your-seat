import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { Card, MemberName } from '@/components/types';
import { EVENT_CARD, MemberStep, NAMES, SceneStep } from '@/components/types';

export const SEATS_CARD = [
    EVENT_CARD.INDEPENDENT,
    EVENT_CARD.SEASON,
    EVENT_CARD.SEASON,
    EVENT_CARD.SEASON,
    EVENT_CARD.SEASON,
    EVENT_CARD.TREE,
    EVENT_CARD.INDEPENDENT,
    EVENT_CARD.WATER,
    EVENT_CARD.SUN,
    EVENT_CARD.SUN,
    EVENT_CARD.SUN,
    EVENT_CARD.INDEPENDENT,
    EVENT_CARD.CENTER
];

const progressKey = 'pick-your-seat.game.v1';
type Progress = {
    year: number;
    seats: (MemberName | null)[];
    step: MemberStep;
    member: MemberName | null;
    index: number;
    cardOpen: boolean;
};

function validProgress(data: unknown): data is Progress {
    if (!data || typeof data !== 'object') return false;
    const { year, seats, step, member, index, cardOpen } = data as Partial<Progress>;
    if (
        typeof year !== 'number' ||
        !Number.isInteger(year) ||
        year < 1000 ||
        year > 9999 ||
        !Array.isArray(seats) ||
        seats.length !== SEATS_CARD.length ||
        typeof index !== 'number' ||
        !Number.isInteger(index) ||
        typeof cardOpen !== 'boolean'
    )
        return false;
    const seated = seats.filter((name) => name !== null);
    if (!seated.every((name) => NAMES.includes(name)) || new Set(seated).size !== seated.length)
        return false;
    if (step === MemberStep.Ready)
        return seated.length > 0 && member === null && index === -1 && !cardOpen;
    if (!member || !NAMES.includes(member) || index < 0 || index >= seats.length) return false;
    if (step === MemberStep.Finding)
        return !cardOpen && seats[index] === null && !seated.includes(member);
    return step === MemberStep.Found && seats[index] === member;
}

function clearProgress() {
    try {
        sessionStorage.removeItem(progressKey);
    } catch {
        // Storage may be disabled. The game can still run entirely in memory.
    }
}

export const useSceneStore = defineStore('scene', () => {
    const sceneStep = ref(SceneStep.Intro);
    const playYear = ref<number | null>(null);
    const playerStep = ref(MemberStep.Ready);
    const goingSeatIndex = ref<number>(-1);
    const cardOrNull = ref<Card | null>(null);
    // The portrait and the seated character share one clock, even after a WebGL retry.
    const celebrationStart = ref<number | null>(null);

    const currentPlayerNameOrNull = ref<MemberName | null>(null);
    const seats = ref<(MemberName | null)[]>(Array(SEATS_CARD.length).fill(null));

    // Save completed state transitions only, starting with the first draw.
    function saveGame() {
        if (playYear.value === null) return;
        const progress: Progress = {
            year: playYear.value,
            seats: seats.value,
            step: playerStep.value,
            member: currentPlayerNameOrNull.value,
            index: goingSeatIndex.value,
            cardOpen: cardOrNull.value !== null
        };
        try {
            sessionStorage.setItem(progressKey, JSON.stringify(progress));
        } catch {
            // A failed write must not leave an earlier draw available for replay.
            clearProgress();
        }
    }

    function restoreGame() {
        let saved: unknown;
        try {
            const raw = sessionStorage.getItem(progressKey);
            if (raw === null) return false;
            saved = JSON.parse(raw);
        } catch {
            clearProgress();
            return false;
        }
        if (!validProgress(saved)) {
            clearProgress();
            return false;
        }
        playYear.value = saved.year;
        seats.value = saved.seats;
        goingSeatIndex.value = saved.index;
        currentPlayerNameOrNull.value = saved.member;
        playerStep.value = saved.step;
        cardOrNull.value = saved.cardOpen ? SEATS_CARD[saved.index]! : null;
        celebrationStart.value = null;
        sceneStep.value = SceneStep.Office;
        return true;
    }

    const reset = () => {
        sceneStep.value = SceneStep.Intro;
        playYear.value = null;
        playerStep.value = MemberStep.Ready;
        goingSeatIndex.value = -1;
        currentPlayerNameOrNull.value = null;
        cardOrNull.value = null;
        celebrationStart.value = null;
        seats.value.fill(null);
        clearProgress();
    };

    const closeCardLayer = () => {
        if (cardOrNull.value === null) return;
        cardOrNull.value = null;
        celebrationStart.value = performance.now();
        saveGame();
    };
    const startGame = () => {
        if (restoreGame()) return;
        playYear.value = new Date().getFullYear();
        sceneStep.value = SceneStep.Office;
    };

    const startFindSeat = (name: MemberName) => {
        if (playerStep.value !== MemberStep.Ready || seats.value.includes(name)) return;
        const emptySeats = seats.value.flatMap((seat, index) => (seat === null ? [index] : []));
        const index = emptySeats[Math.floor(Math.random() * emptySeats.length)];
        if (index === undefined) return;

        goingSeatIndex.value = index;
        currentPlayerNameOrNull.value = name;
        playerStep.value = MemberStep.Finding;
        saveGame();
    };

    const seatDown = () => {
        const id = goingSeatIndex.value;
        if (
            playerStep.value !== MemberStep.Finding ||
            !currentPlayerNameOrNull.value ||
            seats.value[id] !== null
        )
            return;
        seats.value[id] = currentPlayerNameOrNull.value;
        playerStep.value = MemberStep.Found;
        cardOrNull.value = SEATS_CARD[id] ?? null;
        saveGame();
    };

    const confirmAndNext = () => {
        if (playerStep.value !== MemberStep.Found || cardOrNull.value !== null) return;
        celebrationStart.value = null;
        playerStep.value = MemberStep.Ready;
        currentPlayerNameOrNull.value = null;
        goingSeatIndex.value = -1;
        saveGame();
    };

    const seatsFull = computed(() => !seats.value.includes(null));

    return {
        sceneStep,
        playYear,
        startGame,
        restoreGame,
        seats,
        seatsFull,
        goingSeatIndex,
        startFindSeat,
        cardOrNull,
        celebrationStart,
        seatDown,
        playerStep,
        currentPlayerNameOrNull,
        confirmAndNext,
        closeCardLayer,
        reset
    };
});
