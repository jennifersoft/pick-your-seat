<template>
    <div class="seats-n-loads" ref="seatsLoadsRef">
        <div class="left seats">
            <OfficeSeat :name="seats[0] ?? null" :direction="'bottom'" />
            <OfficeSeat :name="seats[1] ?? null" :direction="'bottom'" />
            <OfficeSeat :name="seats[2] ?? null" :direction="'top'" />
            <OfficeSeat :name="seats[3] ?? null" :direction="'bottom'" />
            <OfficeSeat :name="seats[4] ?? null" :direction="'top'" />
            <OfficeSeat :name="seats[5] ?? null" :direction="'bottom'" />
        </div>
        <div class="roads">
            <ExitSign />
            <canvas ref="canvasRef" />
            <OfficeSeat
                :name="seats[12] ?? null"
                :direction="'bottom'"
                style="position: absolute; bottom: 140px; left: 220px; transform: translateX(-50%)"
            />

            <animate-move
                class="character-animation"
                v-if="currentPlayerNameOrNull && playerStep === MemberStep.Finding"
                :width="58"
                :height="110"
                :name="currentPlayerNameOrNull"
                :action="computedAction"
                :style="position"
            />
        </div>
        <div class="right seats">
            <OfficeSeat :name="seats[6] ?? null" :direction="'top'" />
            <OfficeSeat :name="seats[7] ?? null" :direction="'bottom'" />
            <OfficeSeat :name="seats[8] ?? null" :direction="'top'" />
            <OfficeSeat :name="seats[9] ?? null" :direction="'bottom'" />
            <OfficeSeat :name="seats[10] ?? null" :direction="'top'" />
            <OfficeSeat :name="seats[11] ?? null" :direction="'bottom'" />
        </div>
    </div>
</template>

<script setup lang="ts">
import ExitSign from '@/components/ExitSign.vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ANI_STEP, useSceneStore } from '@/stores/scene';
import { storeToRefs } from 'pinia';
import { MEMBER_ACTION, MemberStep } from '@/components/types';
import OfficeSeat from '@/components/OfficeSeat.vue';
import AnimateMove from '@/components/AnimateMove.vue';

const props = defineProps<{ snapshot: boolean }>();
const sceneStore = useSceneStore();
const { seatDown } = sceneStore;
const {
    currentPlayerNameOrNull,
    goingSeatIndex,
    playerStep,
    seats,
    currentPlayerPosition,
    aniStep
} = storeToRefs(sceneStore);

const startXOnPillRoad = 100;
const startYOnPillRoad = 70;
const heightOnPillRoad = 560;
const widthOnPillRoad = 240;
const radiusOnPillRoad = 30;
const moveVelocity = 100;
const roadWidth = 16;
const heightPerSeat = 100;
const canvasRef = ref<HTMLCanvasElement | null>(null);
const seatsLoadsRef = ref<HTMLElement | null>(null);
let drawTimer: number;
let observer: ResizeObserver | undefined;

const computedAction = computed(() => {
    if (aniStep.value === ANI_STEP.APPEAR) return MEMBER_ACTION.STRAIGHT;
    else if (aniStep.value === ANI_STEP.ROTATION_RIGHT || aniStep.value === ANI_STEP.MOVE_RIGHT)
        return MEMBER_ACTION.RIGHT;
    else if (aniStep.value === ANI_STEP.ROTATION_LEFT || aniStep.value === ANI_STEP.MOVE_LEFT)
        return MEMBER_ACTION.LEFT;
    else if (aniStep.value === ANI_STEP.ROTATION_DOWN) return MEMBER_ACTION.STRAIGHT;
    else if (
        aniStep.value === ANI_STEP.ROTATION_UP ||
        aniStep.value === ANI_STEP.MOVE_UP_TO_SPECIAL_SEAT
    )
        return MEMBER_ACTION.BACK;
    else return MEMBER_ACTION.STANDING;
});

