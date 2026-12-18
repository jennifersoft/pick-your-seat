<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { playSound } from '@/audio';
import { createSeatChart } from '@/office/seatChart';
import { useSceneStore } from '@/stores/scene';

const store = useSceneStore();
const chart = ref('');
function prepareChart() {
    try {
        chart.value = createSeatChart(store.seats);
    } catch (cause) {
        console.error('좌석표 생성 실패', cause);
    }
}
prepareChart();

const sound = new Audio('./sound/applause-clapping.wav');
onMounted(() => void playSound(sound));
onUnmounted(() => sound.pause());
</script>

<template>
    <section class="finish">
        <h3>모두 자리를 찾으셨네요.</h3>
        <template v-if="chart">
            <img :src="chart" alt="좌석 배치도 미리보기" />
            <a class="primary" :href="chart" download="jennifer-rnd-seats.png">이미지 내려받기</a>
        </template>
        <template v-else>
            <p role="alert">좌석표를 만들지 못했어요.</p>
            <button class="primary" @click="prepareChart">다시 시도</button>
        </template>
        <button class="secondary" @click="store.reset">게임 다시하기</button>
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
    width: min(100%, 48cqh);
    border-radius: 10px;
    margin-bottom: 10px;
}
a {
    display: grid;
    place-items: center;
    text-decoration: none;
}
h3 {
    font-size: 21px;
    font-weight: 700;
    word-break: keep-all;
    margin-bottom: 10px;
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
    .finish :is(button, a) {
        width: calc(50% - 5px) !important;
        font-size: 13px !important;
        padding: 8px 0 !important;
    }
}
</style>
