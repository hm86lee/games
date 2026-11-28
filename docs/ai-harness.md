# AI 개발 하네스

`planning/tasks.json`에 작업 ID, 선행 작업, 파일 범위, 완료 기준과 검증 근거를 기록합니다. 큐의 순서가 기본 우선순위입니다. 실기기 확인처럼 사람이 수행하는 작업은 `manual`로 표시합니다.

## 로컬 작업 흐름

Node.js와 Git을 설치한 뒤 아래 명령으로 검증 환경을 준비합니다. `run`에는 로그인된 Codex CLI가 필요합니다.

```sh
npm ci
npx playwright install chromium
npm run ai -- status
npm run ai -- prompt
npm run ai -- run
```

- `status`는 완료, 실행 가능, 선행 작업 대기, 수동 검증 상태를 표시합니다.
- `prompt [작업-ID]`는 다음 작업의 범위와 완료 기준을 복사할 수 있는 프롬프트로 출력합니다. `run [작업-ID]`를 사용하면 실행 가능한 작업 중 원하는 항목을 지정할 수 있습니다.
- `run`은 저장소의 커밋을 바탕으로 `.harness/worktrees/<작업-ID>/`의 `ai/<작업-id>` 브랜치에서 Codex를 실행합니다. 시작 전에 원래 작업 트리가 깨끗한지 확인합니다. 같은 ID를 다시 실행하면 기존 작업 트리의 변경을 이어서 사용합니다.
- 실행기의 `workspace-write` 세션에는 작업 범위와 완료 기준이 전달됩니다. 실행 후 하네스가 파일 범위와 Git 기준 커밋을 확인하고 `git diff --check HEAD`, `npm run verify`를 실행합니다. JSON 결과와 Codex 이벤트는 `.harness/runs/<작업-ID>/`에 남습니다.
- 검토자는 결과와 수동 검증 항목을 확인하고, 검증 근거와 함께 큐 상태를 `done`으로 갱신해 변경을 PR로 올립니다. 병합 후 선행 조건을 충족한 작업이 다음 실행 대상이 됩니다.

같은 ID의 실행이 강제 종료된 경우 먼저 Codex 프로세스가 끝났는지 확인한 뒤 해당 실행 디렉터리의 `running.lock`을 제거하고 다시 실행합니다. 다른 경로의 Codex 바이너리를 사용하려면 `HARNESS_CODEX`에 실행 파일 경로를 지정합니다. Playwright 브라우저는 기본 Chromium을 사용하며, 로컬에서 설치된 Edge를 사용하려면 `PLAYWRIGHT_CHANNEL=msedge`를 환경에 설정합니다.

## 다른 세션에서 이어서 작업하기

같은 저장소 폴더의 새 세션에서 [활성 작업 기록](../memory-bank/activeContext.md)을 열어 현재 작업 ID와 검증 상태를 확인합니다. `git status --short`로 실제 변경을 확인하고 `npm run ai -- prompt <작업-ID>`로 작업 범위를 확인합니다.

하네스의 격리 작업 트리는 커밋에서 시작합니다. 다른 체크아웃으로 넘길 때는 필요한 문서와 작업 큐가 포함된 커밋과 로컬 첨부 자산을 함께 확인합니다. 격리 실행에서 메모리뱅크가 작업 파일 범위 밖이면 원래 작업 트리에서 결과를 검토할 때 기록을 갱신합니다.

## 검증과 배포

| 단계 | 확인 항목 |
| --- | --- |
| `npm run build` | 상대 경로 자산의 존재 여부와 브라우저 스크립트 구문 검증, 공개 파일 지문과 오프라인 캐시 목록 생성, 배포 크기 출력 |
| `npm test` | 작업 큐와 선행 조건, 전투 비용·강화·감속·저장 복구, 20단계 자동 완주 |
| `npm run test:browser` | 실제 `dist/`에서 320px 터치, 키보드 조작, 체크포인트 복원, 두 게임의 오프라인 실행 |
| GitHub Actions | PR에서 같은 검사를 실행하고 실패한 브라우저의 스크린샷과 트레이스를 저장. `main`에서는 검사를 통과한 빌드 산출물을 GitHub Pages에 게시 |

브라우저 검사만 다시 실행할 때는 먼저 `npm run build`로 현재 소스의 `dist/`를 생성합니다. 원격 CI는 브라우저 검사를 네 작업으로 나누어 소프트웨어 WebGL 환경에서 실행합니다. Pages 게시 작업은 네 작업이 모두 성공한 뒤 시작합니다. AI 실행은 로컬에서 시작합니다. [Playwright CI 공식 문서](https://playwright.dev/docs/ci) · [GitHub Actions 재사용 워크플로](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows)
