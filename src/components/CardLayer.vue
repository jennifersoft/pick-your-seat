<script lang="ts" setup>
import type { Card } from '@/components/types';
import { nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import { useSceneStore } from '@/stores/scene';
import { playSound } from '@/audio';

const { closeCardLayer } = useSceneStore();
const sound = new Audio('./sound/card-slide-left.wav');
const props = defineProps<{ card: Card; delay: number }>();
const show = ref(false);
const cardButton = useTemplateRef('cardButton');
let showTimer: number;
onMounted(() => {
    showTimer = window.setTimeout(async () => {
        show.value = true;
        void playSound(sound);
        await nextTick();
        cardButton.value?.focus({ preventScroll: true });
    }, props.delay);
});
onUnmounted(() => {
    window.clearTimeout(showTimer);
    sound.pause();
});
</script>

<template>
    <div
        class="background-glass"
        :class="{ show }"
        role="dialog"
        aria-modal="true"
        aria-label="자리 카드"
    >
        <button
            ref="cardButton"
            aria-label="카드 확인"
            :disabled="!show"
            @click="closeCardLayer"
            @keydown.esc="closeCardLayer"
        >
            <img :src="'./card/' + card + '.svg'" alt="" />
        </button>
    </div>
</template>

<style scoped>
.background-glass {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: #16161055;
    z-index: 10;
    visibility: hidden;
}
.show {
    visibility: visible;
}
button {
    background: none;
    border: 0;
    border-radius: 24px;
    box-shadow: 0 10px 55px #25160533;
    cursor: pointer;
}
button:focus-visible {
    outline: 3px solid #ffc65d;
    outline-offset: 5px;
}
img {
    display: block;
    max-width: 90vw;
    max-height: 90dvh;
}
@media (prefers-reduced-motion: no-preference) {
    .show button {
        animation: slide 0.26s ease-out;
    }
}
@keyframes slide {
    from {
        transform: translateY(55%);
        opacity: 0;
    }
}
</style>
