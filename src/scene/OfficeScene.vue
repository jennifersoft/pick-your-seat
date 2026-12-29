<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { playSound } from '@/audio';
import { messages } from '@/i18n';
import { EVENT_CARD, MemberStep, SceneStep, type Card } from '@/components/types';
import IntroScene from './IntroScene.vue';
import { useSceneStore } from '@/stores/scene';
import MemberWrapper from '@/components/MemberWrapper.vue';
import CardLayer from '@/components/CardLayer.vue';
import Office3D from '@/components/Office3D.vue';
import SoundToggle from '@/components/SoundToggle.vue';

const store = useSceneStore();
const root = useTemplateRef('root');
const office = useTemplateRef('office');
const { cardOrNull, currentPlayerNameOrNull, playerStep } = storeToRefs(store);
const effect = ref<Card | null>(null);
const room = ref<'loading' | 'ready' | 'error' | 'reload'>('loading');
const failed = computed(() => room.value === 'error' || room.value === 'reload');
const intro = computed(() => store.sceneStep === SceneStep.Intro);
const painted = ref(false);
const requested = ref(false);
const entering = ref(false);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let entryFrame = 0;

function point(x: number, y: number) {
    office.value?.pointIntro(x, y);
}

function finishEntry() {
    cancelAnimationFrame(entryFrame);
    office.value?.setIntroProgress(1);
    entering.value = false;
    root.value?.style.removeProperty('--remaining');
}

// The canvas keeps its final pixel dimensions. Move its centre while the
// orthographic camera settles, then allow a member to be chosen.
watch([requested, painted, failed], () => {
    if (!requested.value || !intro.value || (!painted.value && !failed.value)) return;
    store.startGame();
    if (failed.value || reduced.matches) return finishEntry();
    entering.value = true;
    const start = performance.now();
    function step(now: number) {
        const t = Math.max(0, (now - start) / 680);
        if (t >= 1 || reduced.matches) return finishEntry();
        const remaining = (1 - t) ** 3 * (1 + 3 * t);
        root.value?.style.setProperty('--remaining', String(remaining));
        office.value?.setIntroProgress(1 - remaining);
        entryFrame = requestAnimationFrame(step);
    }
    entryFrame = requestAnimationFrame(step);
});

function unavailable(reload?: boolean) {
    if (entering.value) finishEntry();
    painted.value = false;
    effect.value = null;
    room.value = reload ? 'reload' : 'error';
}

function retry() {
    if (room.value === 'reload') window.location.reload();
    else room.value = 'loading';
}

function leave() {
    if (store.seats.some(Boolean) || currentPlayerNameOrNull.value) {
        if (!window.confirm(messages.value.leave)) return;
    }
    store.reset();
}

const music = new Audio('./sound/playing-in-color.mp3');
const pop = new Audio('./sound/desk-pop.wav');
music.preload = pop.preload = 'none';
let fade = 0;
function fadeToQuiet(start: number) {
    const t = Math.min(1, Math.max(0, (performance.now() - start) / 560));
    music.volume = (1 - t) ** 2;
    if (t < 1) fade = requestAnimationFrame(() => fadeToQuiet(start));
    else music.pause();
}
watch(playerStep, (step, previous) => {
    if (previous === MemberStep.Finding && step === MemberStep.Found) {
        if (effect.value === EVENT_CARD.INDEPENDENT) return;
        pop.currentTime = 0;
        void playSound(pop);
    }
});
watch([playerStep, room, effect], ([step, state, card]) => {
    cancelAnimationFrame(fade);
    if (step === MemberStep.Finding && state === 'ready') {
        music.volume = 1;
        music.currentTime = 0;
        void playSound(music);
    } else if (card === EVENT_CARD.INDEPENDENT && !music.paused) {
        fadeToQuiet(performance.now());
    } else {
        music.pause();
    }
});
onUnmounted(() => {
    cancelAnimationFrame(entryFrame);
    cancelAnimationFrame(fade);
    music.pause();
    pop.pause();
});
</script>

<template>
    <main
        ref="root"
        class="office"
        :class="{ intro, entering, ready: painted, fallback: failed }"
        :inert="!!cardOrNull && !effect"
    >
        <div class="stage" :inert="intro || entering">
            <header v-if="!intro">
                <button :aria-label="messages.home" :title="messages.home" @click="leave">
                    <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
                </button>
                <p v-if="painted && room === 'loading'" role="status">
                    {{ messages.officeLoading }}
                </p>
                <h1 v-else v-show="!effect && playerStep !== MemberStep.Finding">
                    R&amp;D CENTER <small>3F</small>
                </h1>
                <SoundToggle class="sound" />
            </header>
            <img
                v-if="intro && !painted"
                class="poster"
                src="@/assets/intro/office.webp"
                fetchpriority="high"
                alt=""
            />
            <div v-if="failed" v-show="!intro" class="message" role="alert">
                <strong>{{ messages.officeError }}</strong>
                <p>{{ messages.officeHelp }}</p>
                <button @click="retry">
                    {{ room === 'reload' ? messages.reload : messages.retry }}
                </button>
            </div>
            <Office3D
                v-else
                ref="office"
                :intro="intro"
                @painted="painted = true"
                @ready="room = 'ready'"
                @unavailable="unavailable"
                @effect="effect = $event"
            />
            <p v-if="!intro && !painted && room === 'loading'" class="message" role="status">
                {{ messages.officeLoading }}
            </p>
        </div>
        <IntroScene
            v-if="intro || entering"
            :inert="entering"
            :starting="requested && intro"
            @start="requested = true"
            @point="point"
        />
        <MemberWrapper
            v-if="!intro"
            :inert="entering"
            :disabled="entering || room !== 'ready'"
            :playing-effect="!!effect"
            :capture="() => office?.groupPhoto()"
            @skip-effect="office?.skipEffect()"
        />
    </main>
    <CardLayer v-if="cardOrNull && !effect" :card="cardOrNull" />
