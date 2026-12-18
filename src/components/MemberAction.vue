<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { memberLabel, MemberStep, seatNumber } from './types';
import { useSceneStore } from '@/stores/scene';

defineProps<{ disabled: boolean }>();
const store = useSceneStore();
const {
    currentPlayerNameOrNull: player,
    goingSeatIndex,
    playerStep,
    seatsFull,
    cardOrNull
} = storeToRefs(store);
const finding = computed(() => playerStep.value === MemberStep.Finding);
</script>

<template>
    <div v-if="player" class="member-action">
        <div class="character" :class="{ waving: finding }">
            <img :src="'./animate/' + player + '_hi_2.svg'" alt="" />
            <img v-if="finding" :src="'./animate/' + player + '_hi_1.svg'" alt="" />
        </div>
        <div aria-live="polite">
            <h3>{{ memberLabel(player) }}</h3>
            <p v-if="finding">어디에 앉게 될까요?</p>
            <p v-else>
                <strong>{{ seatNumber(goingSeatIndex) }}번</strong> 자리에 앉았어요!
            </p>
        </div>
        <button v-if="finding" class="secondary" :disabled="disabled" @click="store.seatDown">
            이동 건너뛰기
        </button>
        <button v-else class="primary" :disabled="!!cardOrNull" @click="store.confirmAndNext">
            {{ seatsFull ? '결과 보기' : '다음 멤버' }}
        </button>
    </div>
</template>

<style scoped>
.member-action {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    flex: 1;
    gap: clamp(20px, 5cqh, 46px);
    padding: 0 6px 6cqh;
}
h3 {
    font-size: 30px;
    font-weight: 700;
}
p {
    font-size: 18px;
    color: #dedfd8;
}
strong {
    font-weight: 700;
    color: #ffcb6c;
}
.character {
    position: relative;
    width: min(80cqw, 34cqh);
    aspect-ratio: 1;
}
img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
.waving img {
    animation: wave 0.6s step-end infinite;
}
.waving img + img {
    animation-delay: -0.3s;
}
@keyframes wave {
    50% {
        visibility: hidden;
    }
}
@container (max-height:465px) {
    .member-action {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 10px;
        align-content: center;
        padding: 0 4px 6px;
    }
    .character {
        width: min(34cqw, 35cqh);
    }
    button {
        grid-column: 1/-1;
    }
    h3 {
        font-size: 21px;
    }
    p {
        font-size: 14px;
    }
}
@container (max-height:240px) or (max-width:210px) {
    .character {
        display: none;
    }
    .member-action {
        display: flex;
        padding: 0;
        gap: 6px;
    }
    h3 {
        font-size: 19px;
    }
}
@media (prefers-reduced-motion: reduce) {
    .waving img {
        animation: none;
    }
    .waving img + img {
        display: none;
    }
}
</style>
