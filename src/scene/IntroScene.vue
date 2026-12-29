<script setup lang="ts">
import { locale, messages, selectLocale } from '@/i18n';

defineProps<{ starting: boolean }>();
const emit = defineEmits<{ start: []; point: [x: number, y: number] }>();

function point(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    emit(
        'point',
        (2 * event.clientX) / window.innerWidth - 1,
        1 - (2 * event.clientY) / window.innerHeight
    );
}
</script>

<template>
    <div class="invitation" @pointermove="point" @pointerleave="emit('point', 0, 0)">
        <header>
            <div class="brand">
                <img src="/favicon.svg" width="36" height="36" alt="" />
                <strong lang="en">JenniferSoft</strong>
                <span>{{ messages.event }}</span>
            </div>
            <div class="languages" role="group" :aria-label="messages.language">
                <button lang="ko" :aria-pressed="locale === 'ko'" @click="selectLocale('ko')">
                    한국어
                </button>
                <button lang="en" :aria-pressed="locale === 'en'" @click="selectLocale('en')">
                    English
                </button>
            </div>
        </header>
        <h1>{{ messages.welcome }}</h1>
        <div class="actions">
            <button class="start" :disabled="starting" @click="emit('start')">
                <span aria-live="polite">{{
                    starting ? messages.officeLoading : messages.start
                }}</span>
                <svg v-if="!starting" aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M4 12h16m-7-7 7 7-7 7" />
                </svg>
            </button>
            <a href="#office">
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5" />
                </svg>
                {{ messages.tour }}
            </a>
        </div>
    </div>
</template>

<style scoped>
.invitation {
    position: absolute;
    inset: 0;
    z-index: 3;
    color: #232620;
}
header,
.brand,
.languages,
.actions,
button,
a {
    display: flex;
    align-items: center;
}
header {
    position: absolute;
    top: max(env(safe-area-inset-top), 2.5vh);
    left: max(env(safe-area-inset-left), 3vw);
    right: max(env(safe-area-inset-right), 3vw);
    justify-content: space-between;
}
.brand {
    gap: 10px;
    line-height: 1.15;
    white-space: nowrap;
}
.brand strong {
    font-size: clamp(18px, 1.55vw, 20px);
    font-weight: 700;
    letter-spacing: -0.03em;
}
.brand span {
    padding-left: 12px;
    border-left: 1px solid #c9c6bb;
    font-size: 16px;
    font-weight: 500;
    color: #505248;
}
button,
a {
    font: inherit;
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
    justify-content: center;
    height: 44px;
}
button:focus-visible,
a:focus-visible {
    outline: 3px solid #94601a;
    outline-offset: 3px;
}
.languages button {
    position: relative;
    padding: 0 14px;
    font-size: 15px;
    color: #625f54;
}
.languages button + button::before {
    content: '';
    position: absolute;
    left: 0;
    height: 14px;
    border-left: 1px solid #c9c6bb;
}
.languages button[aria-pressed='true'] {
    color: #232620;
    font-weight: 700;
}
.languages button:hover,
a:hover {
    color: #825415;
    text-decoration: underline;
    text-underline-offset: 0.24em;
}
h1 {
    position: absolute;
    top: 10.6%;
    left: 50%;
    transform: translateX(-50%);
    font-size: clamp(32px, min(5.4vh, 5vw), 64px);
    line-height: 1.15;
    letter-spacing: -0.036em;
    font-weight: 700;
    width: 94%;
    text-align: center;
    word-break: keep-all;
}
.actions {
    position: absolute;
    bottom: max(env(safe-area-inset-bottom), 5%);
    left: 50%;
    transform: translateX(-50%);
    flex-direction: column;
    gap: clamp(4px, 1vh, 10px);
}
.start {
    gap: 18px;
    height: clamp(52px, 6.9vh, 66px);
    width: clamp(236px, 30vh, 315px);
    border-radius: 48px;
    background: #272924;
    color: #fffcf6;
    font-size: clamp(18px, 2.4vh, 22px);
    transition: background-color 140ms;
}
.start span {
    font-weight: 700;
}
.start:disabled {
    font-size: 16px;
    cursor: progress;
}
.start:hover:enabled,
.start:focus-visible {
    background: #424439;
}
.start:active:enabled {
    background: #181a17;
}
svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.9;
}
.start svg {
    width: 23px;
    height: 23px;
    color: #ffce75;
    stroke-width: 2.2;
}
a {
    font-weight: 500;
    text-decoration: none;
    font-size: 16px;
    color: #43453c;
    gap: 8px;
    white-space: nowrap;
}
@media (max-width: 760px), (max-height: 575px) {
    header {
        top: max(env(safe-area-inset-top), 1.5vh);
        left: max(env(safe-area-inset-left), 4vw);
        right: max(env(safe-area-inset-right), 2vw);
    }
    .brand {
        display: grid;
        grid-template-columns: auto auto;
        gap: 2px 8px;
    }
    .brand img {
        grid-row: span 2;
        width: 32px;
        height: 32px;
    }
    .brand strong {
        font-size: 16px;
    }
    .brand span {
        padding-left: 0;
        border: 0;
        font-size: 13px;
    }
    .languages button {
        font-size: 13px;
        padding: 0 9px;
    }
    .start {
        height: 52px;
        font-size: 19px;
    }
    a {
        font-size: 15px;
    }
    a svg {
        width: 18px;
        height: 18px;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    h1 {
        top: 21.5%;
        transform: translate(-50%, -50%);
        font-size: min(10.35vw, 5.45vh);
        white-space: pre-line;
    }
    h1:lang(en) {
        font-size: min(9.5vw, 5vh);
    }
    .actions {
        bottom: max(env(safe-area-inset-bottom), clamp(12px, 24vh - 114px, 11vh));
        gap: 6px;
    }
    .start {
        width: min(74vw, 320px);
    }
}
@media (max-height: 680px) and (orientation: landscape) {
    .actions {
        bottom: max(env(safe-area-inset-bottom), 2vh);
        gap: 0;
    }
    .start {
        height: 46px;
        font-size: 18px;
    }
    h1 {
        top: max(56px, 10.6%);
        font-size: min(5.4vh, 4vw);
    }
}
@media (max-height: 500px) and (orientation: landscape) {
    .actions {
        flex-direction: row;
        gap: 18px;
    }
    .start {
        width: 168px;
        height: 44px;
        gap: 9px;
        font-size: 16px;
    }
    .start:disabled {
        font-size: 13px;
    }
    a {
        font-size: 14px;
    }
    h1 {
        top: max(44px, 12%);
        font-size: min(6vh, 4vw);
    }
    header {
        top: max(env(safe-area-inset-top), 0px);
    }
}
@media (max-width: 380px) and (max-height: 630px) {
    .start {
        height: 46px;
    }
    .actions {
        gap: 0;
    }
}
</style>
