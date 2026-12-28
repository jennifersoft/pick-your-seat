<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import { seatNumber } from '@/components/types';
import { locale, messages } from '@/i18n';
import { tourMessages } from '@/i18n/tour';
import { useSceneStore } from '@/stores/scene';
import { seats, type Seat } from '@/office/layout';
import { createViewer, loadOffice, type View } from '@/office/viewer';

const tour = computed(() => tourMessages[locale.value]);
const camera = ref<View>('overview');
const overhead = computed(() => camera.value === 'overview' || camera.value === 'plan');
const numbers = ref(false);
const store = useSceneStore();
function startGame() {
    location.hash = '';
    store.startGame();
}
const walking = ref(false);
const arrived = ref(false);
const error = ref(false);
const ready = ref(false);
const seat = ref<Seat>();
const canvas = useTemplateRef('room');
const pins = useTemplateRef('pins');
let viewer: ReturnType<typeof createViewer> | undefined;
function choose(next?: Seat) {
    seat.value = next;
    walking.value = arrived.value = false;
    viewer?.select(next);
}
async function switchTo(view: View) {
    choose();
    camera.value = view;
    // Let the indoor layout resize before the first render, or the canvas is cleared again.
    await nextTick();
    viewer?.switchView(view);
}
function walk() {
    if (!seat.value || !viewer) return;
    arrived.value = false;
    walking.value = true;
    viewer.walk(seat.value, 'david', () => {
        walking.value = false;
        arrived.value = true;
    });
}
function toggleNumbers() {
    numbers.value = !numbers.value;
    if (!numbers.value) choose();
}
onMounted(async () => {
    try {
        const office = await loadOffice();
        if (!canvas.value) return;
        viewer = createViewer(
            canvas.value,
            Array.from(pins.value!.querySelectorAll('button')),
            office
        );
        ready.value = true;
    } catch (cause) {
        error.value = true;
        console.error('Could not load 3D office', cause);
    }
});
onUnmounted(() => viewer?.dispose());
</script>

<template>
    <main class="tour" :class="{ inside: !overhead }">
        <section class="stage">
            <canvas ref="room" :aria-label="tour.office" @webglcontextlost="error = true" />
            <div class="pins" ref="pins" v-show="overhead && numbers && !error">
                <button
                    v-for="place in seats"
                    :key="place.id"
                    :aria-label="messages.seatLabel(seatNumber(place.id))"
                    :aria-pressed="seat?.id === place.id"
                    @click="choose(place)"
                >
                    {{ arrived && seat?.id === place.id ? 'David' : seatNumber(place.id) }}
                </button>
            </div>
        </section>

        <header>
            <a class="control" href="#" :aria-label="messages.home">
                <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
            </a>
            <h1>R&amp;D CENTER <small>3F</small></h1>
            <button
                class="control numbers"
                v-if="overhead && ready && !error"
                :aria-pressed="numbers"
                @click="toggleNumbers"
            >
                <svg viewBox="0 0 24 24"><path d="M10 4 7 20m10-16-3 16M4 9h16M3 15h16" /></svg>
                {{ tour.seats }}
            </button>
            <button class="control start" v-if="!error" @click="startGame">{{ tour.start }}</button>
        </header>

        <div v-if="error" class="warning" role="alert">
            <strong>{{ tour.error }}</strong>
            <p>{{ messages.officeHelp }}</p>
            <a href="#">{{ tour.returnHome }}</a>
        </div>
        <div v-else-if="!ready" class="warning" role="status">{{ messages.officeLoading }}</div>
        <template v-else>
            <div class="tools control">
                <button
                    :aria-label="messages.resetView"
                    :title="messages.resetView"
                    @click="switchTo(camera)"
                >
                    <svg viewBox="0 0 24 24"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" /></svg>
                </button>
                <button :aria-label="messages.zoomIn" @click="viewer?.zoom(1.2)">
                    <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
                </button>
                <button :aria-label="messages.zoomOut" @click="viewer?.zoom(1 / 1.2)">
                    <svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
                </button>
            </div>
            <div class="destination control" v-if="seat" aria-live="polite">
                <strong>{{ tour.destination(seatNumber(seat.id)) }}</strong>
                <span v-if="arrived">{{ tour.arrived }}</span>
                <button @click="walk" :disabled="walking">
                    {{ walking ? tour.walking : arrived ? tour.walkAgain : tour.walk }}
                </button>
                <button :aria-label="tour.clear" @click="choose()">
                    <svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6" /></svg>
                </button>
            </div>
            <footer>
                <nav class="control" :aria-label="messages.officeViews">
                    <button
                        v-for="(name, key) in tour.views"
                        :key="key"
                        :aria-pressed="camera === key"
                        @click="switchTo(key)"
                    >
                        {{ name }}
                    </button>
                </nav>
                <p>
                    {{
                        camera === 'plan'
                            ? tour.pan
                            : overhead && numbers
                              ? tour.preview
                              : tour.drag
                    }}
                    · <span class="wheel">{{ tour.wheel }}</span><span class="touch">{{
                        tour.touch
                    }}</span>
                </p>
            </footer>
        </template>
    </main>
