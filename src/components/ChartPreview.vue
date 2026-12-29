<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue';
import { locale } from '@/i18n';
import { chartMessages } from '@/i18n/charts';
import { useSceneStore } from '@/stores/scene';
import { memberLabel, seatNumber } from './types';

defineProps<{ src: string }>();
defineEmits<{ close: [] }>();

const copy = computed(() => chartMessages[locale.value]);
const dialog = useTemplateRef('dialog');
const zoomed = ref(false);
const seats = useSceneStore()
    .seats.map((name, id) => ({ number: seatNumber(id), name: name && memberLabel(name) }))
    .sort((a, b) => a.number.localeCompare(b.number));

onMounted(() => dialog.value?.showModal());
</script>

<template>
    <dialog ref="dialog" aria-labelledby="preview-title" @close="$emit('close')">
        <header>
            <h3 id="preview-title">{{ copy.preview }}</h3>
            <button
                :aria-label="zoomed ? copy.fit : copy.zoom"
                :title="zoomed ? copy.fit : copy.zoom"
                @click="zoomed = !zoomed"
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="10" cy="10" r="7" />
                    <path d="M15 15l6 6M7 10h6" />
                    <path v-if="!zoomed" d="M10 7v6" />
                </svg>
            </button>
            <button autofocus :aria-label="copy.close" :title="copy.close" @click="dialog?.close()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
            </button>
        </header>
        <div class="sheet" :class="{ zoomed }" :tabindex="zoomed ? 0 : -1">
            <img :src="src" alt="" />
        </div>
        <!-- Readable without zooming on phones, and available to screen readers at any size. -->
        <ul>
            <li v-for="seat in seats" :key="seat.number">
                <strong>{{ seat.number }}</strong> {{ seat.name }}
            </li>
        </ul>
    </dialog>
</template>

<style scoped>
dialog[open] {
    display: flex;
    flex-direction: column;
    gap: 12px;
    border: 0;
    color: #242823;
    background: #f2f0e9;
    width: 100%;
    height: 100dvh;
    max-width: none;
    max-height: none;
    padding: max(8px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))
        max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
}
header {
    display: flex;
    align-items: center;
    gap: 8px;
}
h3 {
    margin-right: auto;
    font-size: clamp(16px, 3vw, 20px);
    font-weight: 700;
}
button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
    color: inherit;
    background: #fffefa;
}
button:hover {
    background: #ffcb6c;
}
svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
}
.sheet {
    flex: 1;
    overflow: auto;
    overscroll-behavior: contain;
}
img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
}
.zoomed img {
    width: 200%;
    height: auto;
}
ul {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
}
@media (max-width: 560px) and (orientation: portrait) {
    .sheet:not(.zoomed) {
        flex: 0 1 auto;
        aspect-ratio: 872 / 672;
        margin-top: auto;
    }
    .sheet:not(.zoomed) + ul {
        position: static;
        width: 100%;
        height: auto;
        clip-path: none;
        display: grid;
        grid-template-rows: repeat(7, auto);
        grid-auto-flow: column;
        gap: clamp(4px, 1.4vh, 14px) 16px;
        list-style: none;
        text-align: left;
        font-size: 16px;
        padding: 0 12px;
        margin-bottom: auto;
    }
    strong {
        display: inline-block;
        width: 34px;
        text-align: center;
        background: #ffcb6c;
        margin-right: 6px;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 700;
    }
}
</style>
