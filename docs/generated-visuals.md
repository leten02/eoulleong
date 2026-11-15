# 사진 중심 홈 · 생성 이미지

2026-11-13. 사용자가 제공한 Meetup/Mobbin 화면을 구성 참고로 사용했습니다. 검색 → 날짜 → 활동 종류 → 큰 사진 카드 순서로 바꾸고, 기존 가입·참여·귀가 로직에 연결했습니다. 배너용 SVG 풍경은 홈에서 제거했습니다.

모든 새 활동 사진은 내장 `image_gen` 도구로 새로 생성했습니다. 실제 행사나 실제 참여자를 촬영한 사진이 아닙니다. 생성 원본을 아래 프로젝트 경로로 복사해 사용하며 상세 화면에도 예시임을 표시합니다.

- `public/generated/okcheon-dinner.png`
- `public/generated/okcheon-boardgames.png`
- `public/generated/okcheon-walk.png`

## 최종 프롬프트

### 저녁 식사

Use case: photorealistic-natural. Asset type: landscape event cover photograph for a Korean local community mobile app, approximately 3:2 composition. Create a candid editorial photograph of four Korean young adults in their twenties and early thirties sharing a simple after-work dinner in a small unpretentious Korean neighborhood restaurant in Okcheon. A wooden table with realistic Korean home-style dishes, rice bowls, soup, banchan and water cups; casual workday clothing, relaxed conversation, genuine unposed expressions. Camera from a nearby seat, slightly high diagonal angle showing the table and people around it, crop comfortably for a wide mobile event card. One person wearing a muted grape-purple knit cardigan, other clothes neutral. Authentic everyday Korean small-town life, warm early evening window light, mild 35mm film texture, documentary photography with imperfect lived-in details. No corporate stock photo posing, no raised toasts, no alcohol focus, no dramatic orange cinematic lighting, no lavish restaurant, no cartoon, no illustration, no text, no lettering, no watermark. Natural human proportions, anatomically correct hands, calm appetizing food colors. This is a newly generated illustrative event image, not a photo of any actual event.

### 보드게임

Use case: photorealistic-natural. Asset type: landscape 3:2 editorial cover photograph for a small Korean community evening program. Candid documentary photograph of Korean young adults in casual everyday clothes playing a simple colorful wooden block stacking game together at a wooden table in a modest cozy community center in a small Korean town after work. Three or four people seated casually, a hand carefully placing a wooden block, others following with amused warm expressions, paper cups of tea, a notebook and a few game pieces, unposed lived-in room, soft evening light, subtle grain and realistic detail, natural neutral colors with a small grape-purple accent in a cardigan or cup. Frame medium-wide from table level, make the game and shared activity the focus rather than formal portraits. No logos, no readable text, no lettering, no watermarks, no posed corporate stockphoto look, no excessive neon colors, no unrealistic perfect smiles, no surreal hands. This should be an inviting everyday photograph that feels plausible and modest, not an advertising campaign. An illustrative generated scene, not any actual event.

### 산책

Use case: photorealistic-natural. Asset: wide 3:2 event-cover documentary photograph, no text. Four Korean young adults in everyday casual autumn clothes taking an easy after-dinner walk together beside a small neighborhood stream in a modest Korean small town reminiscent of Okcheon. Photograph from slightly behind and beside them, showing relaxed conversation and the setting, not posed portraits. A simple paved streamside path, low rail, reeds and ginkgo leaves, low-rise neighborhood houses in the distance, gentle early-evening blue-hour sky and a few warm street lamps just turning on. One subtle grape purple clothing accent, otherwise navy beige and gray. Realistic Korean small-town environment, no famous landmarks or recognizable signs, no mountain fantasy, no big-city skyline. Natural low-contrast 35mm candid lifestyle photography with a little grain, calm friendly unpretentious mood. Correct human proportions and limb placement, no synchronized walking or advertising poses, no lens flare, no illustration, no cartoon, no text, no watermark. This is an illustrative generated scene rather than documentation of a real gathering.

## 구성과 기능

세 카드는 서로 다른 모집 건수가 아니라 11월 18일 같은 남는 날의 선택 활동입니다. 선택한 활동은 상세 화면 → 참여 신청 폼 → 내 저녁에 전달됩니다. 날짜·종류·검색·저장 필터는 실제 표시 결과를 바꿉니다. 이번 주에는 예시 일정이 없으므로 빈 결과와 다음 일정 안내를 표시합니다. 생성 사진은 프로덕션 오프라인 캐시에도 포함됩니다.
