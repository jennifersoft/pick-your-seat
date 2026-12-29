import { OrthographicCamera, type Scene, type WebGLRenderer } from 'three';

const width = 2400;
const height = 1800;

function sheet() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    return ctx;
}

export function renderGroupPhoto(renderer: WebGLRenderer, scene: Scene, year: number) {
    const camera = new OrthographicCamera(-9.3, 9.3, 6.975, -6.975, 0.1, 90);
    camera.position.set(18, 19.3, 18);
    camera.lookAt(0, 1.3, 0);

    // Keep the multisampled WebGL buffer small on phones. Copy each quadrant
    // immediately, before the browser discards its drawing buffer.
    const room = sheet();
    const w = width / 2;
    const h = height / 2;
    renderer.setDrawingBufferSize(w, h, 1);
    for (const y of [0, h]) {
        for (const x of [0, w]) {
            camera.setViewOffset(width, height, x, y, w, h);
            renderer.render(scene, camera);
            room.drawImage(renderer.domElement, x, y);
        }
    }
    if (renderer.getContext().isContextLost()) throw new Error('WebGL context lost');

    const photo = sheet();
    const paper = photo.createRadialGradient(1200, 760, 340, 1200, 760, 1550);
    paper.addColorStop(0, '#fffcf6');
    paper.addColorStop(1, '#eeeae0');
    photo.fillStyle = paper;
    photo.fillRect(0, 0, width, height);
    photo.save();
    photo.shadowColor = '#45280933';
    photo.shadowBlur = 46;
    photo.shadowOffsetY = 28;
    photo.drawImage(room.canvas, 0, 0);
    photo.restore();
    room.canvas.width = 0;

    photo.fillStyle = '#292b26';
    photo.font = '700 68px "Seat Sans", system-ui, sans-serif';
    photo.fillText(String(year), 96, 136);
    photo.font = '700 30px "Seat Sans", system-ui, sans-serif';
    photo.fillText('R&D CENTER   3F', 100, 186);
    photo.textAlign = 'right';
    photo.fillText('JENNIFERSOFT', width - 100, height - 92);
    return photo.canvas;
}
