# 작은 놀이터

브라우저에서 바로 즐길 수 있는 어린이용 웹 게임 모음입니다. HTML, CSS, JavaScript 파일로 구성되어 있어 패키지 설치나 빌드가 필요 없습니다.

## 첫 게임 · 토끼 키우기

눈송이, 쿠키, 구름 중 아기 토끼를 골라 이름을 지어 줍니다. 먹이 주기, 놀아 주기, 쉬게 하기를 각각 한 번 하면 성장 칸이 채워집니다. 두 칸을 채우면 어린 토끼, 다섯 칸을 채우면 어른 토끼가 됩니다. 다 자란 뒤에도 계속 함께 놀 수 있습니다. 시간제한 없이 원하는 속도로 돌볼 수 있습니다.

토끼의 모습, 이름, 성장 단계와 진행 중인 돌봄은 현재 브라우저에 저장됩니다. 같은 브라우저에서 같은 주소로 다시 접속하면 이어서 플레이할 수 있습니다. **새 토끼 만나기**를 선택하면 확인 후 처음부터 시작합니다.

## 내 컴퓨터에서 열기

저장소 루트에서 아래 명령을 실행한 뒤 [로컬 놀이터](http://127.0.0.1:8000/)를 엽니다. 미리보기에는 Node.js가 필요합니다.

```sh
node scripts/preview.cjs
```

`site/index.html` 파일을 브라우저에서 직접 열어도 게임을 할 수 있습니다. 이 방식에서는 브라우저에 따라 자동 저장이 제한될 수 있습니다.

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

워크플로는 `site/` 폴더만 게시합니다. [GitHub Pages 게시 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 토끼 그림

[`site/assets/rabbits.png`](site/assets/rabbits.png)는 기본 이미지 생성 도구로 만든 투명 PNG입니다. 가로로 눈송이, 쿠키, 구름을 배치하고 세로로 아기, 어린 토끼, 어른 토끼를 배치했습니다. 각 칸의 위치는 `site/assets/styles.css`에서 지정합니다.

<details>
<summary>이미지 생성 프롬프트</summary>

Stylized character production sprite sheet for a cozy Korean children's rabbit care game, on actual transparent alpha. One square image with exactly 3 columns and 3 rows of equally sized cells, no drawn grid. A single isolated full-body rabbit in each cell with clear safe margins (nothing crossing any cell boundary). Columns left to right: ivory white with upright ears and peach inner ears; golden tan with floppy lop ears and pale muzzle; cool lavender-gray with upright ears and a white forehead blaze. Rows top to bottom: very small round baby with rounded tiny paws and oversized eyes; juvenile with noticeably longer ears and torso; adult with clearly longer body, longer mature ears, and larger haunches. All same 3/4 front-facing sitting pose with visible paws at the same baseline in each cell. Soft hand-painted children's picture book character, gouache texture, simple rounded silhouettes, black bead eyes, little warm blush, warm diffuse lighting. Rabbits only, no other objects, no backgrounds, no shadows outside their bodies, no labels or text.

</details>
