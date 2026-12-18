<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import ExitSign from '@/components/ExitSign.vue';
import OfficeSeat from '@/components/OfficeSeat.vue';
import { seats } from '@/office/layout';
import { useSceneStore } from '@/stores/scene';

const store = useSceneStore();
const chart = useTemplateRef('chart');
const aisles = useTemplateRef('aisles');
const left = seats.slice(0, 6);
const right = seats.slice(6, 12);

onMounted(() => {
    const canvas = aisles.value;
    if (!canvas) return;
    const scale = window.devicePixelRatio;
    canvas.width = canvas.clientWidth * scale;
    canvas.height = canvas.clientHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.moveTo(220, 0);
    ctx.lineTo(220, 70);
    ctx.roundRect(100, 70, 240, 560, 30);
    for (let row = 0; row < left.length; row++) {
        const y = 110 + row * 100;
        ctx.moveTo(100, y);
        ctx.lineTo(0, y);
        ctx.moveTo(340, y);
        ctx.lineTo(440, y);
    }
    ctx.moveTo(220, 630);
    ctx.lineTo(220, 510);
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#E5C47A';
    ctx.stroke();
});

async function saveImage() {
    const { default: html2canvas } = await import('html2canvas');
    const element = chart.value;
    if (!element) return;
    await Promise.all(Array.from(element.querySelectorAll('img'), (img) => img.decode()));
    const canvas = await html2canvas(element, {
        scale: 872 / element.offsetWidth,
        backgroundColor: '#e8cb8b'
    });
    const downloadLink = document.createElement('a');
    downloadLink.href = canvas.toDataURL('image/png');
    downloadLink.download = 'jennifer-rnd-seats.png';
    downloadLink.click();
}

defineExpose({ saveImage });
</script>

<template>
    <div class="seats-n-loads" ref="chart">
        <div class="seats">
            <OfficeSeat
                v-for="seat in left"
                :key="seat.id"
                :name="store.seats[seat.id] ?? null"
                :direction="seat.facing === 1 ? 'top' : 'bottom'"
            />
        </div>
        <div class="roads">
            <ExitSign />
            <canvas ref="aisles" />
            <OfficeSeat class="center" :name="store.seats[12] ?? null" direction="bottom" />
        </div>
        <div class="seats">
            <OfficeSeat
                v-for="seat in right"
                :key="seat.id"
                :name="store.seats[seat.id] ?? null"
                :direction="seat.facing === 1 ? 'top' : 'bottom'"
            />
        </div>
    </div>
</template>

<style scoped>
.seats-n-loads {
    width: max-content;
    display: flex;
    padding: 0 56px;
}
.seats {
    margin-top: auto;
    display: flex;
    flex-direction: column;
}
.roads {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
}
canvas {
    width: 440px;
    height: 648px;
}
.center {
    position: absolute;
    bottom: 140px;
    left: 220px;
    transform: translateX(-50%);
}
</style>
