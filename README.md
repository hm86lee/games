# 작은 놀이터

브라우저에서 바로 즐길 수 있는 어린이용 웹 게임 모음입니다. 공개 게임은 HTML, CSS, JavaScript로 실행됩니다. 개발용 Node.js 도구로 설치 가능한 웹 앱을 빌드하고 배포 전에 검증합니다.

## 첫 게임 · 토끼 키우기

눈송이, 쿠키, 구름 중 토끼를 골라 봄부터 가을까지 12주를 함께 보냅니다. 매주 활동을 두 번 고르면 정원 이야기가 열립니다. 활동과 이야기에서 고른 선택에 따라 용기, 다정함, 호기심, 손재주가 자랍니다. 기운은 낮잠이나 다음 주가 시작될 때 회복됩니다.

성장하면서 활동이 추가되고, 능력에 따라 새로운 선택을 할 수 있습니다. 일부 결정은 몇 주 뒤 다른 사건으로 이어집니다. 마지막 주에는 능력의 조합에 따라 일곱 가지 결말 중 하나를 만나고, 이후에도 정원에서 함께 놀 수 있습니다.

현재 활동, 사건, 선택 결과와 발견한 결말은 브라우저에 자동 저장됩니다. 이전 버전에서 키운 토끼는 이름과 외형을 유지하고, 성장 단계에 맞는 주차에서 이야기를 시작합니다. **새 토끼 만나기**를 선택하면 새 정원 일기를 시작하며 이미 발견한 결말은 모음에 남습니다.

## 두 번째 게임 · 당근성 수비대

숲길의 12개 지점에 토끼궁수, 토끼포병, 토끼마법사, 토끼공주를 배치해 20단계의 몬스터 침공을 막는 타워 디펜스입니다. 몬스터를 물리쳐 얻은 당근으로 토끼를 더 배치하거나 최대 3레벨까지 강화할 수 있습니다. 진행은 단계 시작 지점에서 저장되므로 같은 브라우저와 주소에서 이어서 플레이할 수 있습니다.

모바일 세로 전장, 첫 배치 안내, 대장몹 경고, 음소거 가능한 효과음을 지원합니다. 작은 놀이터를 홈 화면에 설치하고 초기 온라인 접속 후 두 게임을 오프라인에서 열 수 있습니다.

- [제품 요구사항 문서](docs/rabbit-defense-prd.md)
- [기능별 요구사항 및 검수 기준](docs/rabbit-defense-requirements.md)
- [모바일 출시 후보 범위와 검증](docs/mobile-release.md)

## 개발 계획 · 분홍토끼의 첫 학교생활

첨부 그림의 분홍 토끼를 직접 움직여 교실 생활, 급식, 화장실 이용, 친구 사귀기를 체험하는 초등학교 1학년 3D 성장 게임입니다. [학교생활 게임 기획과 구현 순서](docs/school-days/README.md)

## 내 컴퓨터에서 열기

저장소 루트에서 아래 명령을 실행한 뒤 [로컬 놀이터](http://127.0.0.1:8000/)를 엽니다. 미리보기에는 Node.js가 필요합니다.

```sh
npm run preview
```

`site/index.html` 파일을 브라우저에서 직접 열어도 게임을 할 수 있습니다. 이 방식에서는 브라우저에 따라 자동 저장이 제한될 수 있습니다.

## 개발과 검증

```sh
npm ci
npx playwright install chromium
npm run verify
```

`npm run verify`는 배포용 `dist/`를 만들고 전투·큐 단위 테스트와 브라우저 회귀 테스트를 실행합니다. AI 작업은 `npm run ai -- status`로 확인하고 `npm run ai -- run`으로 실행합니다. [AI 개발 하네스](docs/ai-harness.md)

## 게임 추가하기

1. `site/games/` 아래에 게임 폴더를 만들고 `index.html`, JavaScript, 이미지 등을 넣습니다. `site/games/rabbit-garden/`을 예제로 참고할 수 있습니다.
2. `site/index.html`의 게임 목록에 새 게임으로 연결되는 `<li>` 항목을 추가합니다. 링크는 `./games/<게임-폴더>/index.html` 형식으로 지정합니다.
3. 홈으로 돌아가는 링크는 `../../index.html`, 공통 스타일은 `../../assets/styles.css`를 사용합니다. 파일 경로는 `/`로 시작하는 경로 대신 현재 HTML 파일을 기준으로 작성해야 GitHub Pages의 저장소 하위 주소에서도 동작합니다.
4. 휴대폰의 터치와 키보드의 Tab, Enter로 게임을 플레이해 봅니다.

## GitHub Pages 배포

1. 이 프로젝트를 GitHub 저장소의 `main` 브랜치에 푸시합니다.
2. GitHub 저장소에서 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
3. **Actions → Deploy to GitHub Pages → Run workflow**로 첫 배포를 실행합니다. 이후에는 `main`에 푸시할 때 자동으로 배포합니다.
4. 배포가 끝나면 **Settings → Pages**에서 주소를 확인합니다. 일반 프로젝트 저장소의 기본 주소는 `https://<계정>.github.io/<저장소>/`입니다.

워크플로는 테스트를 통과한 `dist/` 산출물을 게시합니다. [GitHub Pages 게시 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

몽이의 첫 학교생활은 `games/school-days/index.html`에서 열립니다. 게임의 설정에서 설치와 학교 전체 오프라인 저장을 할 수 있습니다. 새 빌드의 HTTPS와 실기기 공개 기준은 [학교생활 출시 검수 기록](docs/school-days/09-release-verification.md)에 있습니다.

## 토끼 그림

[`site/assets/rabbits.png`](site/assets/rabbits.png)는 기본 이미지 생성 도구로 만든 투명 PNG입니다. 가로로 눈송이, 쿠키, 구름을 배치하고 세로로 아기, 어린 토끼, 어른 토끼를 배치했습니다. 각 칸의 위치는 `site/assets/styles.css`에서 지정합니다.

<details>
<summary>이미지 생성 프롬프트</summary>

Stylized character production sprite sheet for a cozy Korean children's rabbit care game, on actual transparent alpha. One square image with exactly 3 columns and 3 rows of equally sized cells, no drawn grid. A single isolated full-body rabbit in each cell with clear safe margins (nothing crossing any cell boundary). Columns left to right: ivory white with upright ears and peach inner ears; golden tan with floppy lop ears and pale muzzle; cool lavender-gray with upright ears and a white forehead blaze. Rows top to bottom: very small round baby with rounded tiny paws and oversized eyes; juvenile with noticeably longer ears and torso; adult with clearly longer body, longer mature ears, and larger haunches. All same 3/4 front-facing sitting pose with visible paws at the same baseline in each cell. Soft hand-painted children's picture book character, gouache texture, simple rounded silhouettes, black bead eyes, little warm blush, warm diffuse lighting. Rabbits only, no other objects, no backgrounds, no shadows outside their bodies, no labels or text.

</details>
