import { ExternalLink } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { programRecruiting, programRegistration } from "./official-programs";

export default function OfficialProgramActions({ event }: { event: CommunityEvent }) {
  const program = event.external;
  if (!program) return null;
  const open = programRecruiting(program);
  return (
    <div className="official-program-actions">
      {open ? (
        <a
          className="btn primary"
          href={program.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          청년이랑 공식 폼에서 신청 <ExternalLink size={16} />
        </a>
      ) : (
        <p>
          {programRegistration(program) === "upcoming"
            ? "아직 안내된 모집 기간 전이에요."
            : "안내된 모집 기한이 지났어요."}
        </p>
      )}
      <a className="text-link" href={program.sourceUrl} target="_blank" rel="noopener noreferrer">
        모집 원문 보기 ↗
      </a>
    </div>
  );
}
