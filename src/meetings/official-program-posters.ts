import type { OfficialProgram } from "../api/community-types";

// Original recruitment artwork checked against the official post; never substitute
// another class's poster when an organizer has not published one for this event.
export const officialProgramPosters = {
  "https://form.naver.com/response/8sqLTNVdSIl": {
    src: "/official-programs/ok-youth/meal.jpg",
    width: 1123,
    height: 1512,
    alt: "청년이랑 12월 7일 한 끼 밥상 모집 포스터",
    sourceUrl: "https://www.instagram.com/ok.youth/p/DgOkrKLAZa4/",
    credit: "청년이랑 @ok.youth",
    checkedAt: "2026-11-29",
  },
  "https://form.naver.com/response/7fAI1ueXKjr": {
    src: "/official-programs/ok-youth/ring.jpg",
    width: 1055,
    height: 1421,
    alt: "청년이랑 12월 8일 옥코어 레진반지 클래스 모집 포스터",
    sourceUrl: "https://www.instagram.com/ok.youth/p/DgOkRBcAQSg/",
    credit: "청년이랑 @ok.youth",
    checkedAt: "2026-11-29",
  },
} as const;

export function officialProgramPoster(program: OfficialProgram) {
  if (program.publisher !== "청년이랑") return null;
  const poster = officialProgramPosters[program.applyUrl as keyof typeof officialProgramPosters];
  return poster?.sourceUrl === program.sourceUrl ? poster : null;
}
