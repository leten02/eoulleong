# 어울렁 실제 서비스

2026-11-14부터 실제 서비스 화면을 기본으로 사용합니다. React + TypeScript 반응형 웹과 Vercel API가 Supabase Postgres에 연결됩니다. 기존 Kakao 로그인과 서버 서명 세션을 유지합니다.

- 공개 주소: https://eoulleong.vercel.app
- DB: https://supabase.com/dashboard/project/chgjcbhzxgtrnroqstut
- Supabase 조직: 어울렁 (Free). AiQ와 분리되어 있습니다.

## 사용자 흐름

모임 둘러보기 → 참여/만들기를 누를 때 카카오 로그인 → 저장된 캐릭터·이름 확인 → 대기실 참여 → 대화·현장 인사 → 원하면 귀가 방향 등록 → 귀가 제안(보낸 사람은 확인한 것으로 저장) → 받은 사람이 확인하면 확정 → 출발했어요 → 함께 탄 사람이 도착 확인 → 어울렁이 운전자에게 포도송이 3송이(하루 3번까지).

함께 귀가는 무료예요. 탑승자는 돈이나 포인트를 내지 않고, 포도송이는 어울렁이 지급하며 현금으로 바꿀 수 없어요. 자가용 유상운송·알선을 금지하는 여객자동차 운수사업법 제81조(평일 7–9시, 18–20시 출퇴근 카풀만 예외) 때문에 탑승자가 운전자에게 비용을 주는 구조는 만들지 않아요. 지도 경로는 모임 장소에서 동네 구청까지의 카카오모빌리티 길찾기 결과이며 집 주소는 쓰지 않아요(`server/ride-route.mjs`, `/api/route`).

로그인 전 공개 모임을 볼 수 있습니다. 모임을 만든 사람도 참여자로 등록됩니다. 모임마다 캐릭터·이름을 바꿀 수 있고 최근 설정을 재사용할 수 있습니다. 대화와 귀가 기록은 DB에 저장되어 다른 기기에서도 이어집니다. 대기실은 화면이 열려 있을 때 3초마다, 목록은 10초마다 갱신합니다. 현재 대화는 최근 100개를 표시합니다. 푸시 알림과 AI 생성 운영자는 이번 구현에 포함되지 않습니다. 대화 주제는 활동별로 준비한 질문입니다.

## 운영자 확인

실제 운영자 계정은 서버의 `ADMIN_KAKAO_IDS`에 명시합니다. 첫 가입자를 자동으로 운영자로 만들지 않습니다. 운영자는 내 정보의 ‘참여자 확인’에서 근무처 확인 요청을 검토하고 실제 확인 방법을 기록합니다. 직접 확인한 뒤 승인해야 합니다. 신청자 입력만으로 자동 승인하지 않습니다. 파일 첨부·검증 서비스는 구현하지 않았습니다. 양쪽 모두 운영자 확인을 마쳐야 귀가 제안과 수락이 가능합니다. 근무처·성별·카카오 ID는 다른 참여자에게 보내지 않습니다.

## DB와 API

`server/migrations`에 체크섬을 기록하는 순차 SQL 마이그레이션이 있습니다. `eoulleong` 스키마의 users, gatherings, participations, return_plans, messages, return_proposals, rate_limits, audit와 shared_orders, shared_order_reservations, posts, post_comments, post_likes에 RLS를 적용했습니다. 공개 DB 역할은 해당 스키마와 함수에 접근할 수 없습니다. 서버에서 서명된 카카오 세션을 확인한 뒤 단일 요청 함수를 호출합니다.

Supabase transaction pooler에 node-postgres의 이름 없는 매개변수 쿼리를 사용합니다. 파이프라이닝과 이름 있는 prepared statement를 사용하지 않습니다. 서버 인스턴스당 연결은 1개이며 연결·쿼리 시간 제한이 있습니다. 암호화와 Supabase CA를 통한 인증서 검증을 켰습니다. DB 비밀번호는 서버 환경변수에만 저장하며 브라우저로 보내지 않습니다.