</template>

<style scoped>
.tour {
    --gutter: clamp(14px, 2.35vw, 36px);
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: radial-gradient(ellipse at 48% 38%, #fffcf6 0%, #f2f0e9 68%, #e8e6de);
    color: #272923;
    font-size: 15px;
    isolation: isolate;
}
.stage {
    position: absolute;
    inset: 45px 0 88px;
    overflow: hidden;
}
.inside .stage {
    inset: 0;
}
canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
    touch-action: none;
}
canvas:active {
    cursor: grabbing;
}
.tour:not(.inside) canvas {
    filter: drop-shadow(0 16px 14px #66472529);
}
header,
footer,
.control {
    display: flex;
    align-items: center;
}
header {
    position: absolute;
    top: var(--gutter);
    left: var(--gutter);
    right: var(--gutter);
    gap: 14px;
    pointer-events: none;
}
h1 {
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.03em;
    line-height: 1.1;
}
small {
    font-size: 14px;
    color: #89877d;
    font-weight: 500;
    margin-left: 4px;
}
button,
a {
    background: none;
    color: inherit;
    border: none;
    cursor: pointer;
    font: inherit;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
    gap: 6px;
}
button:disabled {
    cursor: default;
}
svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.control,
.pins button,
.warning {
    border: 1px solid #28281613;
    background: #fffefaf5;
    box-shadow:
        0 2px 5px #372d1910,
        0 6px 20px #372d190a;
    border-radius: 26px;
    pointer-events: auto;
}
header .control {
    height: 44px;
    min-width: 44px;
}
.numbers {
    margin-left: auto;
    padding: 0 16px;
}
.start {
    margin-left: auto;
    padding: 0 16px;
    background: #ffc66c;
}
.numbers + .start {
    margin-left: 0;
}
.numbers svg {
    width: 17px;
}
.tools {
    position: absolute;
    right: var(--gutter);
    top: 50%;
    transform: translateY(-50%);
    flex-direction: column;
    padding: 4px;
}
.tools button {
    width: 38px;
    height: 41px;
    border-radius: 26px;
}
footer {
    position: absolute;
    bottom: 19px;
    width: 100%;
    flex-direction: column;
    gap: 10px;
    pointer-events: none;
}
nav {
    padding: 5px;
    gap: 2px;
}
nav button {
    padding: 0 18px;
    height: 39px;
    border-radius: 22px;
}
.control:is(a, button):not([aria-pressed='true']):hover,
.control button:enabled:not([aria-pressed='true']):hover,
.pins button:hover {
    background: #eae8de;
}
.control button[aria-pressed='true'],
.numbers[aria-pressed='true'] {
    background: #282b26;
    color: white;
}
footer p {
    font-size: 13px;
    color: #716e62;
}
.inside footer p,
.inside h1,
.inside small {
    color: white;
    text-shadow: 0 1px 5px #151107ab;
}
.inside::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(#1c170f55, transparent 17%, transparent 80%, #211c1660);
    z-index: 0;
}
.inside :is(header, footer, .tools) {
    z-index: 1;
}
.pins button {
    position: absolute;
    transform: translate(-50%, -100%);
    font-size: 12px;
    font-weight: 700;
    min-width: 31px;
    height: 28px;
    padding: 0 7px;
    box-shadow: 0 2px 8px #24211a36;
}
.pins button[aria-pressed='true'] {
    background: #ffbe59;
    color: #18150c;
    z-index: 1;
}
.destination {
    width: max-content;
    white-space: nowrap;
    position: absolute;
    top: var(--gutter);
    left: 50%;
    transform: translateX(-50%);
    height: 46px;
    padding: 4px 12px 4px 18px;
    gap: 12px;
}
.destination strong,
.warning strong {
    font-weight: 700;
}
.destination button:first-of-type {
    background: #ffc66c;
    color: #2a2316;
    border-radius: 24px;
    padding: 6px 15px;
    font-size: 14px;
}
canvas[data-walker] + .pins {
    opacity: 0.25;
}
.warning {
    position: absolute;
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
    padding: 28px;
    text-align: center;
    width: min(400px, 90vw);
}
.warning a {
    margin-top: 12px;
    text-decoration: underline;
}
.touch {
    display: none;
}
@media (pointer: coarse) {
    .wheel {
        display: none;
    }
    .touch {
        display: inline;
    }
}
@media (min-width: 761px) and (max-width: 940px) {
    .tour:has(.destination) h1 {
        display: none;
    }
    .destination {
        left: 44%;
    }
}
@media (max-width: 760px) {
    h1 {
        font-size: 15px;
    }
    small {
        display: none;
    }
    header {
        gap: 9px;
    }
    header .control {
        min-width: 39px;
        height: 39px;
    }
    .numbers,
    .start {
        padding: 0 10px;
        font-size: 13px;
    }
    nav {
        width: min(97vw, 530px);
    }
    nav button {
        flex: 1 1 auto;
        padding: 0 2px;
        font-size: clamp(11px, 3.45vw, 14px);
    }
    .tools {
        top: auto;
        bottom: 116px;
        transform: none;
        flex-direction: row;
    }
    .tools button {
        height: 33px;
        width: 36px;
    }
    .destination {
        top: 72px;
        font-size: 13px;
    }
    .stage {
        inset: 87px 0 136px;
    }
    .pins button {
        min-width: 26px;
        height: 24px;
        padding: 0 4px;
    }
    footer {
        bottom: max(12px, env(safe-area-inset-bottom));
    }
}
@media (max-width: 370px) {
    h1 {
        display: none;
    }
    .tour:lang(en) .destination {
        gap: 6px;
        padding: 4px 10px;
    }
}
@media (max-width: 540px) {
    .tour:lang(en) nav {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        width: calc(100% - 24px);
        padding: 6px;
    }
    .tour:lang(en) nav button {
        font-size: 13px;
        height: 37px;
    }
    .tour:lang(en) footer p {
        font-size: 12px;
    }
    .tour:lang(en) h1 {
        font-size: 13px;
    }
    @media (min-height: 541px) {
        .tour:lang(en) .tools {
            bottom: calc(148px + max(12px, env(safe-area-inset-bottom)));
        }
        .tour:lang(en):not(.inside) .stage {
            bottom: 177px;
        }
    }
}
@media (max-height: 540px) {
    .stage {
        inset: 0 0 48px;
    }
    footer {
        bottom: 6px;
    }
    footer p {
        display: none;
    }
    .tools {
        top: 50%;
        bottom: auto;
        transform: translateY(-50%);
        flex-direction: column;
    }
    .destination {
        top: 10px;
    }
    @media (max-width: 760px) {
        .destination {
            top: 60px;
        }
    }
    @media (max-width: 540px) {
        .tour:lang(en):not(.inside) .stage {
            bottom: 94px;
        }
    }
    @media (min-width: 541px) and (max-width: 760px) {
        .tour:lang(en):has(.destination) h1 {
            display: none;
        }
        .tour:lang(en) .destination {
            top: calc(var(--gutter) - 4px);
            left: 41%;
        }
    }
}
</style>
