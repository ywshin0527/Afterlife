# 황천역행(黃泉逆行) — 바리, 저승을 거스르다

한국 저승 신화를 무대로 한 쿼터뷰 로그라이크 액션 게임입니다. 버려진 일곱째 왕자 바리가 되어 생명수를 품고 저승을 거꾸로 올라갑니다.
Three.js `WebGPURenderer`로 만들었고, WebGPU가 없는 브라우저에서는 WebGL 2로 자동 전환됩니다.

## 실행

```bash
npm install
npm run dev      # 개발 서버
npm run build    # dist/ 생성
```

`main`에 푸시하면 `.github/workflows/pages.yml`이 GitHub Pages로 배포합니다. 주소 뒤에 `?webgl`을 붙이면 WebGL 2로 강제 실행합니다.

## 게임

- 구역 3개: 삼도천 → 화탕지옥 → 염라전. 보스: 우두나찰, 이무기, 염라대왕
- 무기 3종: 쌍신칼, 청룡언월도, 신궁
- 신 5명의 축복이 공격·특수·질주·부적에 붙고, 방마다 다음 보상을 골라 나아감
- 쓰러지면 나루로 돌아와 모은 넋으로 영구 강화
- 난이도 쉬움·보통·어려움(시작 화면과 일시정지 메뉴). 어려움이 아니면 쓰러질 때마다 받는 피해가 5%씩, 최대 40%까지 줄어듦. 수치는 `src/data.js`의 `DIFF`

| 조작 | 키보드·마우스 | 게임패드 |
| --- | --- | --- |
| 이동 / 조준 | WASD / 마우스 | 왼쪽 / 오른쪽 스틱 |
| 공격 / 특수 | 좌클릭(J) / 우클릭(K) | X / Y |
| 질주(무적) | Space | A |
| 부적 / 신내림 | Q / R | RB / LB |
| 상호작용 | E | B |

휴대폰에서는 가상 스틱과 버튼이 나타납니다. 가로 화면을 권장합니다.

## 성능

- 캐릭터 하나가 스킨드 메시 1개 + 외곽선 1개. 파티클·투사체·체력바는 종류별 인스턴스 드로우콜 1회
- 모든 모델과 셰이더를 로딩 화면에서 미리 만들고 적은 풀에서 재사용
- 프레임이 떨어지면 해상도 → 블룸 → 그림자 순으로 자동 조절 (일시정지 메뉴에서 고정 가능)

## 영상과 초상화 다시 만들기

`public/video`, `public/portraits`, `public/music`은 게임 코드로 렌더링한 결과입니다(`src/cinema.js`, `src/studio.js`, `src/audio.js`).

```bash
node tools/film.mjs still <폴더> river,king        # 장면별 정지 화면
node tools/film.mjs render <폴더> river,road,...   # 장면별 mp4
node tools/film.mjs score <폴더> intro,ending      # 음악 wav
node tools/film.mjs music <폴더> hub,river,fire,court,boss   # 배경음악 wav
node tools/film.mjs portraits <폴더>
node tools/play.mjs <폴더> title|r0|r1|r2|ox|imugi|yeomra|touch   # 자동 플레이 점검
```

`tools/`는 전역에 설치된 Playwright와 ffmpeg가 필요합니다.