const seatsYPosition = [
    startYOnPillRoad + radiusOnPillRoad + 10,
    startYOnPillRoad + radiusOnPillRoad + heightPerSeat + 10,
    startYOnPillRoad + radiusOnPillRoad + heightPerSeat * 2 + 10,
    startYOnPillRoad + radiusOnPillRoad + heightPerSeat * 3 + 10,
    startYOnPillRoad + radiusOnPillRoad + heightPerSeat * 4 + 10,
    startYOnPillRoad + radiusOnPillRoad + heightPerSeat * 5 + 10
];
const width = 440;

const canvasDraw = () => {
    const ctx = canvasRef.value?.getContext('2d');
    if (!ctx) return;

    const path = new Path2D();

    path.moveTo(startXOnPillRoad + widthOnPillRoad * 0.5, 0);
    path.lineTo(startXOnPillRoad + widthOnPillRoad * 0.5, startYOnPillRoad);
    path.roundRect(
        startXOnPillRoad,
        startYOnPillRoad,
        widthOnPillRoad,
        heightOnPillRoad,
        radiusOnPillRoad
    );
    seatsYPosition.forEach((y: number) => {
        path.moveTo(100, y);
        path.lineTo(0, y);

        path.moveTo(width - 100, y);
        path.lineTo(width, y);
    });
    path.moveTo(width * 0.5, startYOnPillRoad + heightOnPillRoad);
    path.lineTo(width * 0.5, startYOnPillRoad + heightOnPillRoad - 120);

    ctx.lineWidth = roadWidth;
    ctx.strokeStyle = '#E5C47A';
    ctx.stroke(path);
};

onMounted(() => {
    const canvasEl = canvasRef.value;
    if (!canvasEl) return;
    const devicePixelRatio = window.devicePixelRatio ?? 1;
    canvasEl.width = devicePixelRatio * canvasEl.clientWidth;
    canvasEl.height = devicePixelRatio * canvasEl.clientHeight;

    canvasEl.getContext('2d')?.scale(devicePixelRatio, devicePixelRatio);
    canvasDraw();
    const board = seatsLoadsRef.value;
    if (props.snapshot || !board?.parentElement) return;
    observer = new ResizeObserver(([entry]) => {
        if (!entry) return;
        const { width, height } = entry.contentRect;
        board.style.transform =
            'scale(' + Math.min(width / board.offsetWidth, height / board.offsetHeight, 1) + ')';
    });
    observer.observe(board.parentElement);
    drawTimer = window.setInterval(() => {
        if (playerStep.value === MemberStep.Finding) move(0.1);
    }, 100);
});

onUnmounted(() => {
    observer?.disconnect();
    window.clearInterval(drawTimer);
});

