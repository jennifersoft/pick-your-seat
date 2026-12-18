import { memberLabel, seatNumber, type MemberName } from '@/components/types';
import { seats } from './layout';

// Keep the export self-contained. A game may outlive the deployment it started on.
export function createSeatChart(assignments: readonly (MemberName | null)[]) {
    const canvas = document.createElement('canvas');
    canvas.width = 872;
    canvas.height = 672;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('좌석표용 캔버스를 열 수 없습니다.');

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
        ctx.font = `700 ${size}px Pretendard, system-ui, sans-serif`;
        ctx.fillStyle = color;
        ctx.fillText(value, x, y);
    };
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    box(0, 0, canvas.width, canvas.height, 0, paper);
    box(32, 26, 54, 40, 10, ink);
    text('3F', 59, 47, 23, gold);
    ctx.textAlign = 'left';
    text('R&D 좌석 배치도', 100, 47, 30);
    ctx.textAlign = 'right';
    text('JENNIFERSOFT', 840, 47, 17, '#697169');
    ctx.textAlign = 'center';

    // The entrance is above the left aisle, as in the game's overhead view.
    box(32, 102, 808, 538, 14, '#525950');
    box(36, 106, 800, 530, 10, '#f2f1ea');
    box(262, 85, 112, 38, 19, ink);
    text('↓  출입문', 318, 105, 19, paper);
    for (const x of [30, 834]) {
        for (let i = 0; i < 4; i++) box(x, 128 + i * 129, 8, 100, 3, '#a9c8cf');
    }

    for (const x of [353, 483]) {
        for (let i = 0; i < 5; i++) box(x, 168 + i * 38, 36, 28, 8, '#d5d6cd');
    }
    box(370, 158, 132, 200, 18, '#e8d7b7');
    text('회의 테이블', 436, 258, 19, '#69583e');
    box(364, 571, 144, 41, 8, '#dbe8e9');
    text('생수대', 436, 592, 18, '#44626a');

    // Place each name by physical seat, independent of its display number.
    for (const { id, chair } of seats) {
        const name = assignments[id];
        if (!name) throw new Error(`${seatNumber(id)}번 좌석이 비어 있습니다.`);
        const x = 436 + Math.sign(chair[0]) * 256;
        const y = chair[0] === 0 ? 452 : 170 + (id % 6) * 80;
        box(x - 109, y - 27, 218, 58, 12, '#ddded5');
        box(x - 109, y - 28, 218, 56, 12, '#ffffff');
        box(x - 99, y - 18, 44, 36, 8, gold);
        text(seatNumber(id), x - 77, y + 1, 20);
        text(memberLabel(name), x + 22, y + 1, 27);
    }

    return canvas.toDataURL('image/png');
}
