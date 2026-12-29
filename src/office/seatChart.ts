import { memberLabel, seatNumber, type MemberName } from '@/components/types';
import type { Locale } from '@/i18n';
import { chartMessages } from '@/i18n/charts';
import { seats } from './layout';

export type ChartView = 'shared' | 'entrance';

// Keep the export self-contained. A game may outlive the deployment it started on.
export function createSeatChart(
    assignments: readonly (MemberName | null)[],
    view: ChartView = 'shared',
    language: Locale = 'ko'
) {
    const entrance = view === 'entrance';
    const { labels } = chartMessages[language];
    const english = language === 'en';
    // A4 landscape at 300 pixels per inch when printed to fit.
    const { width, height, scale, top, bottom, firstRow, rowStep, printerSeat } = entrance
        ? {
              width: 877,
              height: 620,
              scale: 4,
              top: 86,
              bottom: 572,
              firstRow: 519,
              rowStep: 76,
              printerSeat: 246
          }
        : {
              width: 872,
              height: 672,
              scale: 1,
              top: 102,
              bottom: 640,
              firstRow: 170,
              rowStep: 80,
              printerSeat: 452
          };
    const center = width / 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('좌석표용 캔버스를 열 수 없습니다.');
    ctx.scale(scale, scale);

    const ink = '#242823';
    const paper = '#fffefa';
    const gold = '#ffcb6c';
    const box = (x: number, y: number, w: number, h: number, radius: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.fill();
    };
    const text = (value: string, x: number, y: number, size: number, color = ink) => {
        ctx.font = `700 ${size}px "Seat Sans", system-ui, sans-serif`;
        ctx.fillStyle = color;
        ctx.fillText(value, x, y);
    };
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    box(0, 0, width, height, 0, entrance ? '#ffffff' : paper);
    box(32, 26, 54, 40, 10, ink);
    text('3F', 59, 47, 23, gold);
    ctx.textAlign = 'left';
    text(labels.title, 100, 47, 30);
    ctx.textAlign = 'right';
    text('JENNIFERSOFT', width - 32, 47, 17, '#697169');
    ctx.textAlign = 'center';

    // A visitor facing the back of the TV looks along +Z. Turn the floor plan
    // half a turn, keeping the signs, seat numbers and names upright.
    const direction = entrance ? -1 : 1;
    box(32, top, width - 64, bottom - top, 14, '#525950');
    box(36, top + 4, width - 72, bottom - top - 8, 10, '#f2f1ea');
    const doorX = center - direction * 118;
    const doorY = entrance ? bottom - 2 : top + 2;
    const doorWidth = english ? 136 : 112;
    box(doorX - doorWidth / 2, doorY - 19, doorWidth, 38, 19, ink);
    text(`${entrance ? '↑' : '↓'}  ${labels.door}`, doorX, doorY + 1, 19, paper);
    const windowStep = (bottom - top - 22) / 4;
    for (const x of [30, width - 38]) {
        for (let i = 0; i < 4; i++)
            box(x, top + 26 + i * windowStep, 8, windowStep - 29, 3, '#a9c8cf');
    }

    const tableY = entrance ? 304 : 158;
    const chairStep = entrance ? 27 : 38;
    const tableHeight = chairStep * 5 + 10;
    for (const x of [center - 83, center + 47]) {
        for (let i = 0; i < 5; i++)
            box(x, tableY + 10 + i * chairStep, 36, chairStep - 10, 8, '#d5d6cd');
    }
    box(center - 66, tableY, 132, tableHeight, 18, '#e8d7b7');
    text(labels.table, center, tableY + tableHeight / 2, english ? 17 : 19, '#69583e');
    if (entrance) {
        const waterWidth = english ? 130 : 102;
        box(center - 53 - waterWidth / 2, 105, waterWidth, 34, 8, '#dbe8e9');
        text(labels.water, center - 53, 123, 17, '#365762');
        box(center - 69, 155, 138, 36, 8, '#dee0d8');
        text(labels.printer, center, 174, 17, '#525950');
        box(center - 60, 463, 120, 27, 6, ink);
        text('TV', center, 477, 16, paper);
        const markerX = center - (english ? 79 : 59);
        box(markerX, 509, 24, 24, 12, '#be3824');
        box(markerX + 7, 516, 10, 10, 5, paper);
        text(labels.location, center + 15, 522, 21, '#ae301d');
    } else {
        box(center - 72, 571, 144, 41, 8, '#dbe8e9');
        text(labels.water, center, 592, 18, '#44626a');
    }

    // Place each name by physical seat, independent of its display number.
    for (const { id, chair } of seats) {
        const name = assignments[id];
        if (!name) throw new Error(`${seatNumber(id)}번 좌석이 비어 있습니다.`);
        const x = center + direction * Math.sign(chair[0]) * 256;
        const y = chair[0] === 0 ? printerSeat : firstRow + direction * (id % 6) * rowStep;
        box(x - 109, y - 27, 218, 58, 12, '#ddded5');
        box(x - 109, y - 28, 218, 56, 12, '#ffffff');
        box(x - 99, y - 18, 44, 36, 8, gold);
        text(seatNumber(id), x - 77, y + 1, 20);
        text(memberLabel(name), x + 22, y + 1, entrance ? 31 : 27);
    }

    const png = canvas.toDataURL('image/png');
    canvas.width = 0; // Release the print-sized canvas while the game is still open.
    if (png === 'data:,') throw new Error('좌석표 이미지를 만들 수 없습니다.');
    return png;
}
