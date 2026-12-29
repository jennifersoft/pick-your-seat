<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { playSound } from '@/audio';
import { locale, messages, type Locale } from '@/i18n';
import { chartMessages } from '@/i18n/charts';
import { createSeatChart, type ChartView } from '@/office/seatChart';
import { useSceneStore } from '@/stores/scene';
import ChartPreview from './ChartPreview.vue';

const props = defineProps<{ disabled: boolean; capture: () => HTMLCanvasElement | undefined }>();
const store = useSceneStore();
const copy = computed(() => chartMessages[locale.value]);
const basenames = {
    shared: 'jennifer-rnd-seats',
    entrance: 'jennifer-rnd-seats-entrance'
};
const view = ref<ChartView>('shared');
const language = ref<Locale>(locale.value);
const previewOpen = ref(false);
const charts = ref<Partial<Record<ChartView, string>>>({});
const chart = computed(() => charts.value[view.value]);
const filename = computed(() => {
    const suffix = language.value === locale.value ? '' : `-${language.value}`;
    return `${basenames[view.value]}${suffix}-${store.playYear}.png`;
});
function prepareChart(next: ChartView) {
    view.value = next;
    if (charts.value[next]) return;
    try {
        charts.value[next] = createSeatChart(store.seats, next, language.value);
    } catch (cause) {
        console.error(copy.value.error, cause);
    }
}
// The preview, download and print share the same PNG, including its drawn labels.
function refreshCharts() {
    charts.value = {};
    prepareChart(view.value);
}
watch(language, refreshCharts, { immediate: true });

// A restored result may be drawn before the first frame has loaded the chart font.
onMounted(async () => {
    const font = '700 16px "Seat Sans"';
    if (document.fonts.check(font)) return;
    try {
        await document.fonts.load(font);
    } catch {
        // The initial PNG remains usable with the fallback font when offline.
        return;
    }
    if (store.seatsFull) refreshCharts();
});

function printChart() {
    window.print();
}

const saving = ref(false);
const photoError = ref(false);
async function savePhoto() {
    saving.value = true;
    photoError.value = false;
    const year = store.playYear;
    try {
        const canvas = props.capture();
        if (!canvas) throw new Error('Office unavailable');
        const png = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/png')
        );
        canvas.width = 0;
        if (!png) throw new Error('PNG encoding failed');
        const link = document.createElement('a');
        link.download = `jennifer-rnd-group-${year}.png`;
        link.href = URL.createObjectURL(png);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (cause) {
        photoError.value = true;
        console.warn(copy.value.photoError, cause);
    } finally {
        saving.value = false;
    }
}

function restart() {
    if (window.confirm(copy.value.confirmRestart)) store.reset();
}

const sound = new Audio('./sound/applause-clapping.wav');
onMounted(() => void playSound(sound));
onUnmounted(() => sound.pause());
</script>

<template>
    <section class="finish">
        <h3>{{ copy.heading }}</h3>
        <div class="views" role="group" :aria-label="copy.viewLabel">
            <button
                v-for="(format, key) in copy.formats"
                :key="key"
                :aria-pressed="view === key"
                @click="prepareChart(key)"
            >
                {{ format.label }}
            </button>
        </div>
        <div class="options">
            <label>
                <span>{{ copy.language }}</span>
                <select v-model="language" :aria-label="copy.language">
                    <option v-for="(name, key) in copy.languages" :key="key" :value="key">
                        {{ name }}
                    </option>
                </select>
            </label>
            <button
                v-if="chart"
                class="preview"
                :aria-label="copy.open"
                aria-haspopup="dialog"
                @click="previewOpen = true"
            >
                <img :src="chart" :alt="copy.preview" />
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
                </svg>
                <span>{{ copy.open }}</span>
            </button>
        </div>
        <template v-if="chart">
            <p class="hint" aria-live="polite">{{ copy.formats[view].hint }}</p>
            <div class="actions">
                <a class="primary" :href="chart" :download="filename">{{ copy.download }}</a>
                <button
                    v-if="view === 'entrance'"
                    class="print"
                    :aria-label="copy.print"
                    @click="printChart"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 8V3h12v5M6 18H3V8h18v10h-3M6 14h12v7H6zM17 11h1" />
                    </svg>
                    <span>{{ copy.print }}</span>
                </button>
            </div>
            <Teleport v-if="view === 'entrance'" to="body">
                <img class="entrance-print" :src="chart" alt="" />
            </Teleport>
            <ChartPreview v-if="previewOpen" :src="chart" @close="previewOpen = false" />
        </template>
        <template v-else>
            <p role="alert">{{ copy.error }}</p>
            <button class="primary" @click="prepareChart(view)">{{ messages.retry }}</button>
        </template>
        <div class="extras">
            <button
                class="secondary photo"
                :disabled="disabled || saving"
                :aria-busy="saving"
                @click="savePhoto"
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"
                    />
                    <circle cx="12" cy="13" r="4" />
                </svg>
                {{ copy.photo }}
            </button>
            <button class="secondary" @click="restart">{{ copy.restart }}</button>
        </div>
        <p v-if="photoError" role="alert">{{ copy.photoError }}</p>
    </section>
