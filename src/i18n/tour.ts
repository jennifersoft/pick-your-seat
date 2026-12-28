import type { Locale } from '@/i18n';
import type { View } from '@/office/viewer';

const ko = {
    office: '3층 R&D 사무실',
    seats: '자리 번호',
    start: '게임 시작',
    error: '3D 화면을 열 수 없어요.',
    returnHome: '시작 화면으로 돌아가기',
    destination: (number: string) => `${number}번`,
    arrived: 'David 도착',
    walk: '입구에서 걷기',
    walking: '이동 중',
    walkAgain: '다시 걷기',
    clear: '자리 선택 취소',
    views: {
        overview: '전체',
        plan: '평면',
        entrance: '입구',
        window: '창가',
        center: '중앙석',
        rear: '뒤편',
        pantry: '수납장',
        aisle: '복도'
    } satisfies Record<View, string>,
    pan: '두 손가락 또는 오른쪽 버튼으로 이동',
    preview: '번호를 선택해 이동 경로 확인',
    drag: '드래그로 둘러보기',
    wheel: '스크롤로 확대',
    touch: '＋ / − 로 확대·축소'
};

export const tourMessages = {
    ko,
    en: {
        office: 'Third-floor R&D office',
        seats: 'Seats',
        start: 'Start',
        error: 'Couldn’t open the 3D office.',
        returnHome: 'Return to start',
        destination: (number) => `Seat ${number}`,
        arrived: 'David arrived',
        walk: 'Walk from entrance',
        walking: 'Walking…',
        walkAgain: 'Walk again',
        clear: 'Clear seat selection',
        views: {
            overview: 'Overview',
            plan: 'Floor plan',
            entrance: 'Entrance',
            window: 'Windows',
            center: 'Center',
            rear: 'Back',
            pantry: 'Storage',
            aisle: 'Aisle'
        },
        pan: 'Use two fingers or right-drag to pan',
        preview: 'Tap a seat to preview the walk',
        drag: 'Drag to look around',
        wheel: 'Scroll to zoom',
        touch: '+ / − to zoom'
    }
} satisfies Record<Locale, typeof ko>;
