export const activityIdeas = [
  {
    id: "dinner",
    activity: "같이 저녁 먹기",
    title: "퇴근하고 밥 한 끼",
    description: "저녁 먹으며 오늘 있었던 이야기",
    motion: "meal",
    capacity: 6,
    duration: 90,
    cost: "식사 각자 부담",
  },
  {
    id: "walk",
    activity: "동네 한 바퀴",
    title: "가볍게, 동네 한 바퀴",
    description: "나란히 걸으며 천천히 친해져요",
    motion: "walk",
    capacity: 4,
    duration: 40,
    cost: "별도 참가비 없음",
  },
  {
    id: "coffee",
    activity: "커피와 수다",
    title: "커피 한 잔, 같이",
    description: "한 시간쯤 편하게 수다 떨어요",
    motion: "wave",
    capacity: 4,
    duration: 60,
    cost: "음료 각자 부담",
  },
  {
    id: "exercise",
    activity: "같이 운동하기",
    title: "같이 땀 흘리기",
    description: "배드민턴·러닝·홈트, 가볍게 같이 움직여요",
    motion: "cheer",
    capacity: 6,
    duration: 60,
    cost: "장소 이용료 확인 후 안내",
  },
  {
    id: "games",
    activity: "보드게임 한 판",
    title: "한 판 하며 어울렁",
    description: "처음 만나도 게임부터 가볍게",
    motion: "cheer",
    capacity: 6,
    duration: 90,
    cost: "장소·게임 이용료 확인 후 안내",
  },
] as const;
export type ActivityIdea = (typeof activityIdeas)[number];
export function activityIdea(id: unknown): ActivityIdea | null {
  return activityIdeas.find((idea) => idea.id === id) || null;
}
export function ideaSchedule(duration: number, now = Date.now()) {
  const local = new Date(now + 9 * 3600000);
  if (local.getUTCHours() * 60 + local.getUTCMinutes() >= 18 * 60 + 30)
    local.setUTCDate(local.getUTCDate() + 1);
  const format = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return {
    date: local.toISOString().slice(0, 10),
    start: "18:30",
    end: format(18 * 60 + 30 + duration),
    returnTime: format(18 * 60 + 50 + duration),
  };
}
