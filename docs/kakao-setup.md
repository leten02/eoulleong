# 카카오 앱 연결

2026-11-13 카카오 앱 ‘어울렁더울렁’(앱 ID 1649515, 운영 주체 어울렁)을 생성하고 카카오 로그인을 활성화했습니다. 배포·로컬 Redirect URI 등록 및 실제 로그인 후 복귀를 확인했습니다. 이메일·실명·사진은 요청하지 않고 회원번호만 받습니다.

사용자 결정에 따라 카카오맵 API는 활성화하지 않았습니다. JavaScript 키는 배포·로컬 환경에서 제거했고, 귀가 장소의 외부 카카오맵 검색 링크는 유지합니다. 지도 API 활성화 시 첫 활성 앱에만 제공되는 일간 무료 쿼터의 배정을 다른 앱으로 옮길 수 없다는 안내가 있으므로 사용자가 다시 요청하기 전에는 켜지 않습니다.

## 앱에 등록할 주소

- 서비스 웹 주소: `https://eoulleong.vercel.app`
- 카카오 로그인 Redirect URI: `https://eoulleong.vercel.app/api/kakao-callback`
- JavaScript SDK 허용 도메인: `https://eoulleong.vercel.app`
- 로컬 테스트 시 도메인 `http://127.0.0.1:5174`, Redirect URI `http://127.0.0.1:5174/api/kakao-callback`도 추가합니다.

[카카오 Developers 앱](https://developers.kakao.com/console/app)에서 새 앱 생성 → 카카오 로그인 활성화 → REST API 키의 Redirect URI 등록 → JavaScript 키의 SDK 도메인 등록을 진행합니다. 지도 API 사용 권한도 확인합니다. 메뉴 위치가 바뀌면 아래 공식 문서의 설정 안내를 따릅니다.

이메일, 실명, 전화번호, 친구 목록은 요청하지 않습니다. 서비스 내부 식별자만 사용하며 모임 별명은 별도로 정합니다. 신규 앱의 테스트 사용자/서비스 공개 제한 여부도 확인합니다.

## 배포 환경 변수

Vercel의 eoulleong 프로젝트 → Settings → Environment Variables → Production에 등록합니다. 키를 채팅에 보내지 마세요.

| 이름 | 값 |
| --- | --- |
| KAKAO_REST_API_KEY | 카카오 앱 REST API 키 |
| KAKAO_CLIENT_SECRET | REST API 키에 대응하는 활성화된 클라이언트 시크릿 |
| KAKAO_JAVASCRIPT_KEY | 같은 앱의 JavaScript 키 |
| APP_ORIGIN | https://eoulleong.vercel.app |
| SESSION_SECRET | 서버 세션 서명용 32자 이상 난수, 카카오 키와 별개 |

APP_ORIGIN과 SESSION_SECRET은 이미 설정돼 있습니다. 현재 로그인용 두 키와 APP_ORIGIN, SESSION_SECRET은 Production에 등록돼 있습니다. KAKAO_JAVASCRIPT_KEY는 앱 내 지도 활성화를 다시 결정할 때만 등록합니다. JavaScript 키만 브라우저에 전달하고 REST API 키·시크릿·로그인 토큰은 브라우저 저장소로 보내지 않습니다.

로컬 테스트는 `.env.local`에 같은 이름을 등록하되 APP_ORIGIN을 `http://127.0.0.1:5174`로 바꾸고 개발 서버를 다시 시작합니다. `.env.local`은 배포 파일에 포함하지 않습니다.

## 확인할 흐름

1. 참여 정보 또는 내 정보에서 ‘카카오로 시작하기’ 선택.
2. 카카오 동의 후 돌아와 별명과 참여 정보 입력.
3. 참여 신청 → 귀가 신청 → 역/건물 이름 검색 → 지도에서 선택한 장소 확인 → 신청 저장.
4. 귀가 신청 수정 시 선택 장소가 유지되는지 확인.
5. 로그아웃 후 다른 계정의 참여 정보가 표시되지 않는지 확인.
6. 카카오 동의 취소·로그인 실패 시 재시도 안내 확인.

로그인은 계정 식별만 제공합니다. 모임·참여·귀가 정보는 여전히 해당 계정의 이 브라우저에만 저장됩니다. 여러 기기 간 공유, 실제 운영자 연결, 실시간 위치 추적, 자동 경로 매칭, 카풀 확정은 구현하지 않았습니다. 실제 서비스 운영 전 공유 데이터베이스와 운영자 권한 분리가 필요합니다. 기존 체험 정보는 게스트 공간에 보존되며 카카오 계정으로 자동 복사하지 않습니다.

출발 장소 ‘옥천 청년센터 앞’은 기존 체험 일정의 예시입니다. 실제 모임 게시 시 정확한 운영 장소를 확정해야 합니다. 지도는 검색 결과로 좌표를 선택하며 임의 좌표를 실제 승하차 장소로 등록하지 않습니다. 지역 거점 검색 링크는 옥천역·대전 판암역·대전역을 제공합니다. 요금·운행 시간·차량 경로를 추정해 표시하지 않습니다.

공식 문서: [카카오 로그인 REST API](https://developers.kakao.com/docs/latest/ko/kakaologin/rest-api), [카카오맵 JavaScript API](https://apis.map.kakao.com/web/guide/).
