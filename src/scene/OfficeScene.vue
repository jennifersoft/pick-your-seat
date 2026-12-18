<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { playSound } from '@/audio';
import { MemberStep } from '@/components/types';
import { useSceneStore } from '@/stores/scene';
import MemberWrapper from '@/components/MemberWrapper.vue';
import SeatChart from '@/components/SeatChart.vue';
import CardLayer from '@/components/CardLayer.vue';
import Office3D from '@/components/Office3D.vue';

const store = useSceneStore();
const { cardOrNull, seatsFull, currentPlayerNameOrNull, playerStep } = storeToRefs(store);
const room = ref<'loading' | 'ready' | 'error'>('loading');
const finished = computed(() => seatsFull.value && !currentPlayerNameOrNull.value);
const seatPlan = useTemplateRef('seatPlan');
const saving = ref(false);
const saveError = ref(false);
async function saveImage() {
    if (!seatPlan.value || saving.value) return;
    saving.value = true;
    saveError.value = false;
    try {
        await seatPlan.value.saveImage();
    } catch (cause) {
        console.error('좌석표 저장 실패', cause);
        saveError.value = true;
    } finally {
        saving.value = false;
    }
}

function leave() {
    if (store.seats.some(Boolean) || currentPlayerNameOrNull.value) {
        if (!window.confirm('지금까지 뽑은 자리가 초기화됩니다. 시작 화면으로 돌아갈까요?')) return;
    }
    store.reset();
}

const music = new Audio('./sound/playing-in-color.mp3');
watch([playerStep, room], ([step, state]) => {
    if (step === MemberStep.Finding && state === 'ready') {
        music.currentTime = 0;
        void playSound(music);
    } else {
        music.pause();
    }
});
onUnmounted(() => music.pause());
</script>

<template>
    <main class="office" :inert="!!cardOrNull">
        <div class="stage">
            <header>
                <button
                    aria-label="시작 화면으로"
                    title="시작 화면으로"
                    :disabled="saving"
                    @click="leave"
                >
                    <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
                </button>
                <h1 v-show="playerStep !== MemberStep.Finding">R&amp;D CENTER <small>3F</small></h1>
            </header>
            <div v-if="room === 'error'" class="message" role="alert">
                <strong>3D 사무실을 열 수 없어요.</strong>
                <p>브라우저에서 WebGL 2를 사용할 수 있는지 확인해 주세요.</p>
                <button @click="room = 'loading'">다시 시도</button>
            </div>
            <Office3D v-else @ready="room = 'ready'" @unavailable="room = 'error'" />
            <p v-if="room === 'loading'" class="message" role="status">사무실을 준비하고 있어요…</p>
            <div v-if="finished" class="snapshot" aria-hidden="true">
                <SeatChart ref="seatPlan" />
            </div>
        </div>
        <MemberWrapper
            :disabled="room !== 'ready'"
            :saving="saving"
            :save-error="saveError"
            @save-image="saveImage"
        />
    </main>
    <CardLayer v-if="cardOrNull" :card="cardOrNull" :delay="800" />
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
header {
    position: absolute;
    top: 24px;
    left: 28px;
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
.snapshot {
    position: fixed;
    inset: 0 auto auto -10000px;
    width: 872px;
    height: 672px;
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
@media (max-width: 760px) and (orientation: portrait) {
    .office {
        grid-template-columns: 100%;
        grid-template-rows: minmax(0, 56%) minmax(0, 1fr);
        padding: 0 8px max(8px, env(safe-area-inset-bottom));
    }
    .stage {
        margin: 0 -8px;
    }
}
@media (max-width: 350px), (max-height: 400px) {
    h1 {
        display: none;
    }
}
</style>
