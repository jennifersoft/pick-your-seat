<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from 'vue';
import { useSceneStore } from '@/stores/scene';
import { locale, messages, selectLocale } from '@/i18n';
import { introLayout } from '@/intro/layout';
import type { createIntroStage } from '@/intro/stage';
import blocks from '@/assets/intro/blocks.webp';
import keys from '@/assets/intro/keys.webp';
import lamp from '@/assets/intro/lamp.webp';
import vase from '@/assets/intro/vase.webp';

const { startGame } = useSceneStore();
const canvas = useTemplateRef('canvas');
const status = ref<'loading' | 'ready' | 'fallback'>('loading');
let stage: ReturnType<typeof createIntroStage> | undefined;
let observer: ResizeObserver | undefined;

// The still renders and their model origins share the live scene's coordinate system.
const posters = {
    blocks: { src: blocks, width: 110, x: 55, y: 49 },
    keys: { src: keys, width: 180, x: 90, y: 50 },
    lamp: { src: lamp, width: 346, x: 196, y: 114 },
    vase: { src: vase, width: 82, x: 41, y: 117 }
};
const layout = shallowRef(introLayout(window.innerWidth, window.innerHeight));
function posterStyle(name: keyof typeof posters) {
    const { x, y, scale } = layout.value[name];
    const poster = posters[name];
    return {
        left: x - poster.x * scale + 'px',
        top: y - poster.y * scale + 'px',
        width: poster.width * scale + 'px'
    };
}

function resize() {
    if (!canvas.value) return;
    const { clientWidth: width, clientHeight: height } = canvas.value;
    if (!width || !height) return;
    layout.value = introLayout(width, height);
    stage?.resize(width, height, layout.value);
}

function point(event: PointerEvent) {
    if (!stage || !canvas.value) return;
    const { width, height, left, top } = canvas.value.getBoundingClientRect();
    stage.point((2 * (event.clientX - left)) / width - 1, (2 * (event.clientY - top)) / height - 1);
}

function resetPointer() {
    stage?.point(0, 0);
    stage?.highlight(false);
}

function fallback() {
    status.value = 'fallback';
    stage?.dispose();
    stage = undefined;
}

onMounted(async () => {
    observer = new ResizeObserver(resize);
    observer.observe(canvas.value!);
    try {
        // Neither the start button nor the tour needs to wait for the decorative models.
        const { createIntroStage } = await import('@/intro/stage');
        if (!canvas.value) return;
        stage = createIntroStage(canvas.value);
        resize();
        status.value = 'ready';
    } catch (cause) {
        console.warn('시작 화면의 3D 소품을 불러오지 못했습니다.', cause);
        fallback();
    }
});

onUnmounted(() => {
    observer?.disconnect();
    stage?.dispose();
});
</script>

<template>
    <main
        class="intro"
        :class="status"
        @pointermove="point"
        @pointerleave="resetPointer"
        @pointercancel="resetPointer"
    >
        <img
            v-for="(poster, name) in posters"
            :key="name"
            :src="poster.src"
            :class="name"
            :style="posterStyle(name)"
            alt=""
        />
        <canvas ref="canvas" aria-hidden="true" @webglcontextlost="fallback" />
        <div class="languages" role="group" :aria-label="messages.language">
            <button lang="ko" :aria-pressed="locale === 'ko'" @click="selectLocale('ko')">
                한국어
            </button>
            <button lang="en" :aria-pressed="locale === 'en'" @click="selectLocale('en')">
                English
            </button>
        </div>
        <div class="contents">
            <div class="message">
                <div v-for="line in messages.welcome" :key="line">{{ line }}</div>
            </div>
            <button
                class="round-button"
                @click="startGame()"
                @pointerenter="stage?.highlight(true)"
                @pointerleave="stage?.highlight(false)"
            >
                {{ messages.start }}
            </button>
            <a href="#office">{{ messages.tour }} <span aria-hidden="true">↗</span></a>
        </div>
    </main>
