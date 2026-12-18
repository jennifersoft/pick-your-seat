<template>
    <div class="intro">
        <div class="contents">
            <div class="message">
                <div>3층 R&D에 오신 것을 환영합니다.</div>
                <div>자리 뽑기를 할 시간이 되었군요.</div>
                <div>이번엔 어떤 자리에 앉게 될까요?</div>
            </div>

            <button class="round-button" @click="startGame()">
                <span>시작하기</span> <small>3D</small>
            </button>
            <div class="extra">
                <a href="#office">3D 사무실 둘러보기 <span aria-hidden="true">↗</span></a>
                <button @click="startGame('2d')">2D로 시작</button>
            </div>
        </div>
        <img src="/etc/flower.svg" style="position: absolute; bottom: 10%; left: 150px" />
        <img src="/etc/lego.svg" style="position: absolute; top: 8%; left: 350px" />
        <img src="/etc/lamp.svg" style="position: absolute; top: 40%; right: 50px" />
        <img src="/etc/keyboard.svg" style="position: absolute; bottom: 10%; left: 55%" />
    </div>
</template>
<script setup lang="ts">
import { useSceneStore } from '@/stores/scene';
const { startGame } = useSceneStore();
</script>
<style lang="scss" scoped>
.intro {
    background: #000000;
    width: 100%;
    height: 100%;
    position: relative;
    > img {
        pointer-events: none;
        @media (max-width: 840px), (max-height: 590px) {
            display: none;
        }
    }
    > .contents {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);

        .message {
            display: flex;
            flex-direction: column;
            align-items: center;
            div {
                font-weight: 500;
                font-size: 18px;
                color: #ffffff;
                width: fit-content;
            }
            margin-bottom: 56px;
        }

        button {
            font: inherit;
            cursor: pointer;
            background: transparent;
            border: none;
        }
        .extra {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 24px;
            margin-top: 22px;
            font-size: 16px;
            a {
                text-decoration: none;
                color: #f1d59c;
            }
            button {
                color: #ddd;
            }
            :is(a, button):hover {
                text-decoration: underline;
            }
        }
        small {
            border-radius: 6px;
            font-size: 13px;
            font-weight: 700;
            color: #141414;
            background: #f1d59c;
            padding: 2px 5px;
            margin-left: 8px;
        }
        .round-button {
            cursor: pointer;
            margin-top: 12px;
            width: min(380px, 88vw);
            height: 64px;
            border-radius: 48px;
            border: 2px solid #ffffff;
            align-items: center;
            display: flex;
            justify-content: center;
            color: #ffffff;
            font-size: 22px;
            text-align: center;
        }
    }
}
</style>
