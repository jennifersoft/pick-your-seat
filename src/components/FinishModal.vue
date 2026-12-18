<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { playSound } from '@/audio';
import { useSceneStore } from '@/stores/scene';

defineProps<{ saving: boolean; saveError: boolean }>();
defineEmits<{ saveImage: [] }>();
const { reset } = useSceneStore();
const sound = new Audio('./sound/applause-clapping.wav');
onMounted(() => void playSound(sound));
onUnmounted(() => sound.pause());
</script>

<template>
    <section class="finish">
        <img src="/etc/clap.svg" alt="" />
        <h3>모두 자리를 찾으셨네요.</h3>
        <button class="primary" :disabled="saving" @click="$emit('saveImage')">
            {{ saving ? '저장 중…' : '이미지 내려받기' }}
        </button>
        <p v-if="saveError" role="alert">저장하지 못했어요. 다시 시도해 주세요.</p>
        <button class="secondary" :disabled="saving" @click="reset">게임 다시하기</button>
    </section>
</template>

<style scoped>
.finish {
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
    align-items: center;
    justify-content: center;
    text-align: center;
}
img {
    width: min(55cqw, 26cqh);
}
h3 {
    font-size: 21px;
    font-weight: 700;
    word-break: keep-all;
    margin: 20px 0 30px;
}
p {
    font-size: 14px;
    color: #ffe6be;
}
@container (max-height: 455px) {
    .finish {
        gap: 8px;
    }
    img {
        display: none;
    }
    h3 {
        font-size: 17px;
        margin: 0 0 4px;
    }
}
@container (max-width: 200px) {
    h3 {
        font-size: 14px;
    }
}
@container (max-height: 227px) {
    .finish {
        flex-direction: row;
        flex-wrap: wrap;
        align-content: center;
    }
    h3 {
        width: 100%;
    }
    .finish button {
        width: calc(50% - 5px) !important;
        font-size: 13px !important;
        padding: 8px 0 !important;
    }
}
</style>
