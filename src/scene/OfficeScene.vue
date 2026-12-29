<script setup lang="ts">
import { onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { playSound } from '@/audio';
import { messages } from '@/i18n';
import { MemberStep } from '@/components/types';
import { useSceneStore } from '@/stores/scene';
import MemberWrapper from '@/components/MemberWrapper.vue';
import CardLayer from '@/components/CardLayer.vue';
import Office3D from '@/components/Office3D.vue';
import SoundToggle from '@/components/SoundToggle.vue';

const store = useSceneStore();
const office = useTemplateRef('office');
const { cardOrNull, currentPlayerNameOrNull, playerStep } = storeToRefs(store);
const room = ref<'loading' | 'ready' | 'error' | 'reload'>('loading');

function retry() {
    if (room.value === 'reload') window.location.reload();
    else room.value = 'loading';
}

function leave() {
    if (store.seats.some(Boolean) || currentPlayerNameOrNull.value) {
        if (!window.confirm(messages.value.leave)) return;
    }
    store.reset();
}

const music = new Audio('./sound/playing-in-color.mp3');
const pop = new Audio('./sound/desk-pop.wav');
watch(playerStep, (step, previous) => {
    if (previous === MemberStep.Finding && step === MemberStep.Found) {
        pop.currentTime = 0;
        void playSound(pop);
    }
});
watch([playerStep, room], ([step, state]) => {
    if (step === MemberStep.Finding && state === 'ready') {
        music.currentTime = 0;
        void playSound(music);
    } else {
        music.pause();
    }
});
onUnmounted(() => {
    music.pause();
    pop.pause();
});
</script>

<template>
    <main class="office" :inert="!!cardOrNull">
        <div class="stage">
            <header>
                <button :aria-label="messages.home" :title="messages.home" @click="leave">
                    <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
                </button>
                <h1 v-show="playerStep !== MemberStep.Finding">R&amp;D CENTER <small>3F</small></h1>
                <SoundToggle class="sound" />
            </header>
            <div v-if="room === 'error' || room === 'reload'" class="message" role="alert">
                <strong>{{ messages.officeError }}</strong>
                <p>{{ messages.officeHelp }}</p>
                <button @click="retry">
                    {{ room === 'reload' ? messages.reload : messages.retry }}
                </button>
            </div>
            <Office3D
                v-else
                ref="office"
                @ready="room = 'ready'"
                @unavailable="room = $event ? 'reload' : 'error'"
            />
            <p v-if="room === 'loading'" class="message" role="status">
                {{ messages.officeLoading }}
            </p>
        </div>
        <MemberWrapper :disabled="room !== 'ready'" :capture="() => office?.groupPhoto()" />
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
    right: 28px;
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
.sound {
    margin-left: auto;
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
        right: 12px;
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
