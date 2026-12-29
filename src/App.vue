<script setup lang="ts">
import { defineAsyncComponent, onUnmounted, ref } from 'vue';
import IntroScene from '@/scene/IntroScene.vue';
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
        <IntroScene v-else-if="SceneStep.Intro === sceneStep" />
        <OfficeScene v-else-if="SceneStep.Office === sceneStep" />
    </div>
</template>

<style scoped>
#main {
    width: 100vw;
    height: 100vh;
}
</style>
