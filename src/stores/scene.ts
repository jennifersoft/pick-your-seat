import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { Card, MemberName } from '@/components/types';
import { EVENT_CARD, MemberStep, SceneStep } from '@/components/types';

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

    const reset = () => {
        sceneStep.value = SceneStep.Intro;
        playYear.value = null;
        playerStep.value = MemberStep.Ready;
        goingSeatIndex.value = -1;
        currentPlayerNameOrNull.value = null;
        cardOrNull.value = null;
        celebrationStart.value = null;
        seats.value.fill(null);
    };

    const closeCardLayer = () => {
        if (cardOrNull.value === null) return;
        cardOrNull.value = null;
        celebrationStart.value = performance.now();
    };
    const startGame = () => {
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
    };

    const confirmAndNext = () => {
        if (playerStep.value !== MemberStep.Found || cardOrNull.value !== null) return;
        celebrationStart.value = null;
        playerStep.value = MemberStep.Ready;
        currentPlayerNameOrNull.value = null;
        goingSeatIndex.value = -1;
    };

    const seatsFull = computed(() => !seats.value.includes(null));

    return {
        sceneStep,
        playYear,
        startGame,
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