모임 정원과 귀가 빈자리는 DB 잠금과 고유 인덱스로 제한합니다. 상대방의 확인 상태는 본인이 바꿀 수 없습니다. 방향·시간·조건 변경, 참여 취소, 모임 취소, 재확인 요청 시 관련 수락은 취소됩니다. 모임 만들기와 메시지 재전송에는 중복 방지 ID를 사용합니다.

## 개발·검증·배포

로컬 `.env.local`과 Vercel production에 `DATABASE_URL`, `COMMUNITY_ENABLED=true`, `ADMIN_KAKAO_IDS`와 기존 카카오 설정이 필요합니다. DB URL과 세션 비밀키에 `VITE_` 접두사를 붙이지 않습니다. 앱은 항상 실제 서버에 연결합니다. 브라우저 전용 시제품(데모 모드)은 삭제했습니다.

- `pnpm test`: 인증·입력·권한 및 기존 기능 단위 검증. `BOARD_TEST_DB`·`GREETING_TEST_DB`·`RIDE_TEST_DB`·`ORDER_TEST_DB`·`COORDINATION_TEST_DB`에 빈 로컬 DB(이름은 `eoulleong_orders_test_`로 시작)를 주면 DB 테스트도 실행합니다. CI는 Postgres 서비스로 모두 실행하고, 하나라도 건너뛰면 실패합니다.
- `pnpm db:migrate`: 전용 Supabase DB에 마이그레이션 적용. 이미 적용한 파일은 변경하지 않습니다.
- `pnpm test:integration`: 별도 로컬 서명 키와 `qa:` 테스트 계정으로 실제 DB에 접속해 여러 사용자 동작·권한·동시 신청·귀가 수락을 확인합니다. 테스트 기록은 공개 목록에서 제외되며 종료 시 이 실행에서 만든 기록만 정리합니다.
- `pnpm e2e`: 로컬 Postgres에 `eoulleong_orders_test_e2e` DB를 새로 만들고 마이그레이션·빌드·미리보기 서버(5198)를 띄운 뒤, 테스트 계정 4개(guest·host·other·admin)로 주요 흐름 15개를 헤드리스 브라우저(gstack browse)로 확인합니다. 참여·질문 알림, 메뉴 주문, 날짜 확정, 사진 글, 모임 후기, 신고, 차단, 함께 귀가 제안·수락, 모임 취소, 한국어 입력 안내, 4가지 폭의 화면·팝업 넘침을 봅니다. `E2E_PG`(기본 `postgres://orders_test@127.0.0.1:55439`), `BROWSE_BIN`으로 위치를 바꿀 수 있고, `--no-build`는 기존 `dist/`를 쓰고 `--keep`은 서버를 남겨 둡니다. 운영 DB에는 접속하지 않습니다.
- `node --env-file=.env.local scripts/eval-podongi.mjs`: QA에서 문제가 된 질문으로 포동이 답의 속도·말투·띄어쓰기·주제 이탈을 점검합니다(OpenAI 키 필요).
- 스타일: 새 화면과 옮긴 화면은 **Tailwind v4**(`src/styles/tailwind.css`)를 써요. 기존 CSS와 함께 쓰는 동안 기본 초기화 스타일(preflight)은 넣지 않고, 우리 색·글꼴·모서리는 `bg-primary`, `text-ink`, `font-hand`, `rounded-card`처럼 쓸 수 있어요. 지금까지 옮긴 것: 빈 화면(`TeongEmpty`), 대화방(`KakaoChat`). 화면을 옮길 때는 계산된 스타일이 그대로인지 비교하고, 다 옮긴 CSS 파일은 지워요. 기존 CSS의 요소 규칙이 이기는 곳에만 `text-[15px]!`처럼 `!`를 붙여요.
- 코드 정리: `pnpm format`(Prettier), `pnpm lint`(ESLint, 경고도 0개여야 통과). CI가 둘 다 검사해요. 의도적으로 의존성을 뺀 훅은 `eslint-disable-next-line ... -- 이유`로 이유를 남겨요.
- DB 요청 처리: `eoulleong.request()`는 마이그레이션마다 앞 함수를 감싸 쌓였어요. 어느 레이어가 어떤 op를 다루는지는 [`docs/db-request-chain.md`](db-request-chain.md)에 있고, 마이그레이션을 추가하면 `node scripts/db-chain-map.mjs`로 다시 만들어요. 레이어를 하나로 합치는 정리는 기능별로 나눠 따로 진행할 예정이에요.
- `pnpm build:vercel`: 타입 검사, 프런트엔드와 API 묶음 생성.
- 배포: Vercel이 GitHub에 연결되어 `main` 푸시마다 운영 배포합니다. 빌드 명령 `node scripts/vercel-build.mjs`가 production에서만 `DATABASE_URL`로 새 마이그레이션을 먼저 적용하고, 실패하면 빌드를 멈춰 배포하지 않습니다. 다른 브랜치는 배포 자체를 만들지 않아요(`git.deploymentEnabled`). 취소된 미리보기 배포도 무료 플랜의 하루 100회 배포 한도에 들어가기 때문이에요. 혹시 만들어져도 `ignoreCommand`(`VERCEL_GIT_COMMIT_REF`)로 건너뜁니다(Preview에는 DB 설정이 없습니다).
- 긴급 수동 배포: `main`에서 `pnpm db:migrate` → `pnpm build:vercel` → `vercel deploy --prebuilt --prod`.

