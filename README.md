# pick-your-seat

매해 연초에 제니퍼소프트 3층 R&D는 자리를 새로 뽑아 1년 동안 사용합니다.

이 게임은 그때 사용하기 위해 만든 3D 자리 뽑기 게임입니다. 고도화를 위해 Blender로 제작한 리소스([캐릭터](tools/characters/README.md), [사무실 조명·의자](tools/office/README.md))를 사용했습니다.

- **최신 버전**: https://jennifersoft.github.io/pick-your-seat/ ([English](https://jennifersoft.github.io/pick-your-seat/?lang=en) · [3D 사무실 둘러보기](https://jennifersoft.github.io/pick-your-seat/#office))
- **이전 버전**: https://kaidu1982.github.io/pick-your-seat/

![제니퍼소프트 3층 R&D 3D 사무실](public/og-office.jpg)

## 로컬 실행

Node.js 26과 npm 11을 사용합니다. nvm을 사용한다면 프로젝트 루트에서 `nvm install`로 `.nvmrc`에 지정된 버전을 선택합니다.

```sh
npm ci
npm run dev
```

Vite가 출력한 주소에서 `/pick-your-seat/` 경로를 엽니다.

## 사용된 음악

- [자리 이동 시 배경음악](https://pixabay.com/ko/music/search/%ec%96%b4%eb%a6%b0%ec%9d%b4%eb%93%a4/)
- [게임 종료](https://freesound.org/people/dersuperanton/sounds/435877/)
- [카드 등장](https://freesound.org/people/el_boss/sounds/571574/)
