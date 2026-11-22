// One clear reason at a time instead of a catch-all message.
export function orderProblem(
  d: { minimum: number; maximum: number; tbd: boolean; start: string; end: string },
  deadline: string,
  startsAt: string,
  now = Date.now(),
): string {
  if (d.maximum < d.minimum) return `최대 수량은 최소 수량(${d.minimum}) 이상이어야 해요.`;
  if (d.tbd) return "";
  if (Date.parse(startsAt) <= now)
    return "이용 날짜와 시작 시간이 이미 지났어요. 이후로 골라 주세요.";
  if (d.end <= d.start) return "마무리 시간은 시작 시간보다 늦어야 해요.";
  if (Date.parse(deadline) <= now) return "신청 마감이 이미 지났어요. 지금 이후로 골라 주세요.";
  if (Date.parse(deadline) >= Date.parse(startsAt)) return "신청 마감은 이용 시작 전이어야 해요.";
  return "";
}