`COMMUNITY_TEST_MODE`는 서버 origin이 localhost/127.0.0.1인 경우에만 작동하며 production에 설정하지 않습니다. 브라우저 테스트용 서버·계정은 공개 배포에 포함하지 않습니다. 개발 도구 연결이 끊겨도 공개 앱은 DB 장애를 표시하며 체험 데이터로 전환하지 않습니다.

Free 플랜의 사용량과 자동 일시정지 조건은 Supabase 대시보드에서 관리합니다. 백업·복구 정책과 유료 전환은 운영 규모가 정해진 뒤 별도로 결정해야 합니다.

## 비공개 모임 느낌 기록

`reflection.set`은 로그인한 본인의 참여 기록에만 `happy`, `sad`, `null`을 저장합니다. 모임이 끝나기 전, 참여하지 않았거나 취소된 모임에는 기록할 수 없습니다. 달력 표정에는 해당 모임에서 고른 캐릭터를 사용합니다. 다른 모임의 캐릭터 선택은 이전 기록을 바꾸지 않습니다. `bootstrap.participationRecords`는 본인의 기록만 반환하며 대기실 참여자·공개 모임 정보에는 느낌이 포함되지 않습니다. 기록은 수정하거나 지울 수 있습니다.

## 커뮤니티 운영 · 2026-11-19

운영 DB에 007(함께 주문)·008(커뮤니티 피드)을 적용했다. 커뮤니티는 이야기·청년 정책을 제공하며 약속 찾기·만들기와 내 대기실은 내 어울렁에서 연다. 글은 로그인 없이 읽을 수 있고, 카카오로 로그인한 사용자는 동네 이야기·주문 희망 글, 답글, 좋아요를 저장한다. 청년 정책은 `ADMIN_KAKAO_IDS`에 등록된 계정만 등록·수정·삭제한다. 실제 정책은 운영자가 공식 공고를 확인해 직접 등록하며 테스트 예시를 운영 피드에 넣지 않는다.

`node --env-file=.env.local scripts/verify-board.mjs`는 운영 반영 승인 후에만 실행한다. localhost 테스트 서버와 비공개 test scope로 여러 사용자·소유권·정책 권한을 검증하고 자체 생성 기록을 정리한다. 신규 DB의 전체 마이그레이션과 페이징·동시 신청 회귀 검증은 별도 로컬 DB 테스트를 사용한다.

