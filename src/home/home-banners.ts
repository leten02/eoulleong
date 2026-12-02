import type { BoardPost, CommunityEvent } from "../api/community-types";
import { officialProgramPoster } from "../meetings/official-program-posters";
import { programRecruiting } from "../meetings/official-programs";
import { homeCompanionList, homeNews } from "./home-feed";

export type HomeBanner = {
  id: string;
  theme: "ring" | "meal" | "center";
  title: [string, string];
  image: string;
  mobileImage?: string;
  credit: string;
} & ({ event: CommunityEvent; post?: never } | { post: BoardPost; event?: never });

/** Only live, source-matched content: no fallback examples or expired recruitment. */
export function homeBanners(
  events: readonly CommunityEvent[],
  posts: readonly BoardPost[],
  now = Date.now(),
): HomeBanner[] {
  const result: HomeBanner[] = [];
  for (const event of homeCompanionList(events, now)) {
    const program = event.external;
    if (!program || !programRecruiting(program, now)) continue;
    const poster = officialProgramPoster(program);
    // Campaign art exists only for 청년이랑's meal and ring classes; other programs stay in the lists.
    if (!poster || !/\/ok-youth\/(meal|ring)\.jpg$/.test(poster.src)) continue;
    const ring = poster.src.endsWith("/ring.jpg");
    result.push({
      id: event.id,
      theme: ring ? "ring" : "meal",
      title: ring ? ["내 손으로 만드는", "나만의 옥빛 반지."] : ["함께 만들고,", "같이 먹는 저녁."],
      image: `/home/campaigns/${ring ? "ring" : "meal"}-web.webp`,
      mobileImage: `/home/campaigns/${ring ? "ring" : "meal"}-mobile.webp`,
      credit: "배너용 연출 이미지",
      event,
    });
  }
  result.sort((a, b) => Number(b.theme === "ring") - Number(a.theme === "ring"));
  const center = homeNews(posts, now).find(
    (post) => post.policy?.cover === "youth-center" && /청년이랑/.test(post.title),
  );
  if (center) {
    result.push({
      id: center.id,
      theme: "center",
      title: ["옥천에서 만날 곳,", "청년이랑."],
      image: "/policy/youth-center.jpg",
      credit: "옥천군 · 개소식 자료 사진",
      post: center,
    });
  }
  return result;
}
