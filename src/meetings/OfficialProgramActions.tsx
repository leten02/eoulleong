import { ExternalLink } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { programDeadline, programRecruiting, programRegistration } from "./official-programs";

// The one primary action: apply on the organizer's own form.
export default function OfficialProgramActions({ event }: { event: CommunityEvent }) {
  const program = event.external;
  if (!program) return null;
  const deadline = programDeadline(program);
  return (
    <div className="official-program-actions">
      {programRecruiting(program) ? (
        <a
          className="btn primary"
          href={program.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {program.publisher}에서 신청하기
          {deadline && <span className="official-program-dday">{deadline}</span>}
          <ExternalLink size={16} />
        </a>
      ) : (
        <p>
          {programRegistration(program) === "upcoming"
            ? "아직 신청 기간 전이에요."
            : "신청이 마감됐어요."}
        </p>
      )}
    </div>
  );
}