</template>

<style scoped>
.office {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(306px, 26vw, 380px);
    background: radial-gradient(ellipse at 40% 39%, #fffcf6 0%, #f2f0e9 68%, #e8e6de);
    color: #272923;
    padding: 20px 20px 20px 0;
    overflow: hidden;
}
.stage {
    position: relative;
    min-height: 0;
    margin: -20px 0;
    overflow: hidden;
}
.office:is(.intro, .entering) .stage {
    container-type: size;
    transform: translate(
        calc((50vw - 50%) * var(--remaining, 1)),
        calc((47dvh - 50%) * var(--remaining, 1))
    );
}
/* Same 17.9 × 15.4 overview and UI padding as viewer.frameProjection. */
.poster {
    position: absolute;
    width: min(100cqw, (100cqh - min(110px, 18cqh)) * 17.9 / 15.4);
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%) scale(0.78);
    filter: drop-shadow(0 15px 14px #66472529);
}
.entering .invitation {
    animation: leave 150ms ease-out both;
}
.entering .member-wrapper {
    animation: arrive 450ms 190ms cubic-bezier(0.16, 1, 0.3, 1) both;
}
.entering .stage > header,
.entering :deep(.stage nav),
.entering :deep(.game-board canvas + div) {
    animation: leave 160ms 490ms ease-in reverse both;
}
@keyframes leave {
    to {
        opacity: 0;
    }
}
@keyframes arrive {
    from {
        transform: var(--panel-offset, translateX(calc(100% + 40px)));
    }
}
header {
    position: absolute;
    top: 24px;
    left: 28px;
    right: 28px;
    display: flex;
    align-items: center;
    gap: 14px;
    z-index: 2;
    pointer-events: none;
}
h1 {
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.03em;
}
small {
    font-size: 14px;
    color: #79776d;
    font-weight: 500;
    margin-left: 4px;
}
header button {
    width: 42px;
    height: 42px;
    background: #fffefa;
    border: 1px solid #28281613;
    box-shadow:
        0 2px 5px #372d1910,
        0 6px 20px #372d190a;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: inherit;
    cursor: pointer;
    pointer-events: auto;
}
header button:hover {
    background: #fff0cb;
}
.sound {
    margin-left: auto;
}
svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.message {
    position: absolute;
    inset: 56px 20px 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    text-align: center;
    word-break: keep-all;
}
.message strong {
    font-size: 20px;
}
header p {
    font-size: clamp(12px, 3.5vw, 16px);
    font-weight: 500;
    max-width: calc(100vw - 122px);
    line-height: 1.25;
}
.message button {
    background: #292b26;
    color: white;
    border: none;
    border-radius: 24px;
    padding: 12px 28px;
    font: inherit;
    cursor: pointer;
}
.message button:hover {
    background: #454641;
}
@media (max-width: 890px), (max-height: 575px) {
    .office {
        grid-template-columns: minmax(0, 1fr) clamp(185px, 30vw, 270px);
        padding: 10px 10px 10px 0;
    }
    .stage {
        margin: -10px 0;
    }
    header {
        top: 10px;
        left: 12px;
        right: 12px;
        gap: 8px;
    }
    h1 {
        font-size: 15px;
    }
    small {
        font-size: 12px;
    }
    header button {
        width: 34px;
        height: 34px;
    }
}
@media (orientation: portrait) {
    .poster {
        transform: translate(-50%, -50%) scale(0.99);
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .office {
        grid-template-columns: 100%;
        grid-template-rows: minmax(0, 56%) minmax(0, 1fr);
        padding: 0 8px max(8px, env(safe-area-inset-bottom));
    }
    .stage {
        margin: 0 -8px;
    }
    .office:is(.intro, .entering) .stage {
        transform: translateY(calc((51dvh - 50%) * var(--remaining, 1)));
    }
    .entering .member-wrapper {
        --panel-offset: translateY(calc(100% + 40px));
    }
}
@media (max-width: 350px), (max-height: 400px) {
    h1 {
        display: none;
    }
}
</style>
