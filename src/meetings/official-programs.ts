import type { OfficialProgram } from "../api/community-types";
import { koreanToday } from "../lib/time";

export function programRecruiting(program: OfficialProgram, now = Date.now()) {
  return programRegistration(program, now) === "open";
}
export function programRegistration(
  program: OfficialProgram,
  now = Date.now(),
): "upcoming" | "open" | "closed" {
  const today = koreanToday(now);
  if (program.registrationStart && program.registrationStart > today) return "upcoming";
  return program.registrationEnd && program.registrationEnd < today ? "closed" : "open";
}
export function programStatusLabel(program: OfficialProgram, now = Date.now()) {
  const state = programRegistration(program, now);
  return state === "upcoming" ? "모집 예정" : state === "closed" ? "모집 마감" : "공식 모집";
}

export function programQuota(capacity: number) {
  return capacity > 0
    ? `모집 ${capacity}명 · 신청 현황은 공식 안내에서`
    : "신청 현황은 공식 안내에서";
}

/** "D-3", "오늘 마감" or "마감" for the official application deadline; null when none is announced. */
export function programDeadline(program: OfficialProgram, now = Date.now()) {
  if (!program.registrationEnd) return null;
  const days = Math.round(
    (Date.parse(program.registrationEnd) - Date.parse(koreanToday(now))) / 86400e3,
  );
  return days < 0 ? "마감" : days === 0 ? "오늘 마감" : `D-${days}`;
}
