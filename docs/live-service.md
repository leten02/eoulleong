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
- `pnpm build:vercel`: 타입 검사, 프런트엔드와 API 묶음 생성.
- 배포: Vercel이 GitHub에 연결되어 `main` 푸시마다 운영 배포합니다. 빌드 명령 `node scripts/vercel-build.mjs`가 production에서만 `DATABASE_URL`로 새 마이그레이션을 먼저 적용하고, 실패하면 빌드를 멈춰 배포하지 않습니다. 다른 브랜치는 `ignoreCommand`(`VERCEL_GIT_COMMIT_REF`)로 건너뜁니다(Preview에는 DB 설정이 없습니다).
- 긴급 수동 배포: `main`에서 `pnpm db:migrate` → `pnpm build:vercel` → `vercel deploy --prebuilt --prod`.

`COMMUNITY_TEST_MODE`는 서버 origin이 localhost/127.0.0.1인 경우에만 작동하며 production에 설정하지 않습니다. 브라우저 테스트용 서버·계정은 공개 배포에 포함하지 않습니다. 개발 도구 연결이 끊겨도 공개 앱은 DB 장애를 표시하며 체험 데이터로 전환하지 않습니다.

Free 플랜의 사용량과 자동 일시정지 조건은 Supabase 대시보드에서 관리합니다. 백업·복구 정책과 유료 전환은 운영 규모가 정해진 뒤 별도로 결정해야 합니다.

## 비공개 모임 느낌 기록

`reflection.set`은 로그인한 본인의 참여 기록에만 `happy`, `sad`, `null`을 저장합니다. 모임이 끝나기 전, 참여하지 않았거나 취소된 모임에는 기록할 수 없습니다. 달력 표정에는 해당 모임에서 고른 캐릭터를 사용합니다. 다른 모임의 캐릭터 선택은 이전 기록을 바꾸지 않습니다. `bootstrap.participationRecords`는 본인의 기록만 반환하며 대기실 참여자·공개 모임 정보에는 느낌이 포함되지 않습니다. 기록은 수정하거나 지울 수 있습니다.

## 커뮤니티 운영 · 2026-11-19

운영 DB에 007(함께 주문)·008(커뮤니티 피드)을 적용했다. 커뮤니티는 이야기·청년 정책을 제공하며 약속 찾기·만들기와 내 대기실은 내 어울렁에서 연다. 글은 로그인 없이 읽을 수 있고, 카카오로 로그인한 사용자는 동네 이야기·주문 희망 글, 답글, 좋아요를 저장한다. 청년 정책은 `ADMIN_KAKAO_IDS`에 등록된 계정만 등록·수정·삭제한다. 실제 정책은 운영자가 공식 공고를 확인해 직접 등록하며 테스트 예시를 운영 피드에 넣지 않는다.

`node --env-file=.env.local scripts/verify-board.mjs`는 운영 반영 승인 후에만 실행한다. localhost 테스트 서버와 비공개 test scope로 여러 사용자·소유권·정책 권한을 검증하고 자체 생성 기록을 정리한다. 신규 DB의 전체 마이그레이션과 페이징·동시 신청 회귀 검증은 별도 로컬 DB 테스트를 사용한다.
