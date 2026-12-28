<script lang="ts" setup>
import type { Card } from '@/components/types';
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import { useSceneStore } from '@/stores/scene';
import { playSound } from '@/audio';
import { locale } from '@/i18n';
import { cardMessages } from '@/i18n/cards';

const { closeCardLayer } = useSceneStore();
const sound = new Audio('./sound/card-slide-left.wav');
const props = defineProps<{ card: Card; delay: number }>();
const copy = computed(() => cardMessages[locale.value]);
const content = computed(() => copy.value.cards[props.card]);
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
        :aria-label="copy.dialog"
        aria-describedby="card-title card-body"
    >
        <div class="card">
            <h2 id="card-title">{{ content.title }}</h2>
            <p id="card-body">{{ content.body }}</p>
            <button
                ref="cardButton"
                :aria-label="copy.confirmLabel"
                :disabled="!show"
                @click="closeCardLayer"
                @keydown.esc="closeCardLayer"
            >
                <!-- Keep old, cached full-card SVGs from appearing inside the illustration. -->
                <img :src="`./card/${card}.svg?art`" alt="" />
                <span>{{ copy.confirm }}</span>
            </button>
        </div>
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
.card {
    container-type: inline-size;
    position: relative;
    width: min(382px, 90vw, 70dvh);
    aspect-ratio: 382 / 488;
    background: white;
    color: black;
    border-radius: 6.28% / 4.92%;
    box-shadow: 0 10px 55px #25160533;
    text-align: center;
}
h2,
p {
    position: absolute;
    width: 84%;
    left: 8%;
    transform: translateY(-50%);
    text-wrap: balance;
    word-break: keep-all;
}
h2 {
    top: 14.3%;
    font-size: 5.8cqw;
    font-weight: 700;
    letter-spacing: -0.03em;
}
p {
    top: 61.5%;
    font-size: 4.45cqw;
    line-height: 1.44;
}
button {
    position: absolute;
    inset: 0;
    background: none;
    border: 0;
    border-radius: inherit;
    font: inherit;
    color: inherit;
    cursor: pointer;
}
button:focus-visible {
    outline: 3px solid #ffc65d;
    outline-offset: 5px;
}
img {
    position: absolute;
    top: 21.3%;
    left: 29%;
    width: 42%;
}
span {
    position: absolute;
    bottom: 8.2%;
    left: 12.5%;
    width: 75%;
    height: 11.5%;
    display: grid;
    place-items: center;
    border: 2px solid;
    border-radius: 60px;
    font-size: 5cqw;
    font-weight: 500;
}
/* Keep the copy readable on short landscape screens. */
@media (min-aspect-ratio: 3/2) and (max-height: 440px) {
    .card {
        width: min(540px, 90vw, 165dvh);
        aspect-ratio: 11 / 6;
    }
    img {
        width: 26%;
        left: 4%;
        top: 50%;
        transform: translateY(-50%);
    }
    h2,
    p,
    span {
        left: 34%;
        width: 61%;
    }
    h2 {
        font-size: 4cqw;
    }
    p {
        top: 46%;
        font-size: 3cqw;
    }
    span {
        height: 16%;
        font-size: 3.4cqw;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .show .card {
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
