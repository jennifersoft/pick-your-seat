# Blender 캐릭터 제작

게임은 [members.glb](../../src/office/members.glb)에 담긴 멤버별 메시 13개와 공통 뼈대를 사용합니다. 사무실과 멤버 패널은 메시와 애니메이션을 공유하고 각자의 뼈대로 따로 재생합니다. 일반적인 개발과 배포에는 Blender가 필요하지 않습니다.

## 모델과 동작 변경

- 몸, 얼굴, 손, 신발의 형태는 `sculpt.py`, 머리와 안경은 `heads.py`, 옷과 색상은 `clothes.py`에서 정합니다.
- `build.py`는 [제니퍼 로고](https://jennifersoft.com/ko/wp-content/themes/jennifer2019/images/common/jennifer-logo-gnb-white.svg)의 로컬 SVG를 옷 표면에 맞춘 뒤 캐릭터와 함께 내보냅니다.
- `routes.mjs`가 [게임 이동 경로](../../src/office/walk.ts)를 초당 30회 샘플링하고 각 발을 디딜 위치를 계산합니다. `motion.py`는 그에 맞춰 무게 이동, 시선, 옆걸음과 착석 동작을 기록합니다. 경로나 의자 위치가 바뀌면 모델을 다시 생성하세요.
- 코너에서는 디딘 발을 바닥에 고정하고, 들린 발은 몸이 도는 방향을 따라 곡선으로 옮깁니다. 의자 앞에서 옆걸음을 시작하기 직전에도 두 발이 엇갈리지 않도록 디딜 위치를 조정합니다. [보행 테스트](../../src/office/occupant.spec.ts)는 압축한 모델로 13명과 13개 경로를 모두 조합해 양 발목의 좌우 순서를 확인합니다.
- Blender의 `Seat00`부터 `Seat12`는 [좌석 배열](../../src/office/layout.ts)의 인덱스를 따릅니다. 예를 들어 화면의 5번 자리는 `Seat10`, 프린터 앞 7번 자리는 `Seat12`입니다.
- `gait.py`의 `Gait_멤버명`은 두 걸음마다 반복하는 개인별 동작입니다. 첫 프레임을 기준 자세로 두고 게임에서 발을 디디는 박자에 맞춰 기본 경로에 더합니다. 모든 멤버의 직선 이동 속도는 [walk.ts](../../src/office/walk.ts)의 `walkingSpeed`로 통일합니다. 이동 시간은 경로 길이와 회전 구간에 따라 달라집니다. 속도를 변경하면 발을 디디는 시점도 바뀌므로 모델을 다시 생성하세요.
- `greetings.py`의 `Greet_멤버명`은 멤버 패널에서 3.6초마다 반복하는 인사입니다.
- `confirm.py`에서 당첨 리액션을 함께 만듭니다. 카드 확인 후 멤버 패널의 `Confirm_멤버명`과 사무실의 `Seated_멤버명`(높은 책상은 `Seated_멤버명High`)을 같은 박자로 1.8초 동안 한 번 재생합니다. 착석 버전은 발과 골반을 고정하고 책상 높이에 맞춰 손을 키보드에서 들어 올렸다가 내려놓습니다. Potato의 점프는 의자에 앉아 상체를 펴며 두 팔을 드는 동작으로 바뀝니다. 재생 중에도 다음 멤버나 결과 보기로 바로 넘어갈 수 있습니다. 동작 줄이기를 설정하면 당첨 동작을 생략합니다.
- `desk.py`의 `Typing`(타이핑), `Reading`(단일 화면 확인), `DualReading`(양쪽 화면 확인)은 모두 `Desk`의 첫 프레임과 같은 착석 자세에서 시작하고 끝납니다. 프린터 앞 7번 책상에서는 각 동작 이름 뒤에 `High`가 붙은 버전을 씁니다.
- `devices.py`는 분리형 키보드(`SplitTyping`), 키보드 오른쪽의 트랙패드(`Trackpad`), 트랙볼(`Trackball`)에 손끝을 맞춥니다. `routes.mjs`가 [layout.ts](../../src/office/layout.ts)의 `inputTargets`와 의자 간격을 Blender에 전달합니다. 장비 위치나 높이가 바뀌면 모델을 다시 생성하세요.
- [occupant.ts](../../src/office/occupant.ts)는 [멤버별 데스크 설정](../../src/office/deskProfiles.ts)에 따라 업무 동작을 고르고, 5~8회마다 `stretch.py`의 기지개(`Stretch`)나 어깨 풀기(`ShoulderRoll`)를 넣습니다. 키보드가 없는 Ryan은 화면 확인과 어깨 풀기만 합니다. 사무실 둘러보기의 David도 같은 방식으로 움직입니다. 결과 보기로 넘어가거나 동작 줄이기를 켜면 업무 동작이 멈춥니다.
- `desk.py`의 `Welcome`과 `WelcomeHigh`는 앉은 채로 오른손을 흔드는 동작입니다. [welcome.ts](../../src/office/welcome.ts)가 새 멤버의 이동 경로를 보고 반응할 사람과 시점을 정합니다. 가까운 한두 명이 지나가는 멤버 쪽으로 고개를 돌리고, 그중 최대 한 명이 손을 흔듭니다. [occupant.ts](../../src/office/occupant.ts)는 지나가는 멤버나 방금 앉은 이웃을 따라 시선을 옮깁니다. 손을 들어 인사할 때는 손목에서 상대까지의 방향을 구해 아래팔과 손목을 함께 돌립니다. 기존 손의 궤적을 유지하면서 회전은 최대 60°로 제한합니다.
- `finale.py`의 엔딩 인사는 전체 시점 카메라를 바라보며 2.6초 동안 손을 흔드는 동작입니다. 카메라 쪽을 향한 좌석은 왼손을 들고(`Finale`), 등진 좌석은 오른쪽 어깨 너머로 돌아보며 팔꿈치를 낮추고 오른손을 세워 흔듭니다(`FinaleTurn`). 프린터 앞 7번 자리는 높은 책상에 맞춘 `FinaleTurnHigh`를 사용합니다. 단체사진에서 손이 얼굴 옆으로 가장 멀리 펼쳐지는 시점은 1.3초(30fps 기준 39프레임)입니다.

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
