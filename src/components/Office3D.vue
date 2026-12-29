<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useSceneStore } from '@/stores/scene';
import { messages } from '@/i18n';
import { seats as locations } from '@/office/layout';
import type { createViewer } from '@/office/viewer';
import { MemberStep, memberLabel, seatNumber, type Card } from './types';

const props = defineProps<{ intro: boolean }>();
const emit = defineEmits<{
    painted: [];
    ready: [];
    unavailable: [reload?: boolean];
    effect: [card: Card | null];
}>();
const store = useSceneStore();
const {
    currentPlayerNameOrNull: player,
    goingSeatIndex,
    seats,
    playerStep,
    celebrationStart
} = storeToRefs(store);
const walking = computed(() => playerStep.value === MemberStep.Finding);
const finished = computed(() => store.seatsFull && playerStep.value === MemberStep.Ready);
const places = computed(() => locations.map(({ id }) => ({ id, name: seats.value[id] })));
const canvas = useTemplateRef('room');
const pins = useTemplateRef('pins');
const view = ref<'overview' | 'plan'>('overview');
let viewer: ReturnType<typeof createViewer> | undefined;

onMounted(async () => {
    let loaded = false;
    try {
        const { createViewer, loadOffice } = await import('@/office/viewer');
        loaded = true;
        if (!canvas.value) return;
        const preview = props.intro;
        const office = await loadOffice(preview);
        if (!canvas.value) {
            office.lighting?.dispose();
            return;
        }
        viewer = createViewer(
            canvas.value,
            Array.from(pins.value!.querySelectorAll('[data-seat]')),
            office,
            {
                seats: seats.value,
                intro: preview,
                onFirstFrame: () => emit('painted'),
                onEffect: (card) => emit('effect', card),
                onFinale: () => (view.value = 'overview'),
                pendingSeat: store.cardOrNull ? goingSeatIndex.value : undefined
            }
        );
        if (preview) {
            await office.prepareCharacters();
            if (!canvas.value) return;
        }
        if (finished.value) viewer.finishGame();
        if (walking.value) startWalk(true);
        else if (view.value !== 'overview') viewer.switchView(view.value);
        playCelebration(celebrationStart.value);
        emit('ready');
    } catch (cause) {
        if (!canvas.value) return;
        console.warn('3D 사무실을 불러오지 못했습니다.', cause);
        // Unlike model requests, failed module imports may be cached for this document.
        emit('unavailable', !loaded);
    }
});
onUnmounted(() => viewer?.dispose());

function switchTo(next: 'overview' | 'plan') {
    if (walking.value) return;
    view.value = next;
    viewer?.switchView(next);
}

function startWalk(resuming = false) {
    const seat = locations[goingSeatIndex.value];
    if (seat && player.value) viewer?.walk(seat, player.value, store.seatDown, resuming);
}

function playCelebration(start: number | null) {
    if (start !== null) viewer?.celebrate(goingSeatIndex.value, start);
}

watch(celebrationStart, playCelebration);
watch(playerStep, (step) => {
    if (step === MemberStep.Ready) {
        if (finished.value) viewer?.finishGame(true);
        else {
            viewer?.endCelebration();
            switchTo(view.value);
        }
    } else if (step === MemberStep.Finding) startWalk();
});
// A skip commits the seat synchronously. Start its close-up before Vue mounts the card.
watch(
    playerStep,
    (step) => {
        if (step === MemberStep.Found) viewer?.finishWalk();
    },
    { flush: 'sync' }
);
defineExpose({
    pointIntro: (x: number, y: number) => viewer?.pointIntro(x, y),
    setIntroProgress: (progress: number) => viewer?.setIntroProgress(progress),
    skipEffect: () => viewer?.skipEffect(),
    groupPhoto: () => (store.playYear === null ? undefined : viewer?.groupPhoto(store.playYear))
});
</script>

