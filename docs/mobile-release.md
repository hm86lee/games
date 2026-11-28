# 당근성 수비대 모바일 출시 후보

## 구현 범위

당근성 수비대는 모바일 세로 화면에서 숲길을 세로로 표시합니다. 넓은 화면과 모바일 가로 화면에는 가로 맵이 표시됩니다. 두 화면은 동일한 배치·사정거리·전투 좌표를 사용합니다. 12개 배치 버튼은 최소 44px이며, 캔버스 해상도는 화면과 기기 배율에 맞추되 최대 2배입니다. 전투가 진행될 때만 프레임을 요청합니다.

첫 방문에는 추천 배치와 전투 시작을 안내합니다. 대장몹 출현, 공방과 승리를 시각 피드백 및 효과음으로 알립니다. 모션 감소 설정을 지원하고 음소거 선택은 저장합니다. 이전 캠페인 체크포인트는 기존 저장 형식으로 읽습니다.

작은 놀이터는 설치 가능한 웹 앱으로 배포됩니다. 온라인 첫 방문에서 서비스 워커 준비를 마치면 두 게임을 오프라인에서 열 수 있습니다. 설치 버튼을 제공하는 브라우저에서는 페이지에서 설치할 수 있고, iOS에서는 공유 메뉴에서 **홈 화면에 추가**를 사용합니다. [PWA 설치 요건](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

## 검증 범위

로컬 검증에서는 Microsoft Edge Chromium으로 브라우저 테스트 4개와 Node 단위 테스트 7개가 통과했습니다. 배포 빌드는 2.91 MiB였습니다.

| 검증 | 범위 |
| --- | --- |
| 전투 단위 테스트 | 20단계 자동 완주, 유닛·당근 규칙, 패배와 체크포인트 재도전 |
| 브라우저 자동 테스트 | 320px 터치와 튜토리얼, 일시 정지, 새로고침과 음소거 복원, 키보드와 초기화, 대장몹 등장과 다음 단계 저장, 두 게임의 하위 경로 오프라인 실행 |
| 배포 빌드 | `dist/`에서 상대 경로와 오프라인 캐시 버전 검증, 배포 크기 기록 |
| 실기기 출시 검수 | iOS Safari와 Android Chrome에서 홈 화면 설치, 접속 종료 후 오프라인 재실행, 세로·가로 회전, 음소거와 앱 복귀 확인 필요 |
| 플레이 관찰 | 기존 PRD 기준으로 첫 배치에 걸린 시간, 3단계·20단계 도달, 재도전과 장애 지점 기록 필요 |

## 일러스트

내장 이미지 생성 도구로 네 토끼의 초상화 한 장을 만들고, 사분면을 정렬해 `site/games/rabbit-defense/portraits.jpg`로 압축했습니다. 궁수 초상화에서 192px, 512px 설치 아이콘을 만들었습니다.

<details>
<summary>초상화 생성 프롬프트</summary>

Use case: illustration-story. Asset type: a single square four-cell 2×2 portrait atlas for a Korean cozy fantasy tower defense mobile game called Carrot Castle. Exact four equal quadrants, no gaps or grid drawn, each self-contained square with a different softly glowing dark green, terracotta, plum, warm ocher respective backdrop. Center a charming original rabbit head and upper shoulders in each cell, at the same size with generous 12% margins and ear tips fully visible, front or three-quarter view, strong readable shapes at 32 pixels. Top left: cream rabbit woodland archer, tiny sage green leaf hood and bow shape behind. Top right: warm tan floppy-eared rabbit acorn-cannon engineer, small warm leather cap. Bottom left: lavender rabbit star wizard, deep indigo pointed cap with gold star. Bottom right: ivory regal rabbit princess, small golden crown and berry red velvet collar. Rich hand painted gouache, detailed joyful commercial-quality storybook game art, gentle expressions, distinct and coherent. No text, no labels, no brands, no watermark. One square atlas with portraits centered at the exact quadrant centers.

</details>