## 내릴 곳과 운전자 경로

- 내 정보에서 내릴 곳을 저장해요. 집 근처 공개 장소(기본)나 집 주소 중 고르고, 운전자에게 지도 핀으로 보여주는 데 동의해야 저장돼요. 언제든 지울 수 있어요(`drop.set`, `drop.clear`, `users.drop_point`).
- 주소 글자는 본인만 받아요(`bootstrap.me.dropPoint`). 운전자는 확정된 귀가의 동승자 위치를 모임 시작 12시간 전부터 도착 확인 전까지 위도·경도·종류만 받아요(`snapshot.proposals[].peerDrop`). 동승자는 다른 사람의 위치를 받지 않아요.
- 운전자 경로는 모임 장소에서 가까운 순서로 동승자 내릴 곳을 거쳐 내 내릴 곳(없으면 동네 구청)까지예요. 카카오모빌리티 다중 경유지 길찾기로 그리고, 휴대폰에서는 카카오내비(경유지 최대 3곳, 앱 필요)로, 그 밖에는 정류장별 카카오맵 길찾기 링크로 안내해요.
- 개인정보처리방침 페이지가 아직 없어요. 카카오 로그인과 내릴 곳 저장에 맞춰 수집 항목·목적·보관 기간을 적은 방침을 추가해야 해요.


## 알림 · 2026-11-21

- 앱 안 알림함(종 아이콘)과 웹 푸시. 알림은 `eoulleong.request` 래퍼(021)가 `notifications`에 쓰고, API 서버가 쓰기 요청 뒤 15분 안의 새 알림을 그 사람의 기기로 푸시합니다(`server/push.mjs`).
- 알림 종류: 참여(모임지기에게), 함께 주문 신청, 새 질문 / 답변, 귀가 제안 / 연결, 주문 날짜 확정 / 주문 확정, 모임 취소, 당일 아침 알림.
- 당일 알림: Vercel 크론이 매일 09:00(KST, `0 0 * * *` UTC)에 `/api/cron/reminders`를 부르고, 앱을 열 때도 내 오늘 모임 알림을 만듭니다(중복 없음).
- 필요한 환경 변수(Production): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`(mailto:), `CRON_SECRET`. 키가 없으면 알림함만 동작하고 푸시는 건너뜁니다.
- 아이폰은 Safari에서 홈 화면에 추가한 앱에서만 푸시를 켤 수 있습니다(iOS 16.4+).
- 서비스 워커(`public/sw.js`)는 푸시만 처리하고 캐시하지 않습니다. 예전 오프라인 캐시는 활성화될 때 지웁니다.
- 카카오 알림톡은 비즈 채널 인증과 템플릿 심사 뒤 붙입니다.

## 공식 외부 모집 · 2026-11-28

청년이랑 프로그램은 내부 모임과 분리한 `official_programs`에서 읽습니다. 실제 신청은 공식 폼에서 하며 정원과 신청자 수를 구분합니다. 출처·확인일·운영자 가져오기 절차는 [공식 모집 연동](official-programs.md)을 참고하세요. CI의 `PROGRAM_TEST_DB`가 중복 가져오기, test scope 분리, 내부 참여 차단을 검증합니다.

지도 확인 시 운영 주소에서는 카카오 지도 타일이 정상 로드됐고, 로컬 `127.0.0.1`에서는 같은 키의 SDK가 로드되지 않았습니다. 로컬은 카카오에 등록된 `http://localhost:5295`를 사용하며 `pnpm dev`도 `localhost`로 시작합니다. 로컬 로그인·쓰기 검증 시 `APP_ORIGIN`도 실제 접속 주소와 맞춰야 합니다. 운영 키나 도메인 등록은 변경하지 않았습니다. 홈의 ‘지도에서 모임 보기’로 지도를 열 수 있습니다.