const move = (tpf: number) => {
    const moveDistance = moveVelocity * tpf;
    if (aniStep.value === ANI_STEP.APPEAR) {
        currentPlayerPosition.value.y += moveVelocity * tpf;
        if (startYOnPillRoad <= currentPlayerPosition.value.y) {
            aniStep.value = ANI_STEP.ROTATION_RIGHT;
            currentPlayerPosition.value.y = startYOnPillRoad;
        }
    } else if (aniStep.value === ANI_STEP.ROTATION_RIGHT) {
        currentPlayerPosition.value.x += moveDistance;
        if (startXOnPillRoad + widthOnPillRoad <= currentPlayerPosition.value.x) {
            aniStep.value = ANI_STEP.ROTATION_DOWN;
            currentPlayerPosition.value.x = startXOnPillRoad + widthOnPillRoad;
        }
    } else if (aniStep.value === ANI_STEP.ROTATION_DOWN) {
        currentPlayerPosition.value.y += moveDistance;
        if (currentPlayerPosition.value.y >= startYOnPillRoad + heightOnPillRoad) {
            aniStep.value = ANI_STEP.ROTATION_LEFT;
            currentPlayerPosition.value.y = startYOnPillRoad + heightOnPillRoad;
        }

        if (6 <= goingSeatIndex.value && goingSeatIndex.value < 12) {
            const seatY = seatsYPosition[goingSeatIndex.value - 6];
            if (seatY !== undefined && seatY <= currentPlayerPosition.value.y) {
                currentPlayerPosition.value.y = seatY;
                aniStep.value = ANI_STEP.MOVE_RIGHT;
            }
        }
    } else if (aniStep.value === ANI_STEP.ROTATION_LEFT) {
        currentPlayerPosition.value.x -= moveDistance;

        if (goingSeatIndex.value === 12) {
            if (currentPlayerPosition.value.x <= width * 0.5) {
                currentPlayerPosition.value.x = width * 0.5;
                aniStep.value = ANI_STEP.MOVE_UP_TO_SPECIAL_SEAT;
            }
        }

        if (startXOnPillRoad >= currentPlayerPosition.value.x) {
            aniStep.value = ANI_STEP.ROTATION_UP;
            currentPlayerPosition.value.x = startXOnPillRoad;
        }
    } else if (aniStep.value === ANI_STEP.ROTATION_UP) {
        currentPlayerPosition.value.y -= moveDistance;
        if (startYOnPillRoad >= currentPlayerPosition.value.y) {
            aniStep.value = ANI_STEP.ROTATION_RIGHT;
            currentPlayerPosition.value.y = startYOnPillRoad;
        }

        if (0 <= goingSeatIndex.value && goingSeatIndex.value < 6) {
            const seatY = seatsYPosition[goingSeatIndex.value];
            if (seatY !== undefined && seatY >= currentPlayerPosition.value.y) {
                currentPlayerPosition.value.y = seatY;
                aniStep.value = ANI_STEP.MOVE_LEFT;
            }
        }
    } else if (aniStep.value === ANI_STEP.MOVE_LEFT) {
        currentPlayerPosition.value.x -= moveDistance;
        if (0 >= currentPlayerPosition.value.x) {
            currentPlayerPosition.value.x = 0;
            aniStep.value = ANI_STEP.STOP;
            seatDown();
        }
    } else if (aniStep.value === ANI_STEP.MOVE_RIGHT) {
        currentPlayerPosition.value.x += moveDistance;
        if (currentPlayerPosition.value.x >= widthOnPillRoad + startXOnPillRoad * 2) {
            currentPlayerPosition.value.x = widthOnPillRoad + startXOnPillRoad * 2;
            aniStep.value = ANI_STEP.STOP;
            seatDown();
        }
    } else if (aniStep.value === ANI_STEP.MOVE_UP_TO_SPECIAL_SEAT) {
        currentPlayerPosition.value.y -= moveDistance;
        if (currentPlayerPosition.value.y <= startYOnPillRoad + heightOnPillRoad - 120) {
            currentPlayerPosition.value.y = startYOnPillRoad + heightOnPillRoad - 120;
            aniStep.value = ANI_STEP.STOP;
            seatDown();
        }
    }
};

const position = computed(() => {
    return {
        left: `${currentPlayerPosition.value.x}px`,
        top: `${currentPlayerPosition.value.y}px`
    };
});

const saveImage = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const element = seatsLoadsRef.value;
    if (!element) return;
    await Promise.all(Array.from(element.querySelectorAll('img'), (img) => img.decode()));
    const canvas = await html2canvas(element, {
        scale: 872 / element.offsetWidth,
        backgroundColor: '#e8cb8b',
        onclone: (_, board) => {
            board.style.transform = 'none';
        }
    });
    const downloadLink = document.createElement('a');
    downloadLink.href = canvas.toDataURL('image/png');
    downloadLink.download = 'jennifer-rnd-seats.png';
    downloadLink.click();
};

defineExpose({ saveImage });
</script>

<style lang="scss" scoped>
.seats-n-loads {
    width: max-content;
    display: flex;
    flex-direction: row;
    padding: 0 56px;
    .seats {
        margin-top: auto;
        display: flex;
        flex-direction: column;
    }
    .roads {
        width: 440px;
        display: flex;
        flex-direction: column;
        align-items: center;

        position: relative;
        canvas {
            margin-top: auto;
            width: 440px;
            height: 648px;
        }

        .character-animation {
            position: absolute;
            z-index: 10;
            transform: translate(-50%, -70%);
        }
    }
}
</style>
