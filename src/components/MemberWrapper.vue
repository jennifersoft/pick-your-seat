<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { MemberStep, NAMES } from './types';
import { useSceneStore } from '@/stores/scene';
import { messages } from '@/i18n';
import MemberList from './MemberList.vue';
import MemberAction from './MemberAction.vue';
import FinishModal from './FinishModal.vue';

const emit = defineEmits<{ skipEffect: [] }>();
defineProps<{
    disabled: boolean;
    playingEffect: boolean;
    capture: () => HTMLCanvasElement | undefined;
}>();
const store = useSceneStore();
const seated = computed(() => store.seats.filter(Boolean).length);
const ready = computed(() => store.playerStep === MemberStep.Ready);
const panel = useTemplateRef('panel');

// Keep keyboard navigation in the panel as the card or the previous action disappears.
watch(
    [() => store.playerStep, () => store.cardOrNull],
    () => panel.value?.querySelector<HTMLButtonElement>('button:enabled')?.focus(),
    { flush: 'post' }
);
</script>

<template>
    <aside ref="panel" class="member-wrapper">
        <header>
            <div>
                <h2>
                    {{
                        ready
                            ? store.seatsFull
                                ? messages.complete
                                : messages.choose
                            : store.playerStep === MemberStep.Finding
                              ? messages.drawing
                              : messages.assigned
                    }}
                </h2>
                <span aria-live="polite"
                    ><strong>{{ seated }}</strong
                    >{{ messages.count(NAMES.length) }}</span
                >
            </div>
            <progress :aria-label="messages.seated" :value="seated" :max="NAMES.length" />
        </header>
        <FinishModal v-if="ready && store.seatsFull" :disabled="disabled" :capture="capture" />
        <MemberList v-else-if="ready" :disabled="disabled" />
        <MemberAction
            v-show="!ready"
            :disabled="disabled"
            :playing-effect="playingEffect"
            @skip-effect="emit('skipEffect')"
        />
    </aside>
</template>

<style scoped>
.member-wrapper {
    display: flex;
    flex-direction: column;
    background: #232522;
    color: #fffefb;
    border-radius: 24px;
    padding: 0 20px 14px;
    min-height: 0;
    overflow: hidden;
    box-shadow: 0 9px 32px #4133141a;
    container-type: size;
}
header {
    padding: 24px 5px 18px;
}
header div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
}
h2 {
    font-size: 22px;
    line-height: 1.3;
    font-weight: 700;
}
span {
    white-space: nowrap;
    color: #c7c8c0;
    font-size: 15px;
}
strong {
    color: #ffcb6c;
    font-size: 17px;
    font-weight: 700;
}
progress {
    display: block;
    appearance: none;
    width: 100%;
    height: 5px;
    margin-top: 14px;
    border: none;
    border-radius: 3px;
    background: #454641;
    overflow: hidden;
}
progress::-webkit-progress-bar {
    background: transparent;
}
progress::-webkit-progress-value {
    background: #ffcb6c;
    border-radius: 3px;
}
progress::-moz-progress-bar {
    background: #ffcb6c;
}
.member-wrapper :deep(.primary),
.member-wrapper :deep(.secondary) {
    font: inherit;
    font-size: 17px;
    font-weight: 700;
    line-height: 1.2;
    cursor: pointer;
    border-radius: 30px;
    border: 1px solid transparent;
    width: 100%;
    min-height: 48px;
    padding: 10px;
    background: #ffcb6c;
    color: #282315;
}
.member-wrapper :deep(.secondary) {
    background: none;
    border-color: #ffffff47;
    color: white;
    font-weight: 500;
}
.member-wrapper :deep(button:disabled) {
    cursor: default;
}
.member-wrapper :deep(.primary:not(:disabled):hover) {
    background: #ffdb96;
}
.member-wrapper :deep(.secondary:enabled:hover) {
    background: #ffffff13;
}
@media (max-width: 890px), (max-height: 680px) {
    .member-wrapper {
        border-radius: 19px;
        padding: 0 14px 8px;
    }
    header {
        padding: 14px 2px 12px;
    }
    h2 {
        font-size: 18px;
    }
    progress {
        margin-top: 9px;
        height: 4px;
    }
    .member-wrapper :deep(.primary),
    .member-wrapper :deep(.secondary) {
        font-size: 15px;
        min-height: 40px;
    }
}
@container (max-width: 240px) {
    h2:lang(en) {
        font-size: clamp(14px, 7.5cqw, 18px);
    }
}
@container (max-width: 200px) {
    h2 {
        font-size: 15px;
    }
    header span,
    header strong {
        font-size: 13px;
    }
}
</style>
