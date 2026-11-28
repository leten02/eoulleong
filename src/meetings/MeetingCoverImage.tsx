import { useState } from "react";
import type { CommunityEvent } from "../api/community-types";
import { officialProgramPoster } from "./official-program-posters";
import { meetingCover } from "./meeting-covers";
import "./meeting-covers.css";

// Official artwork takes precedence. Generated covers illustrate a topic and are
// explicitly distinguished from real photos of an organizer's venue or event.
export default function MeetingCoverImage({ event }: { event: CommunityEvent }) {
  const poster = event.external ? officialProgramPoster(event.external) : null;
  const cover = meetingCover(event);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const usePoster = poster && !failedSources.includes(poster.src);
  const image = usePoster ? poster : cover;
  if (failedSources.includes(image.src))
    return <span className="meeting-cover-unavailable">이미지를 불러오지 못했어요</span>;
  return (
    <span className={`meeting-cover-image ${usePoster ? "is-poster" : "is-generated"}`}>
      <img
        src={image.src}
        alt={image.alt}
        width={usePoster ? poster.width : 1122}
        height={usePoster ? poster.height : 1402}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSources((sources) => [...sources, image.src])}
      />
      {!usePoster && <small className="meeting-cover-credit">AI 이미지</small>}
    </span>
  );
}
