# 초기 커뮤니티 예시 콘텐츠

`server/data/community-starter-v1.json`은 자연스러운 별명 6개와 질문형 예시 글 6개입니다. 제목에 `[예시]`, 본문에 운영팀 예시 안내를 붙입니다. 실제 모임 모집·방문 후기·참여·좋아요·댓글은 만들지 않습니다.

가상 작성자는 게시글별 별명·포동이 색상으로 표현합니다. 기존 `system:policy-editorial` 운영 콘텐츠 계정을 재사용하므로 로그인 계정이나 회원 수를 추가하지 않습니다. 기존 운영 계정이 없으면 실행을 중단합니다.

```sh
# 데이터 검증과 미리보기. DB에 연결하지 않습니다.
node scripts/seed-community-starter.mjs

# 공개 방식과 대상을 확인하고, 요청받은 운영 환경에만 적용합니다.
node --env-file=.env.local scripts/seed-community-starter.mjs --apply

# 이 시드의 글만 보관 처리합니다. 다른 글과 계정은 삭제하지 않습니다.
node --env-file=.env.local scripts/seed-community-starter.mjs --apply --remove
```

고정 clientId를 사용해 재실행해도 중복 등록하지 않습니다. 전체 작업은 트랜잭션이며 회원 수가 달라지면 취소합니다. 보관한 글은 재실행으로 자동 복구하지 않습니다. 로컬 검증은 호스트가 localhost/127.0.0.1이며 DB 이름이 `eoulleong_orders_test_`로 시작하는 격리 DB에서만 SSL 예외를 사용합니다. 운영 연결은 기존 인증서 검증을 유지합니다.
