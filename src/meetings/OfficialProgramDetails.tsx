import { CalendarDays, MapPin, Users } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import OfficialProgramPoster from "./OfficialProgramPoster";
import ProgramCompanions from "./ProgramCompanions";
import MeetingCoverFigure from "./MeetingCoverFigure";
import { officialProgramPoster } from "./official-program-posters";
import { dateText } from "../lib/time";
import { kakaoPlaceLink } from "../map/places";
import { programQuota, programStatusLabel } from "./official-programs";

export default function OfficialProgramDetails({ event }: { event: CommunityEvent }) {
  const program = event.external;
  if (!program) return null;
  return (
    <section className="official-program-details">
      <span className="official-program-label">
        운영: {program.publisher} · 동행 찾기: 어울렁 · {programStatusLabel(program)}
      </span>
      <h3>{event.title}</h3>
      <p className="official-program-summary">{event.description}</p>
      <ProgramCompanions event={event} />
      {officialProgramPoster(program) ? (
        <OfficialProgramPoster program={program} />
      ) : (
        <MeetingCoverFigure event={event} />
      )}
      <dl className="official-program-facts">
        <div>
          <dt>
            <CalendarDays size={17} />
            일시
          </dt>
          <dd>
            {dateText(event.date)} {event.start}–{event.end}
          </dd>
        </div>
        <div>
          <dt>
            <MapPin size={17} />
            장소
          </dt>
          <dd>
            {event.meetingPoint}
            <small>{event.meetingLocation?.address}</small>
            <a
              href={kakaoPlaceLink(event.meetingPoint, event.meetingLocation)}
              target="_blank"
              rel="noopener noreferrer"
            >
              장소 지도 ↗
            </a>
          </dd>
        </div>
        <div>
          <dt>
            <Users size={17} />
            모집
          </dt>
          <dd>{programQuota(event.capacity)}</dd>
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
        청년이랑 공식 신청 후 선정 안내를 받아야 해요. 어울렁에서는 신청서나 개인정보를 대신 받지
        않아요.
      </p>
      <small className="official-program-checked">
        {program.checkedAt.slice(0, 10)} 공식 안내 확인 · 실제 접수·선정 여부는 주최 측 안내가
        기준이에요.
      </small>
    </section>
  );
}
