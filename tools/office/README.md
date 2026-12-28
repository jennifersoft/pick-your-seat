# 사무실 조명과 나뭇결

Blender 5.3의 Cycles로 고정 가구 주변의 빛과 그림자를 미리 계산합니다. 게임은 [저장된 이미지](../../src/office/lighting)를 사용하므로 일반적인 개발과 배포에는 Blender가 필요하지 않습니다. 캐릭터와 착석 후 나타나는 개인 장비는 조명 계산에서 제외합니다.

## 다시 만들기

저장소 루트에서 `npm ci` 후 실행합니다. Blender가 PATH에 없다면 `blender`를 실행 파일 경로로 바꾸세요.

```sh
output="$(mktemp -d)"
node tools/office/export.mjs "$output/geometry.json"
blender --background --factory-startup --python-exit-code 1 --python tools/office/bake.py -- "$output"
cp "$output"/*.jpg src/office/lighting/
npm run check
```

- `floor.jpg`와 `desks.jpg`는 같은 위치에서 수직으로 내려다본 바닥과 상판의 조명입니다. `front.jpg`와 `rear.jpg`는 실내에서 바라본 출입문과 뒤편 벽의 조명입니다. `oak.jpg`는 조명과 별도로 생성한 나뭇결입니다.
- 고정 가구나 칸막이를 옮기면 다시 생성하세요. [게임의 사무실](../../src/office/room.ts)은 벽 위에 창문을 그리므로 `bake.py`의 `office()`에서 햇빛이 통과할 창을 따로 만듭니다. 방 크기나 창문·출입문 위치가 바뀌면 이 함수와 `light_maps()`의 카메라 범위도 확인하세요.
