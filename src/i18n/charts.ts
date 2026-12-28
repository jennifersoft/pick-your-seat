import type { Locale } from '@/i18n';

const ko = {
    heading: '모두 자리를 찾으셨네요.',
    viewLabel: '좌석 배치도 종류',
    formats: {
        shared: { label: '공유용', hint: '출입문 위쪽 · 872 × 672 px' },
        entrance: { label: '입구 안내용', hint: '출입문 아래쪽 · A4 가로' }
    },
    preview: '좌석 배치도 미리보기',
    download: '이미지 내려받기',
    print: '인쇄',
    error: '좌석표를 만들지 못했어요.',
    restart: '게임 다시하기',
    labels: {
        title: 'R&D 좌석 배치도',
        door: '출입문',
        table: '회의 테이블',
        water: '생수대',
        printer: '프린터',
        location: '현재 위치'
    }
};

export const chartMessages = {
    ko,
    en: {
        heading: 'Everyone has a seat!',
        viewLabel: 'Seating chart type',
        formats: {
            shared: { label: 'For sharing', hint: 'Entrance at the top · 872 × 672 px' },
            entrance: { label: 'Entrance sign', hint: 'Entrance at the bottom · A4 landscape' }
        },
        preview: 'Seating chart preview',
        download: 'Download PNG',
        print: 'Print',
        error: 'Couldn’t create the seating chart.',
        restart: 'Play again',
        labels: {
            title: 'R&D Seating Chart',
            door: 'Entrance',
            table: 'Meeting table',
            water: 'Water cooler',
            printer: 'Printer',
            location: 'You are here'
        }
    }
} satisfies Record<Locale, typeof ko>;
