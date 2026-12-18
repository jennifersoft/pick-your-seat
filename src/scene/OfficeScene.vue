<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { playSound } from '@/audio';
import { MemberStep } from '@/components/types';
import { useSceneStore } from '@/stores/scene';
import MemberWrapper from '@/components/MemberWrapper.vue';
import SeatsNLoads from '@/components/SeatsNLoads.vue';
import CardLayer from '@/components/CardLayer.vue';
import Office3D from '@/components/Office3D.vue';

const store = useSceneStore();
const { cardOrNull, seatsFull, currentPlayerNameOrNull, playerStep } = storeToRefs(store);
const fallback = ref(false);
const is3D = computed(() => store.mode === '3d' && !fallback.value);
const loaded = ref(false);
const loading = computed(() => is3D.value && !loaded.value);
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
watch(playerStep, (step) => {
    if (step === MemberStep.Finding) {
        music.currentTime = 0;
        void playSound(music);
    } else {
        music.pause();
    }
});
onUnmounted(() => music.pause());
</script>

<template>
    <main class="office" :class="{ flat: !is3D }" :inert="!!cardOrNull">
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
                <h1 v-show="!is3D || playerStep !== MemberStep.Finding">
                    R&amp;D CENTER <small>3F</small>
                </h1>
            </header>
            <Office3D v-if="is3D" @ready="loaded = true" @fallback="fallback = true" />
            <p v-if="loading" role="status">사무실을 준비하고 있어요…</p>
            <p v-if="fallback" role="status">3D를 불러올 수 없어 2D로 진행합니다.</p>
            <div
                v-if="!is3D || finished"
                :key="is3D ? 'snapshot' : '2d'"
                class="plan"
                :class="{ snapshot: is3D }"
                :aria-hidden="is3D"
            >
                <SeatsNLoads ref="seatPlan" :snapshot="is3D" />
            </div>
        </div>
        <MemberWrapper
            :disabled="loading"
            :saving="saving"
            :save-error="saveError"
            @save-image="saveImage"
        />
    </main>
    <CardLayer v-if="cardOrNull" :card="cardOrNull" :delay="is3D ? 800 : 100" />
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
.flat {
    background: #e8cb8b;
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
p {
    position: absolute;
    top: 48%;
    text-align: center;
    width: 100%;
    pointer-events: none;
}
.flat p {
    top: auto;
    bottom: 6px;
    font-size: 14px;
}
.plan {
    position: absolute;
    inset: 62px 0 28px;
    display: grid;
    place-items: center;
    grid-template-columns: 100%;
    grid-template-rows: 100%;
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
    .plan:not(.snapshot) {
        top: 44px;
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
