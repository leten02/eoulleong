import type { PublicPlace } from "../map/places";
export type Gathering = {
  id: string;
  date: string;
  start: string;
  end: string;
  rideTimes: string[];
  title: string;
  meetingPoint: string;
  meetingLocation?: PublicPlace | null;
  activity: string;
  capacity: number;
  cost: string;
  source: "example" | "operator" | "member";
};
export function dateText(date: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "Asia/Seoul",
  }).format(new Date(date + "T12:00:00+09:00"));
}
export function gatheringImage(event: Gathering) {
  return event.activity === "보드게임 한 판"
    ? "/generated/cute-games.png"
    : event.activity === "동네 한 바퀴"
      ? "/generated/cute-walk.png"
      : event.activity === "커피와 수다"
        ? "/generated/cute-coffee.png"
        : event.activity === "같이 운동하기"
          ? "/generated/cute-exercise.svg"
          : "/generated/cute-dinner.png";
}
