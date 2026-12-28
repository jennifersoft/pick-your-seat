# Blender 캐릭터 제작

게임은 [members.glb](../../src/office/members.glb)에 담긴 멤버별 메시 13개와 공통 뼈대를 사용합니다. 사무실과 멤버 패널은 메시와 애니메이션을 공유하고 각자의 뼈대로 따로 재생합니다. 일반적인 개발과 배포에는 Blender가 필요하지 않습니다.

## 모델과 동작 변경

- 몸, 얼굴, 손, 신발의 형태는 `sculpt.py`, 머리와 안경은 `heads.py`, 옷과 색상은 `clothes.py`에서 정합니다.
- `build.py`는 [제니퍼 로고](https://jennifersoft.com/ko/wp-content/themes/jennifer2019/images/common/jennifer-logo-gnb-white.svg)의 로컬 SVG를 옷 표면에 맞춘 뒤 캐릭터와 함께 내보냅니다.
- `routes.mjs`가 [게임 이동 경로](../../src/office/walk.ts)를 초당 30회 샘플링하고 각 발을 디딜 위치를 계산합니다. `motion.py`는 그에 맞춰 무게 이동, 시선, 옆걸음과 착석 동작을 기록합니다. 경로나 의자 위치가 바뀌면 모델을 다시 생성하세요.
- Blender의 `Seat00`부터 `Seat12`는 [좌석 배열](../../src/office/layout.ts)의 인덱스를 따릅니다. 예를 들어 화면의 5번 자리는 `Seat10`, 프린터 앞 7번 자리는 `Seat12`입니다.
- `gait.py`의 `Gait_멤버명`은 두 걸음마다 반복하는 개인별 동작입니다. 첫 프레임을 기준 자세로 두고 게임에서 발을 디디는 박자에 맞춰 기본 경로에 더합니다. 모든 멤버의 직선 이동 속도는 [walk.ts](../../src/office/walk.ts)의 `walkingSpeed`로 통일합니다. 이동 시간은 경로 길이와 회전 구간에 따라 달라집니다. 속도를 변경하면 발을 디디는 시점도 바뀌므로 모델을 다시 생성하세요.
- `greetings.py`의 `Greet_멤버명`은 멤버 패널에서 3.6초마다 반복하는 인사입니다.
- `confirm.py`의 `Confirm_멤버명`은 카드 확인 후 멤버 패널에서 한 번 재생하는 1.8초짜리 당첨 리액션입니다. 양손과 손가락, 눈썹, 미소를 함께 움직이며 처음과 끝은 같은 대기 자세입니다. 재생 중에도 다음 멤버나 결과 보기로 바로 넘어갈 수 있습니다. 동작 줄이기를 설정하면 대기 자세만 표시합니다.
- `desk.py`의 `Typing`(타이핑), `Reading`(화면 확인), `Desk`(두 동작을 이어서 수행)는 같은 착석 자세에서 시작하고 끝납니다. 프린터 앞 높은 책상에서는 이름 뒤에 `High`가 붙은 동작을 씁니다. 게임에서는 멤버별로 다른 속도와 간격으로 반복하다가 결과 보기에서 멈춥니다. 둘러보기에서는 `Desk`만 한 번 재생합니다. 동작 줄이기를 설정하면 인사는 정지 자세로 보이고 착석 후 동작은 생략합니다.
- `desk.py`의 `Welcome`과 `WelcomeHigh`는 앉은 채로 오른손을 흔드는 동작입니다. [welcome.ts](../../src/office/welcome.ts)가 새 멤버의 이동 경로를 보고 반응할 사람과 시점을 정합니다. 가까운 한두 명이 지나가는 멤버 쪽으로 고개를 돌리고, 그중 최대 한 명이 손을 흔듭니다. 시선은 [occupant.ts](../../src/office/occupant.ts)에서 이동 중인 멤버의 위치에 맞춰 조절합니다.

## 다시 만들기

저장소 루트에서 `npm ci` 후 실행합니다. Blender 5.3과 gltfpack 1.3.0을 사용했습니다. Blender 실행 파일이 PATH에 없다면 아래의 `blender`를 실행 파일 경로로 바꾸세요.

```sh
output="$(mktemp -d)"
node tools/characters/routes.mjs "$output/routes.json"
CHARACTER_ROUTES="$output/routes.json" blender -b --factory-startup --python-exit-code 1 \
    -P tools/characters/build.py -- "$output"
npx --yes gltfpack@1.3.0 -i "$output/members.glb" -o src/office/members.glb \
    -cc -kn -ce ext -vpf -si 0.35 -se 0.003 -sv -slb
npm run check
```

편집용 `members.blend`는 임시 출력 폴더에 생성됩니다. 처음에는 David만 보입니다. 아웃라이너에서 David를 숨기고 확인할 멤버를 표시한 뒤 Rig의 액션을 선택하세요. 최종 GLB는 옷의 글자 윤곽과 노드 이름을 유지한 채 압축하며 Vite가 파일명에 해시를 붙여 배포합니다.
