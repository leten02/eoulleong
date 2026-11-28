import type { CommunityEvent } from "../api/community-types";
import MeetingCoverImage from "./MeetingCoverImage";

export default function MeetingCoverFigure({ event }: { event: CommunityEvent }) {
  return (
    <figure className="meeting-cover-figure">
      <MeetingCoverImage event={event} />
      <figcaption>주제를 표현한 AI 이미지예요. 실제 행사·장소 사진은 아니에요.</figcaption>
    </figure>
  );
}
