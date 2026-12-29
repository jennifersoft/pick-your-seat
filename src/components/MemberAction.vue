<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watchPostEffect } from 'vue';
import { storeToRefs } from 'pinia';
import { memberLabel, MemberStep, seatNumber } from './types';
import { useSceneStore } from '@/stores/scene';
import { messages } from '@/i18n';
import type { createPortrait, PortraitMotion } from '@/office/portrait';

const emit = defineEmits<{ skipEffect: [] }>();
const props = defineProps<{ disabled: boolean; playingEffect: boolean }>();
const store = useSceneStore();
const {
    currentPlayerNameOrNull: player,
    goingSeatIndex,
    playerStep,
    seatsFull,
    celebrationStart,
    cardOrNull
} = storeToRefs(store);
const finding = computed(() => playerStep.value === MemberStep.Finding);
const motion = computed<PortraitMotion>(() => {
    if (celebrationStart.value !== null) return { kind: 'confirm', start: celebrationStart.value };
    return { kind: finding.value && !props.disabled ? 'wave' : 'idle', start: performance.now() };
});
const canvas = useTemplateRef('canvas');
const unavailable = ref(false);
let portrait: ReturnType<typeof createPortrait> | undefined;

function release() {
    portrait?.dispose();
    portrait = undefined;
}

watchPostEffect(async (onCleanup) => {
    const name = player.value;
    const next = motion.value;
    if (unavailable.value) return;
    if (!portrait && name) {
        let cancelled = false;
        onCleanup(() => {
            cancelled = true;
        });
        try {
            const { createPortrait, loadCharacters } = await import('@/office/portrait');
            const cast = await loadCharacters();
            if (cancelled || !canvas.value) return;
            portrait = createPortrait(canvas.value, cast);
        } catch (cause) {
            console.warn('멤버의 3D 캐릭터를 표시하지 못했습니다.', cause);
            unavailable.value = true;
            return;
        }
    }
    portrait?.show(name, next);
});

function contextLost() {
    unavailable.value = true;
    release();
}
onUnmounted(release);
</script>

<template>
    <div class="member-action">
        <div class="character" aria-hidden="true">
            <canvas
                v-show="!unavailable"
                ref="canvas"
                :data-member="player"
                @webglcontextlost.prevent="contextLost"
                @webglcontextrestored="unavailable = false"
            />
            <img v-if="unavailable && player" :src="'./profile/' + player + '.svg'" alt="" />
        </div>
        <div v-if="player" aria-live="polite">
            <h3>{{ memberLabel(player) }}</h3>
            <p v-if="finding">{{ messages.wondering }}</p>
            <p v-else>
                {{ messages.result.before
                }}<strong>{{ messages.seat(seatNumber(goingSeatIndex)) }}</strong
                >{{ messages.result.after }}
            </p>
        </div>
        <button v-if="finding" class="secondary" :disabled="disabled" @click="store.seatDown">
            {{ messages.skip }}
        </button>
        <button
            v-else-if="playingEffect"
            class="primary"
            @click="emit('skipEffect')"
            @keydown.esc="emit('skipEffect')"
        >
            {{ messages.showCard }}
        </button>
        <button v-else class="primary" :disabled="!!cardOrNull" @click="store.confirmAndNext">
            {{ seatsFull ? messages.results : messages.next }}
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
    flex-shrink: 0;
    pointer-events: none;
    width: min(80cqw, 34cqh);
    aspect-ratio: 1;
}
canvas,
img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
img {
    padding: 12%;
    border-radius: 50%;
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
@container (max-height:260px) {
    .member-action {
        gap: 6px;
        padding: 0;
    }
    .character {
        width: min(30cqw, 29cqh);
    }
}
@container (max-width:210px) {
    .character {
        width: min(76cqw, 100cqh - 190px);
    }
    .member-action {
        display: flex;
        padding: 0;
        gap: 6px;
    }
    h3 {
        font-size: 19px;
    }
    p {
        font-size: 14px;
    }
}
@container (max-height:200px) {
    .character {
        display: none;
    }
    .member-action {
        display: flex;
        gap: 6px;
    }
}
</style>
