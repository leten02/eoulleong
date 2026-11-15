# 어울렁 개발 규칙

## 가져온 규칙

AiQ-beta의 `CLAUDE.md`와 최근 커밋, snippet의 브랜치·PR 템플릿을 참고했습니다. `feat:`, `fix:` 접두사와 한글 요약, 이슈 기반 브랜치, `Closes #번호`, UI 변경 시 실제 스크린샷 첨부를 유지합니다. AiQ-beta는 GitHub Flow를 쓰고 있습니다. 이 저장소에는 요청에 맞춰 develop과 release를 추가한 Git Flow를 적용합니다.

## 브랜치

- `main`: 출시 기준. PR과 CI 통과 후 병합합니다.
- `develop`: 다음 출시를 준비하는 통합 브랜치입니다.
- `12-feat/모임-만들기`: develop에서 시작하는 기능 브랜치입니다. fix·docs·refactor 등도 같은 형식입니다.
- `release/v0.2.0`: develop에서 시작해 출시를 검증하고 main에 병합합니다. 변경을 develop에도 반영합니다.
- `15-hotfix/로그인-복귀`: main에서 시작하는 긴급 수정입니다. main과 develop에 모두 반영합니다.

새 작업은 `git fetch origin` 후 최신 `origin/develop`에서 시작합니다.

```sh
git fetch origin
git switch -c 12-feat/모임-만들기 origin/develop
```

작업마다 이슈를 만들고 PR 대상은 develop으로 지정합니다. main·develop 직접 푸시와 강제 푸시는 하지 않습니다. 이미 병합된 작업은 새 이슈·브랜치로 시작합니다. 최초 업로드만 main·develop을 함께 생성했습니다.

## 커밋과 PR

`feat: 모임 장소 선택 추가`처럼 짧은 한글 요약을 씁니다. 필요하면 `fix(map): 선택된 장소 표시 수정`, `fix(#12): 참여 후 대기실 이동 수정`처럼 범위나 이슈를 넣습니다.

타입: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert.

PR 제목도 같은 형식으로 쓰고 본문에는 `Closes #12`를 적습니다. CI가 제목·브랜치·이슈 연결·main 병합 경로를 검사합니다. GitHub 기본 merge commit과 revert 메시지는 별도로 검사하지 않습니다.

## 검증

```sh
nvm use
pnpm install --frozen-lockfile
pnpm test
pnpm build:vercel
```

GitHub Actions는 Node 22와 pnpm 10.33.0으로 단위 테스트와 프런트·서버 빌드를 검증합니다. 운영 DB 자격 증명 없이 실행합니다. 실제 Supabase 통합 테스트와 마이그레이션은 별도 테스트 환경에서 담당자가 실행해야 합니다. CI는 운영 DB를 변경하지 않습니다.

`.env.local`, `.env.supabase.local`, `.vercel/`, `output/`의 테스트 쿠키·진단 자료는 커밋하지 않습니다. 환경변수 이름과 준비 방법은 `docs/live-service.md`를 확인하세요.

디자인 검토 도구는 앱 실행 의존성이 아닙니다. 로컬 별도 프로젝트 `../design-lead-agent`에서 실행하며 CI에는 설치하지 않습니다.

GitHub 보호 규칙이 계정 플랜에서 지원되지 않으면 이 문서의 PR 절차를 준수해야 하며, 서버 측 차단이 보장되는 것은 아닙니다.
