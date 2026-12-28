<script setup lang="ts">
import { memberLabel, NAMES, seatNumber } from '@/components/types';
import { useSceneStore } from '@/stores/scene';
import { messages } from '@/i18n';

defineProps<{ disabled: boolean }>();
const store = useSceneStore();
</script>

<template>
    <div class="members">
        <button
            v-for="name in NAMES"
            :key="name"
            class="member-item"
            :data-name="name"
            :disabled="disabled || store.seats.includes(name)"
            @click="store.startFindSeat(name)"
        >
            <img :src="'./profile/' + name + '.svg'" alt="" />
            <span>{{ memberLabel(name) }}</span>
            <small v-if="store.seats.includes(name)" class="complete">
                <svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7" /></svg>
                {{ messages.seat(seatNumber(store.seats.indexOf(name))) }}
            </small>
            <small v-else class="draw">
                <span>{{ messages.draw }}</span>
                <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg>
            </small>
        </button>
    </div>
</template>

<style scoped>
.members {
    display: grid;
    grid-auto-rows: minmax(49px, 1fr);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #555650 transparent;
    overscroll-behavior: contain;
    flex: 1;
}
.member-item {
    background: none;
    color: #fff;
    border: 0;
    border-top: 1px solid #ffffff15;
    display: flex;
    gap: 12px;
    align-items: center;
    cursor: pointer;
    font: inherit;
    padding: 0 6px;
}
.member-item:focus-visible {
    outline-offset: -2px;
}
.member-item:disabled {
    cursor: default;
    color: #a7a7a3;
}
.member-item:disabled img {
    opacity: 0.65;
}
.member-item > span {
    font-size: 17px;
    font-weight: 500;
}
.member-item img {
    width: clamp(34px, 4.2vh, 46px);
    height: auto;
}
small {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 5px 6px 5px 11px;
    border-radius: 24px;
    color: #ffce75;
    background: #ffce7512;
    font-size: 13px;
    line-height: 1.4;
    white-space: nowrap;
}
small span {
    font-weight: 500;
}
.complete {
    color: #a5d6bb;
    background: none;
    padding-right: 10px;
    gap: 6px;
}
svg {
    width: 16px;
    height: 16px;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
}
.member-item:enabled:is(:hover, :focus-visible) .draw {
    background: #ffcb6c;
    color: #31270d;
}
@media (max-width: 760px) and (orientation: portrait) {
    .members {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-auto-rows: minmax(41px, 1fr);
        column-gap: 14px;
    }
}
@media (max-width: 890px), (max-height: 520px) {
    .member-item {
        padding: 0 2px;
        gap: 7px;
    }
    .member-item > span {
        font-size: 15px;
    }
    .draw {
        padding: 4px;
    }
    .draw span {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }
    .complete {
        padding: 0;
        gap: 0;
        font-size: 12px;
    }
    .member-item img {
        width: 32px;
    }
}
@media (max-width: 370px) {
    .complete svg {
        display: none;
    }
    .member-item img {
        width: 26px;
    }
    .member-item > span {
        font-size: 13px;
    }
}
</style>
