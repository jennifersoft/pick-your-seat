<script setup lang="ts">
import { computed } from 'vue';
import { isMuted, toggleMute } from '@/audio';
import { messages } from '@/i18n';

const label = computed(() => (isMuted.value ? messages.value.unmute : messages.value.mute));
</script>

<template>
    <button type="button" :aria-label="label" :title="label" @click="toggleMute">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3Z" />
            <path v-if="isMuted" d="m16 10 5 5m0-5-5 5" />
            <path v-else d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 5.5a9 9 0 0 1 0 13" />
        </svg>
    </button>
</template>

<style scoped>
svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
</style>