<template>
    <section class="game-board" :aria-label="messages.office">
        <canvas ref="room" :aria-label="messages.map" @webglcontextlost="emit('unavailable')" />
        <div ref="pins" :class="{ hidden: intro }">
            <div
                v-for="{ id, name } in places"
                :key="id"
                :data-seat="id"
                :data-member="name"
                class="pin"
                :class="{ arrived: name && name === player }"
            >
                <template v-if="name">
                    <img :src="'./profile/' + name + '.svg'" alt="" />
                    {{ memberLabel(name) }}
                </template>
                <template v-else>{{ seatNumber(id) }}</template>
            </div>
        </div>
    </section>
    <nav v-if="!intro" v-show="!store.cardOrNull" :aria-label="messages.officeViews">
        <button
            :disabled="walking"
            :aria-pressed="view === 'overview'"
            @click="switchTo('overview')"
        >
            <svg viewBox="0 0 24 24">
                <path d="M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10" />
            </svg>
            {{ messages.overview }}
        </button>
        <button :disabled="walking" :aria-pressed="view === 'plan'" @click="switchTo('plan')">
            <svg viewBox="0 0 24 24"><path d="M3 3h18v18H3zM11 3v18m0-11h10" /></svg>
            {{ messages.plan }}
        </button>
        <button
            :disabled="walking"
            :aria-label="messages.resetView"
            :title="messages.resetView"
            @click="switchTo(view)"
        >
            <svg viewBox="0 0 24 24"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" /></svg>
        </button>
        <button :disabled="walking" :aria-label="messages.zoomOut" @click="viewer?.zoom(1 / 1.2)">
            <svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
        </button>
        <button :disabled="walking" :aria-label="messages.zoomIn" @click="viewer?.zoom(1.2)">
            <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
        </button>
    </nav>
</template>

<style scoped>
.game-board {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
}
canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 15px 14px #66472529);
    cursor: grab;
    touch-action: none;
}
canvas:active {
    cursor: grabbing;
}
canvas[data-finale] + div {
    opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
    canvas + div {
        transition: opacity 180ms;
    }
}
.pin {
    position: absolute;
    transform: translate(-50%, -100%);
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #343732;
    border-radius: 30px;
    font-size: clamp(10px, min(1.4cqw, 1.6cqh), 15px);
    height: 2em;
    min-width: 2em;
    background: #fffef9f2;
    box-shadow: 0 2px 7px #30251245;
    font-weight: 700;
    line-height: 1;
}
.pin[data-member] {
    padding: 0 0.66em 0 0.2em;
    gap: 0.38em;
    background: #262826;
    color: white;
}
.pin img {
    width: 1.6em;
    border-radius: 50%;
}
.pin.arrived {
    z-index: 1;
    color: #271d0b;
    background: #ffc45c;
    box-shadow:
        0 0 0 3px #fff,
        0 3px 10px #21190048;
}
/* Keep labels clear of the character and the desk as it appears. */
.hidden,
.pin:not([style]),
canvas[data-effect] + div .pin,
canvas[data-walker] + div .pin {
    visibility: hidden;
}
nav {
    display: flex;
    position: absolute;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    gap: 2px;
    padding: 5px;
    background: #fffefa;
    box-shadow:
        0 2px 5px #372d1910,
        0 6px 20px #372d190a;
    border-radius: 30px;
    border: 1px solid #28281613;
}
button {
    white-space: nowrap;
    cursor: pointer;
    border: 0;
    font: inherit;
    font-weight: 500;
    color: #262824;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
    border-radius: 24px;
    background: transparent;
    width: 38px;
    height: 38px;
}
button[aria-pressed] {
    width: 82px;
}
button[aria-pressed]:lang(en) {
    width: auto;
    padding: 0 14px;
}
button:enabled:hover {
    background: #f1efe9;
}
button[aria-pressed='true'],
button[aria-pressed='true']:hover {
    background: #292b26;
    color: white;
}
button:disabled {
    cursor: default;
    opacity: 0.55;
}
svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.85;
    stroke-linecap: round;
    stroke-linejoin: round;
}
@container (max-width: 560px) or (max-height: 485px) {
    .pin {
        height: 1.75em;
        min-width: 1.75em;
    }
    .pin[data-member] {
        padding: 0 0.45em;
    }
    .pin img {
        display: none;
    }
}
@container (max-height: 350px) {
    .pin {
        height: 1.4em;
    }
}
@media (max-width: 760px), (max-height: 575px) {
    nav {
        bottom: 6px;
        padding: 3px;
    }
    button {
        width: 34px;
        height: 34px;
        font-size: 13px;
    }
    button[aria-pressed] {
        width: 68px;
    }
    button[aria-pressed]:lang(en) {
        padding: 0 8px;
    }
}
</style>