</template>

<style scoped>
.finish {
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
    min-height: 0;
    overflow: auto;
    align-items: center;
    justify-content: safe center;
    text-align: center;
}
.views {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 100%;
    padding: 4px;
    border-radius: 24px;
    background: #393c36;
}
.views button {
    cursor: pointer;
    color: #e1e2db;
    background: transparent;
    border: 0;
    border-radius: 20px;
    font: inherit;
    font-weight: 700;
    min-height: 36px;
}
.views button[aria-pressed='true'] {
    background: #fffefa;
    color: #242823;
}
.views button[aria-pressed='false']:hover {
    background: #ffffff13;
}
.views button:focus-visible,
.options :focus-visible {
    outline: 2px solid #ffcb6c;
    outline-offset: -2px;
}
.hint {
    color: #c7c8c0;
    font-size: 13px;
    line-height: 1.4;
}
.options {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    width: 100%;
    font-size: 14px;
}
label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    color: #e1e2db;
}
select,
.preview {
    cursor: pointer;
    color: #fffefa;
    font: inherit;
    font-weight: 500;
    border-radius: 20px;
    border: 1px solid #ffffff47;
    background: #232522;
    min-height: 38px;
}
select {
    padding-inline: 12px;
    color-scheme: dark;
}
.preview {
    width: min(100%, 42cqh);
    aspect-ratio: 872 / 672;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    position: relative;
    border: none;
    border-radius: 10px;
    background: #fffefa;
    cursor: zoom-in;
}
.preview img {
    width: 100%;
    border-radius: 10px;
}
.preview span {
    display: none;
}
.preview svg {
    position: absolute;
    right: 4px;
    bottom: 4px;
    background: #232522;
    border-radius: 50%;
    padding: 4px;
    width: 26px;
    height: 26px;
}
.preview:hover svg {
    color: #ffcb6c;
}
.actions {
    width: 100%;
    display: flex;
    gap: 8px;
}
.extras {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    width: 100%;
    gap: 8px;
}
.extras button.secondary {
    font-size: 14px;
    padding-inline: 3px;
}
.photo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
}
.photo:disabled {
    opacity: 0.55;
}
@container (max-width: 300px) {
    .extras button.secondary {
        font-size: 12px;
    }
}
@container (max-width: 245px) {
    .photo svg {
        display: none;
    }
}
.print {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 42px;
    padding: 0 18px;
    font: inherit;
    background: #fffefa;
    color: #242823;
    cursor: pointer;
    border: none;
    border-radius: 24px;
}
.print:hover {
    background: #ffe6b2;
}
.print span {
    font-weight: 700;
}
svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
}
a {
    display: grid;
    place-items: center;
    text-decoration: none;
}
h3 {
    font-size: 21px;
    font-weight: 700;
    word-break: keep-all;
}
p {
    font-size: 14px;
    color: #ffe6be;
}
@container (max-height: 580px) {
    .finish {
        gap: 8px;
    }
    .options {
        gap: 8px;
        flex-direction: row;
    }
    label,
    .preview {
        flex: 1;
    }
    .preview {
        aspect-ratio: auto;
        border-radius: 20px;
        border: 1px solid #ffffff47;
        background: transparent;
    }
    .preview span {
        display: inline;
    }
    .preview svg {
        position: static;
        padding: 0;
        width: 18px;
        height: 18px;
    }
    select {
        width: 100%;
        padding-inline: 8px;
    }
    label span,
    .preview img {
        display: none;
    }
    h3 {
        font-size: 17px;
        margin: 0 0 4px;
    }
}
@container (max-width: 230px) {
    h3 {
        font-size: 15px;
    }
    .actions a.primary {
        font-size: 13px;
        padding-inline: 4px;
    }
    .print {
        padding: 0;
    }
    .print span {
        display: none;
    }
    .views button,
    .options,
    .hint {
        font-size: 12px;
    }
    .options {
        gap: 4px;
    }
    select {
        padding-inline: 4px;
    }
}
@container (max-height: 315px) {
    h3 {
        display: none;
    }
}
@container (max-height: 300px) {
    .views {
        padding: 2px;
    }
    .hint {
        display: none;
    }
    .finish {
        gap: 4px;
    }
}
.entrance-print {
    display: none;
}
@media print {
    @page entrance {
        size: A4 landscape;
        margin: 0;
    }
    :global(body:has(> .entrance-print) #app) {
        display: none;
    }
    .entrance-print {
        display: block;
        page: entrance;
        width: 100%;
        height: 99vh;
        object-fit: contain;
    }
}
</style>
