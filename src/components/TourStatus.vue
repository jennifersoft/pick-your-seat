<script setup lang="ts">
import { locale, messages } from '@/i18n';
import { tourMessages } from '@/i18n/tour';

defineProps<{ error?: unknown }>();

function retry() {
    // A failed module import can stay cached. Fetch the latest entry point and keep #office.
    window.location.reload();
}
</script>

<template>
    <main class="tour-status">
        <div v-if="error" role="alert">
            <h1>{{ tourMessages[locale].error }}</h1>
            <p>{{ messages.officeHelp }}</p>
            <button @click="retry">{{ messages.retry }}</button>
        </div>
        <p v-else role="status">{{ messages.officeLoading }}</p>
        <a href="#">{{ tourMessages[locale].returnHome }}</a>
    </main>
</template>

<style scoped>
.tour-status {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    align-content: center;
    gap: 12px;
    padding: 24px;
    background: #f7f5ef;
    color: #282b26;
    text-align: center;
    word-break: keep-all;
}
h1 {
    font-size: 20px;
    font-weight: 700;
    margin-bottom: 8px;
}
button {
    display: block;
    margin: 20px auto 0;
    padding: 10px 28px;
    font: inherit;
    font-weight: 700;
    color: inherit;
    border: 0;
    border-radius: 24px;
    background: #ffcb6c;
    cursor: pointer;
}
a {
    padding: 10px;
    color: inherit;
    text-underline-offset: 4px;
}
</style>
