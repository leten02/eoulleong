import type { CommunityEvent } from "../api/community-types";

const covers = {
  "mochi-network": "초코 찹쌀떡을 함께 만드는 모임 분위기",
  dinner: "함께 음식을 나누는 식사 모임 분위기",
  boardgames: "카페에서 보드게임을 하는 모임 분위기",
  coffee: "동네 카페에서 커피와 대화를 나누는 분위기",
  walk: "하천 산책길을 함께 걷는 모임 분위기",
  badminton: "실내 코트에서 배드민턴을 하는 모임 분위기",
} as const;

export function meetingCover(event: CommunityEvent) {
  const subject = [event.activity, event.title, event.order?.item || ""].join(" ");
  const coffeeActivity = /커피|수다|대화/.test(event.activity);
  const id: keyof typeof covers = /찹쌀떡|네트워크 파티/.test(subject)
    ? "mochi-network"
    : /보드게임/.test(subject)
      ? "boardgames"
      : /배드민턴|운동|스포츠/.test(subject)
        ? "badminton"
        : /산책|한 바퀴|걷기|러닝/.test(subject)
          ? "walk"
          : coffeeActivity
            ? "coffee"
            : /밥|식사|저녁|요리|도시락|반찬|나눠 먹/.test(subject)
              ? "dinner"
              : "coffee";
  return { src: `/meetings/covers-v1/${id}.jpg`, alt: `AI 생성 이미지 · ${covers[id]}`, id };
}
