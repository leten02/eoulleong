import { ArrowRight } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { dateText } from "../lib/time";
import "./home-next-meeting.css";

export default function HomeNextMeeting({
  event,
  onOpen,
}: {
  event: CommunityEvent;
  onOpen: () => void;
}) {
  const schedule = event.order?.scheduleTbd
    ? "날짜 조율 중"
    : `${event.date.slice(5).replace("-", ".")} ${event.start}`;
  const fullSchedule = event.order?.scheduleTbd
    ? schedule
    : `${dateText(event.date)} ${event.start}`;
  return (
    <button
      type="button"
      className="home-resume"
      aria-label={`내 다음 약속 · ${fullSchedule} · ${event.title} · 대기실로 이동`}
      onClick={onOpen}
    >
      <span className="home-resume-label">다음 약속</span>
      {event.order?.scheduleTbd ? (
        <span className="home-resume-date">{schedule}</span>
      ) : (
        <time className="home-resume-date" dateTime={event.startsAt}>
          {schedule}
        </time>
      )}
      <strong title={event.title}>{event.title}</strong>
      <span className="home-resume-action">
        <span>대기실</span>
        <ArrowRight size={17} />
      </span>
    </button>
  );
}
