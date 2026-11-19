> 현재 통합 기준은 [디자인 시스템 v1](design-system.md)입니다. 아래는 색상 결정 및 검증 이력이며, 이후 바뀐 페이지 배경·사용 규칙은 통합 기준을 따릅니다.

# 어울렁 색상 시스템

2026-11-13 · 프로젝트 고유 팔레트

색은 그림 속 친구들과 연결하되 화면의 내용을 이해하는 보조 수단으로 쓴다. 카드와 입력은 흰색, 본문과 제목은 짙은 중립색을 기본으로 유지한다. 카테고리·상태는 항상 이름이나 아이콘을 함께 표시한다.

| 계열 | 대표 색 | 글씨색 | 옅은 배경 | 경계선 | 역할 |
|---|---|---|---|---|---|
| 포도 | `#7b3694` | `#622477` | `#f1e8f6` | `#d9c1e4` | 브랜드, 주요 행동, 선택과 현재 단계 |
| 잎사귀 | `#789883` | `#315e48` | `#edf5ef` | `#c7dccd` | 이웃 소개, 산책, 참여·연결 완료 |
| 살구 | `#efa56e` | `#8c4828` | `#fff1e7` | `#efd2bc` | 식사와 커피, 동네 가게와 혜택 |
| 하늘 | `#7cabc6` | `#315e7d` | `#edf5fb` | `#c5dbea` | 귀가와 이동 안내 |

## 사용 규칙

- 대표색은 장식과 작은 아이콘에 사용한다. 작은 글씨에는 각 계열의 짙은 글씨색을 사용한다.
- 홈의 어울렁 참여 버튼은 포도색이다. 귀가 신청은 짙은 파랑, 이웃 화면의 참여는 초록을 사용한다. 활동 상세의 희망 담기는 해당 활동 색을 사용하며 버튼 이름으로 행동을 명시한다.
- 보조색은 작은 아이콘, 분류 이름, 상태 글씨와 일러스트에 쓴다. 설명 문단에 색 배경과 유색 테두리를 함께 두른 박스를 사용하지 않는다. 안내 영역은 여백과 얇은 중립색 구분선으로 나눈다. 전체 페이지 배경은 중립색이다.
- 식사·산책 같은 활동 분류는 활동 이름과 함께 색을 표시한다. 희망에 담긴 상태는 공통 포도색 경계선과 체크로 별도 표시한다.
- 참여 전 미리보기, 확인 중, 완료 같은 상태는 문구로 구분한다. 녹색 완료 배지를 미확정 상태에 사용하지 않는다.
- 경고·오류는 기존 기능 상태 토큰을 유지하며 살구색을 오류색으로 사용하지 않는다.

## 구현

`src/styles/tokens.css`에 네 계열과 의미별 `--color-community-*`, `--color-food-*`, `--color-ride-*` 토큰을 정의했다. `src/styles/base.css`의 color-roles 구역에서 화면에 역할별로 적용한다. 입력칸의 중립색 테두리와 선택 상태 표시는 유지하고, 안내 박스의 장식용 색 테두리와 배경은 제거했다. 새 컴포넌트도 같은 의미별 토큰을 재사용한다.

## 확인 결과

글씨색/옅은 배경의 대비를 WCAG 상대 휘도 식으로 계산했다. 잎사귀 6.69:1, 살구 6.18:1, 하늘 6.29:1, 포도 8.64:1이다. 모두 일반 텍스트 기준 4.5:1 이상이다. 대표 장식색을 글씨색으로 썼을 때의 대비를 뜻하지 않는다.

Chromium 390×844에서 활동 카드와 귀가 화면을 시각 확인했고, 홈·귀가·혜택의 렌더링된 글씨 대비를 점검했다. 320×740에서 홈 활동 카드와 혜택 화면의 가로 넘침이 없었다. 전체 접근성 준수 판정을 뜻하지 않는다.

## 11월 13일 추가 정리

이웃 미리보기, 귀가 소개와 신청 요약, 가입·참여·귀가 안내, 활동 분류와 운영 안내를 박스 대신 문단·행·구분선으로 정리했다. 선택지는 라디오와 밑줄로 표시하며 선택 배경을 덧칠하지 않는다. 입력과 실제 콘텐츠 카드의 경계는 기능상 필요할 때만 유지한다.

## 색의 역할을 행동까지 확장

