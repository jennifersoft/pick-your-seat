<script setup lang="ts">
import type { MemberName } from './types';

defineProps<{ name: MemberName }>();
const frames = { left: 4, right: 4, straight: 2, back: 2 };
</script>

<template>
    <div
        v-for="(count, direction) in frames"
        :key="direction"
        :class="direction"
        :style="{ '--frames': count }"
    >
        <img
            v-for="idx in count"
            :key="idx"
            :src="'./animate/' + name + '_' + direction + '_' + idx + '.svg'"
            alt=""
        />
    </div>
</template>

<style scoped>
div {
    display: none;
    width: 100%;
    height: 100%;
    overflow: hidden;
}
[data-direction='left'] .left,
[data-direction='right'] .right,
[data-direction='straight'] .straight,
[data-direction='back'] .back {
    display: flex;
}
img {
    flex: 0 0 100%;
    width: 100%;
    animation: stride calc(var(--frames) * 0.16s) steps(var(--frames)) infinite;
}
@keyframes stride {
    to {
        transform: translateX(calc(var(--frames) * -100%));
    }
}
</style>
