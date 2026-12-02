import type { CommunityEvent } from "../api/community-types";
import OfficialProgramPoster from "./OfficialProgramPoster";
import ProgramCompanions from "./ProgramCompanions";
import MeetingCoverFigure from "./MeetingCoverFigure";
import { officialProgramPoster } from "./official-program-posters";
import "./meeting-experience.css";
import { dateText } from "../lib/time";
import { kakaoPlaceLink } from "../map/places";
import { programDeadline, programStatusLabel } from "./official-programs";

const monthDay = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;

// Four facts up top, the official fine print folded away. Applying happens in the footer.
export default function OfficialProgramDetails({ event }: { event: CommunityEvent }) {
  const program = event.external;
  if (!program) return null;
  const deadline = programDeadline(program);
  return (
    <section className="official-program-details">
      <div className="official-detail-visual">
        {" "}
        {officialProgramPoster(program) ? (
          <OfficialProgramPoster program={program} />
        ) : (
          <MeetingCoverFigure event={event} />
        )}
      </div>
      <span className="official-program-label">
        {program.publisher} · {programStatusLabel(program)}
      </span>
      <h3>{event.title}</h3>
      <p className="official-program-summary">{event.description}</p>
      <dl className="official-program-key">
        <div>
          <dt>언제</dt>
          <dd>
            {dateText(event.date)} {event.start}
          </dd>
        </div>
        <div>
          <dt>어디</dt>
          <dd>
            <a
              href={kakaoPlaceLink(event.meetingPoint, event.meetingLocation)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {event.meetingPoint} ↗
            </a>
          </dd>
        </div>
        <div>
          <dt>신청 마감</dt>
          <dd>
            {program.registrationEnd ? monthDay(program.registrationEnd) : "공식 안내 확인"}
            {deadline && deadline !== "마감" && <b>{deadline}</b>}
          </dd>
        </div>
        <div>
          <dt>모집</dt>
          <dd>{event.capacity > 0 ? `${event.capacity}명` : "공식 안내 확인"}</dd>
        </div>
      </dl>
      <ProgramCompanions event={event} />
      <details className="official-program-more">
        <summary>대상·참가비·선정 자세히</summary>
        <dl className="official-program-facts">
          <div>
            <dt>일시</dt>
            <dd>
              {dateText(event.date)} {event.start}–{event.end}
            </dd>
          </div>
          <div>
            <dt>주소</dt>
            <dd>{event.meetingLocation?.address || event.meetingPoint}</dd>
          </div>
          <div>
            <dt>신청 기간</dt>
            <dd>
              {program.registrationStart} ~ {program.registrationEnd}
            </dd>
          </div>
          <div>
            <dt>대상</dt>
            <dd>{program.eligibility}</dd>
          </div>
          <div>
            <dt>참가비</dt>
            <dd>{event.cost || "공식 안내에서 확인해 주세요."}</dd>
          </div>
          <div>
            <dt>선정</dt>
            <dd>{program.selection}</dd>
          </div>
          <div>
            <dt>변경·취소</dt>
            <dd>{program.cancellation}</dd>
          </div>
          <div>
            <dt>문의</dt>
            <dd>{program.contact}</dd>
          </div>
        </dl>
        <p className="official-program-note">
          신청과 선정은 주최 측({program.publisher})이 해요. 어울렁은 신청서나 개인정보를 대신 받지
          않아요. ({program.checkedAt.slice(0, 10)} 확인)
        </p>
        <a
          className="official-program-source"
          href={program.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          모집 원문 보기 ↗
        </a>
      </details>
    </section>
  );
}
