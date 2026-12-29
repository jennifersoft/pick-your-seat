# 사무실 조명과 가구

Blender 5.3의 Cycles로 고정 가구 주변의 빛과 그림자를 미리 계산합니다. 게임은 [저장된 이미지](../../src/office/lighting)를 사용하므로 일반적인 개발과 배포에는 Blender가 필요하지 않습니다. 캐릭터와 착석 후 나타나는 개인 장비는 조명 계산에서 제외합니다.

## 시작 화면의 빈 사무실

사무실 모습이 바뀌면 프로젝트 루트에서 아래 명령으로 [시작 화면 이미지](../../src/assets/intro/office.webp)를 갱신합니다. Playwright의 Chromium으로 빌드된 사무실 둘러보기 화면을 열어 좌석 번호와 배경, 그림자 효과를 제외한 1790×1540 WebP를 저장합니다. 3D 화면과 위치가 일치하도록 가장자리의 투명한 여백도 유지합니다.

```sh
npm run build
node tools/office/intro-poster.mjs
```

## 조명과 나뭇결 다시 만들기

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

## 개인 좌석 의자

[chair.py](chair.py)는 Blender 5.3에서 의자와 두 종류의 직물 텍스처를 만듭니다. 아래 명령으로 편집용 원본과 게임용 파일을 함께 생성합니다.

```sh
output="$(mktemp -d)"
blender --background --factory-startup --python-exit-code 1 --python tools/office/chair.py -- "$output"
npx --yes gltfpack@1.3.0 -i "$output/chair.glb" -o src/office/chair.glb \
    -cc -kn -ce ext -vpf -vtf -kv
cp "$output"/chair-*.png src/office/
npm run check
```

출력 폴더의 `chair.blend`에는 패브릭과 메쉬 이미지가 내장되어 있습니다. Blender의 재질 미리보기에서 직조 무늬를 확인하고 타임라인을 재생하면 26프레임에 쿠션이 눌리고 63~80프레임에 등받이가 뒤로 기울어집니다.

[게임](../../src/office/chairs.ts)에서는 13개 좌석이 프레임·쿠션·등받이·메쉬·헤드레스트 다섯 부품을 공유합니다. 각 캐릭터의 골반 높이로 쿠션의 `Weight` 셰이프 키를 조절합니다. 착석이 안정되면 쿠션 중앙이 약 27mm 내려갑니다. 머리와 골반 사이의 기울기에 따라 등받이와 헤드레스트가 `Recline` 축을 중심으로 최대 약 6.3도 움직이고 팔걸이와 바퀴는 고정됩니다.
