<script setup lang="ts">
import { defineAsyncComponent, onUnmounted, ref } from 'vue';
import IntroScene from '@/scene/IntroScene.vue';
import OfficeScene from '@/scene/OfficeScene.vue';
import { useSceneStore } from '@/stores/scene';
import { storeToRefs } from 'pinia';
import { SceneStep } from '@/components/types';

const { sceneStep } = storeToRefs(useSceneStore());
const OfficeTour = defineAsyncComponent(() => import('@/scene/OfficeTour.vue'));
const tour = ref(location.hash === '#office');
function syncTour() {
    tour.value = location.hash === '#office';
}
window.addEventListener('hashchange', syncTour);
onUnmounted(() => window.removeEventListener('hashchange', syncTour));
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
