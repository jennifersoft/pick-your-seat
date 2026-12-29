import type { Locale } from '@/i18n';

const ko = {
    heading: '모두 자리를 찾으셨네요.',
    viewLabel: '좌석 배치도 종류',
    language: '좌석표 언어',
    languages: { ko: '한국어', en: '영어' },
    formats: {
        shared: { label: '공유용', hint: '출입문 위쪽 · 872 × 672 px' },
        entrance: { label: '입구 안내용', hint: '출입문 아래쪽 · A4 가로' }
    },
    preview: '좌석 배치도 미리보기',
    open: '미리보기',
    close: '미리보기 닫기',
    zoom: '확대',
    fit: '화면에 맞추기',
    download: '이미지 내려받기',
    photo: '단체사진 저장',
    photoError: '단체사진을 저장하지 못했어요. 다시 시도해 주세요.',
    print: '인쇄',
    error: '좌석표를 만들지 못했어요.',
    restart: '게임 다시하기',
    confirmRestart: '이번 좌석 배정이 모두 지워집니다. 게임을 다시 시작할까요?',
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
        language: 'Chart language',
        languages: { ko: 'Korean', en: 'English' },
        formats: {
            shared: { label: 'For sharing', hint: 'Entrance at the top · 872 × 672 px' },
            entrance: { label: 'Entrance sign', hint: 'Entrance at the bottom · A4 landscape' }
        },
        preview: 'Seating chart preview',
        open: 'Preview',
        close: 'Close preview',
        zoom: 'Zoom in',
        fit: 'Fit to screen',
        download: 'Download PNG',
        photo: 'Save group photo',
        photoError: 'Couldn’t save the group photo. Please try again.',
        print: 'Print',
        error: 'Couldn’t create the seating chart.',
        restart: 'Play again',
        confirmRestart: 'Starting over will clear all seat assignments. Play again?',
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
