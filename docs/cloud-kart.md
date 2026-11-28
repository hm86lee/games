# 구름섬 카트

작은 놀이터에 추가한 1인용 카트 레이싱 게임입니다. 바람초원, 산호해안, 별빛고개에서 각각 몽실, 초롱, 반짝 중 한 드라이버를 고를 수 있습니다. 스프린트에서는 다른 드라이버 다섯 명과 3랩을 달립니다. 타임어택에서는 혼자 3랩을 달리며 기록을 줄입니다.

## 조작

| 동작 | 키보드 | 터치 |
| --- | --- | --- |
| 방향과 속도 | 방향키 또는 WASD | 왼쪽, 오른쪽, 가속, 브레이크 |
| 드리프트 | 움직이면서 방향키와 Space | 움직이면서 방향 버튼과 드리프트 |
| 아이템 | X | 아이템 |
| 일시 정지 | Esc | 화면 위 일시 정지 |

드리프트 게이지가 차면 버튼을 놓아 가속할 수 있습니다. 청록색 노면의 부스트 패드를 밟거나 아이템 상자에서 얻은 돌풍을 사용해도 가속합니다. 보호방울은 충돌을 한 번 막아 주고 바람고리는 뒤에 떨어져 지나가는 카트를 느리게 합니다. 타임어택의 아이템 상자는 돌풍을 줍니다. 자동 가속을 켜면 방향과 아이템 조작에 집중할 수 있습니다.

코스별·경기 방식별 최고 완주 시간과 설정은 현재 브라우저에 저장합니다. 계정 없이 플레이할 수 있습니다.

## 구현과 배포

- `courses.mjs`에서 코스와 드라이버를 정의하고, `race.mjs`에서 60Hz 고정 시간 간격으로 주행·AI·아이템·순위를 계산합니다.
- `view.mjs`에서 원근감 있는 코스와 미니맵을 Canvas 2D로 그리며, `game.mjs`에서 입력·화면·효과음·기록을 연결합니다.
- `npm run verify`에 세 코스와 두 방식의 완주, 아이템과 드리프트, 키보드·320px 터치 주행과 기록 복원 검사가 포함됩니다. `main`의 GitHub Actions는 통과한 `dist/`를 GitHub Pages에 게시합니다. [단위 검사](../scripts/cloud-kart.test.cjs) · [브라우저 검사](../scripts/browser/cloud-kart.spec.cjs) · [배포 워크플로](../.github/workflows/pages.yml)

## 표지 그림

게임 선택 화면과 놀이터 카드에서 내장 이미지 생성 도구로 만든 표지 그림을 사용합니다. [cover.webp](../site/games/cloud-kart/cover.webp)

<details>
<summary>이미지 생성 프롬프트</summary>

Use case: stylized-concept. Asset type: landscape cover illustration for the original Cloud Island Kart browser game. A winding midnight-teal asphalt racetrack above vivid turquoise sea, mint grassy islands and rounded cliffs, with coral and cream curbs, bright misty turquoise sky, puffy clouds and striped windsocks. In the center foreground, a compact warm coral go-kart with cream fenders and black wheels kicks up white wisps while cornering, driven by an original little white cloud creature with a mint blue scarf and amber goggles. Two tiny teal and golden rival karts in the middle distance. Handmade clay and screen-printed illustration styling, sculptural lighting, clear silhouettes, sports poster energy, gently playful. Low three-quarter viewpoint, sunlit, widened camera, landscape 3:2, keep go-kart fully within center safe crop. No text, numbers, logos, branded imagery, franchise characters or watermark.

</details>
