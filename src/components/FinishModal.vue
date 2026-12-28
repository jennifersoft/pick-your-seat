<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { playSound } from '@/audio';
import { locale, messages } from '@/i18n';
import { chartMessages } from '@/i18n/charts';
import { createSeatChart, type ChartView } from '@/office/seatChart';
import { useSceneStore } from '@/stores/scene';

const store = useSceneStore();
const copy = computed(() => chartMessages[locale.value]);
const basenames = {
    shared: 'jennifer-rnd-seats',
    entrance: 'jennifer-rnd-seats-entrance'
};
const view = ref<ChartView>('shared');
const charts = ref<Partial<Record<ChartView, string>>>({});
const chart = computed(() => charts.value[view.value]);
function prepareChart(next: ChartView) {
    view.value = next;
    if (charts.value[next]) return;
    try {
        charts.value[next] = createSeatChart(store.seats, next, locale.value);
    } catch (cause) {
        console.error(copy.value.error, cause);
    }
}
// The preview, download and print share the same PNG, including its drawn labels.
watch(
    locale,
    () => {
        charts.value = {};
        prepareChart(view.value);
    },
    { immediate: true }
);

function printChart() {
    window.print();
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
        <template v-if="chart">
            <div class="preview">
                <img :src="chart" :alt="copy.preview" />
            </div>
            <p class="hint" aria-live="polite">{{ copy.formats[view].hint }}</p>
            <div class="actions">
                <a
                    class="primary"
                    :href="chart"
                    :download="`${basenames[view]}-${store.playYear}.png`"
                    >{{ copy.download }}</a
                >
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
        </template>
        <template v-else>
            <p role="alert">{{ copy.error }}</p>
            <button class="primary" @click="prepareChart(view)">{{ messages.retry }}</button>
        </template>
        <button class="secondary" @click="store.reset">{{ copy.restart }}</button>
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
.views button:focus-visible {
    outline: 2px solid #ffcb6c;
    outline-offset: 1px;
}
.hint {
    color: #c7c8c0;
    font-size: 13px;
    line-height: 1.4;
}
.preview {
    width: min(100%, 48cqh);
    aspect-ratio: 872 / 672;
    display: grid;
    align-items: center;
}
.preview img {
    width: 100%;
    border-radius: 10px;
}
.actions {
    width: 100%;
    display: flex;
    gap: 8px;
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
.print svg {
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
    margin-bottom: 10px;
}
p {
    font-size: 14px;
    color: #ffe6be;
}
@container (max-height: 510px) {
    .finish {
        gap: 8px;
    }
    .preview {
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
    .hint {
        font-size: 12px;
    }
}
@container (max-height: 285px) {
    h3 {
        display: none;
    }
}
@container (max-height: 230px) {
    .hint {
        display: none;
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
