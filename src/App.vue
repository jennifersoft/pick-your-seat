<script setup lang="ts">
import { defineAsyncComponent, onUnmounted, ref, watch } from 'vue';
import OfficeScene from '@/scene/OfficeScene.vue';
import TourStatus from '@/components/TourStatus.vue';
import { initLocale } from '@/i18n';
import { useSceneStore } from '@/stores/scene';
import { storeToRefs } from 'pinia';
import { SceneStep } from '@/components/types';

const store = useSceneStore();
const { sceneStep } = storeToRefs(store);
const OfficeTour = defineAsyncComponent({
    loader: () => import('@/scene/OfficeTour.vue'),
    loadingComponent: TourStatus,
    errorComponent: TourStatus,
    timeout: 20_000
});
const tour = ref(location.hash === '#office');
if (!tour.value) store.restoreGame();
// Keep the preview's WebGL scene when starting a new round. Returning home
// or resuming a saved draw needs a clean room with the correct occupants.
const round = ref(0);
watch(sceneStep, (step) => {
    if (step === SceneStep.Intro || store.seats.some(Boolean) || store.currentPlayerNameOrNull)
        round.value++;
});
function syncLocation() {
    initLocale();
    tour.value = location.hash === '#office';
}
window.addEventListener('hashchange', syncLocation);
window.addEventListener('popstate', syncLocation);
onUnmounted(() => {
    window.removeEventListener('hashchange', syncLocation);
    window.removeEventListener('popstate', syncLocation);
});
</script>

<template>
    <div id="main">
        <OfficeTour v-if="tour && sceneStep === SceneStep.Intro" />
        <OfficeScene v-else :key="round" />
    </div>
</template>

<style scoped>
#main {
    width: 100vw;
    height: 100vh;
}
</style>