</template>

<style scoped>
.intro {
    position: fixed;
    inset: 0;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: #000;
    color: #fff;
}
img,
canvas {
    position: absolute;
    pointer-events: none;
}
canvas {
    inset: 0;
    width: 100%;
    height: 100%;
    visibility: hidden;
}
.ready canvas {
    visibility: visible;
}
.ready img {
    visibility: hidden;
}
.languages {
    position: absolute;
    top: max(env(safe-area-inset-top), clamp(2px, 1.6vh, 14px));
    right: max(env(safe-area-inset-right), clamp(4px, 1.5vw, 20px));
    display: flex;
    align-items: center;
}
.languages button {
    position: relative;
    color: #aaa;
    background: none;
    font: inherit;
    font-size: 14px;
    padding: 0 12px;
    height: 44px;
    border: none;
    cursor: pointer;
}
.languages button + button::before {
    content: '';
    position: absolute;
    top: calc(50% - 6px);
    left: 0;
    height: 12px;
    border-left: 1px solid #555;
}
.languages button[aria-pressed='true'] {
    color: #fff;
    font-weight: 700;
}
.languages button:is(:hover, :focus-visible) {
    color: #f1d59c;
}
.contents {
    position: relative;
    text-align: center;
    width: clamp(264px, 42.22vw, 380px);
}
.message {
    font-size: clamp(14px, 1.92vw, 18px);
    line-height: 1.61;
    margin-bottom: clamp(35px, 5.6vw, 58px);
}
.message div {
    font-weight: 500;
}
.round-button {
    width: 100%;
    height: clamp(48px, 6.98vw, 64px);
    border-radius: 48px;
    background: transparent;
    border: clamp(1.5px, 0.21vw, 2px) solid #fff;
    cursor: pointer;
    color: inherit;
    font: inherit;
    font-size: clamp(17px, 2.34vw, 22px);
    transition:
        background 0.18s,
        border-color 0.18s;
}
.round-button:hover,
.round-button:focus-visible {
    background: #ffce6612;
    border-color: #ffe0a5;
}
.round-button:active {
    background: #ffce6626;
}
a {
    display: block;
    width: fit-content;
    height: 44px;
    line-height: 44px;
    margin: clamp(4px, 1.12vw, 12px) auto 0;
    color: #f1d59c;
    text-decoration: none;
    font-size: clamp(13px, 1.74vw, 16px);
}
a:hover {
    text-decoration: underline;
    text-underline-offset: 0.26em;
}
@media (max-width: 610px) {
    .languages {
        top: max(0px, env(safe-area-inset-top));
    }
    .languages button {
        padding: 0 9px;
        font-size: 13px;
    }
    .contents {
        width: min(78vw, 310px);
    }
    .message {
        font-size: clamp(14px, 4.13vw, 16px);
        margin-bottom: 36px;
    }
    .round-button {
        height: 52px;
        font-size: 18px;
    }
    a {
        margin-top: 7px;
        font-size: 14px;
    }
}
@media (max-height: 420px) {
    .message {
        font-size: 14px;
        margin-bottom: 18px;
    }
    .round-button {
        height: 44px;
        font-size: 17px;
    }
    a {
        margin-top: 2px;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .fallback .blocks {
        animation: drift 5.8s ease-in-out infinite;
    }
    .fallback .keys {
        animation: drift 6.4s -2s ease-in-out infinite reverse;
    }
    .fallback .lamp {
        animation: warm 6.6s ease-in-out infinite;
    }
    @keyframes drift {
        0%,
        100% {
            transform: translateY(4%);
        }
        50% {
            transform: translateY(-4%);
        }
    }
    @keyframes warm {
        0%,
        100% {
            filter: brightness(0.96);
        }
        50% {
            filter: brightness(1.08);
        }
    }
}
</style>