보조색이 장식에만 머물지 않도록 귀가 버튼·선택 탭은 파랑, 이웃 화면은 초록, 혜택과 식사·커피 링크는 살구의 짙은 색으로 통일했다. 활동 카드의 선택 경계와 체크도 해당 활동 색을 쓴다. 보드게임은 파랑, 산책은 초록, 식사와 커피는 살구를 쓴다. 홈의 인사 캐릭터는 살구 친구로 표시해 첫 화면의 보라색 비중을 줄였다. 색 배경에 진한 테두리를 두른 안내 박스는 추가하지 않는다.

## 2026-11-14 글자색·문구·스크롤·브랜드 정리

화면별 회색을 반복 지정하던 부분 위에 공통 글자 역할을 적용했다. 이 값은 어울렁에서 직접 정한 제품 토큰이며 외부 브랜드의 공식 토큰을 뜻하지 않는다.

| 역할 | 값 | 용도 |
| --- | --- | --- |
| text-strong | #20262e | 제목·입력값·폼 라벨 |
| text-body | #303944 | 본문·탐색 메뉴·정보 값 |
| text-support | #46515e | 선택 항목·예시 표시·짧은 주의사항 |
| text-placeholder | #505b68 | 입력 예시 |

출처: `src/styles/base.css`의 typography 구역. 1440px Chromium에서 홈·내 어울렁·대기실·귀가·혜택·내 정보·운영자 화면의 표시되는 텍스트 요소를 계산된 글자색·배경색으로 점검했고, 일반 글자 4.5:1/큰 글자 3:1 기준 미달이 없었다. 편집 폼에서도 같은 검사를 수행했다. 이 검사는 전체 접근성 인증이나 실제 휴대폰 화면의 명암 검증을 뜻하지 않는다. 숫자·선택 항목의 의미를 줄이기 위해 글자 자체를 흐리게 하지 않는다.

문구는 가입·참여·귀가 신청의 동작을 직접 적도록 줄였다. PC 상단의 중복 지역 표기와 현재 날짜를 제거했다. 모임의 실제 날짜·장소·비용과 체험/비공개 범위는 유지했다.

팝업은 둥근 바깥 dialog가 내용을 잘라주고 `.modal-scroll`만 스크롤한다. PC의 스크롤바는 팝업 내부의 얇은 막대로, 휴대폰은 터치 스크롤로 표시한다. 제목과 닫기 버튼은 스크롤 중에도 유지한다. 키보드 PageDown·Escape, 내용 스크롤, 닫기 버튼 위치를 확인했다.

로고의 단일 원본은 `public/brand-mark.svg`다. PC·모바일 로고와 SVG 파비콘이 이 파일을 직접 사용한다. PNG 아이콘(192/512px)과 Apple 아이콘(180px)은 같은 원본에서 `node scripts/generate-brand-icons.mjs`로 생성한다. 별도의 흰색 로고/보라색 바탕 마크를 사용하지 않는다.

소개 화면은 ‘퇴근하고, 같이 어울렁.’ 한 문장, 기존 포도 캐릭터, ‘이번 어울렁 보기’ 버튼으로 단순화했다. 홈의 ‘어울렁 소개’에서 열 수 있으며 강제로 대기시키거나 자동 재생하지 않는다. 휴대폰은 화면 전체, PC는 중앙 소개 창으로 표시한다. 버튼을 누르면 소개 창을 닫고 실제 모임 카드로 스크롤·키보드 포커스를 옮긴다. 390×844 및 1440×1000에서 화면 크기, 닫기, 대비, 버튼 이동을 확인했다.

### Original character exports and intro sequence

Keep the original pear-shaped paper-textured mascot. New silhouette concepts were rejected and are not used. `public/characters/{grape,apricot,sage}.png` are individual transparent exports of the original artwork and its existing CSS color variants. `scripts/export-characters.mjs` reproduces them through the browser canvas using the original filters; no new drawing is involved. `FriendAvatar` uses these exports without a second CSS color filter. Download bundle: `output/eoulleong-original-characters.zip`.

First home visit shows the shared logo briefly (one second), then transitions into the approved “퇴근하고, 같이 어울렁.” screen with the original large mascot. Closing or continuing stores `eoulleong-intro-seen`. The home introduction link replays it. Auth resume is excluded; reduced motion skips the transition. No artificial loading indicator or forced delay before closing. The CTA moves focus to the gathering action. The intro's approved layout and wording remain unchanged.

The user reaffirmed the original rounded, leaf-topped waving character on 2026-11-14. Its canonical file is now `public/characters/eoulleong.png`, copied byte-for-byte from the approved original. Every single-character illustration, default picker character, and intro uses this path. The visible choice is named “어울렁 친구”; the internal `grape` identifier remains solely to preserve existing participation settings. The obsolete `characters/grape.png` file was removed. Color variants retain this same silhouette. Updated download bundle: `output/eoulleong-characters.zip`.
