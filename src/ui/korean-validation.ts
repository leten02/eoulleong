// Browsers show their own (often English) messages for required/min/max/length rules.
// Swap them for short Korean ones everywhere, without touching each form.
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const isField = (t: EventTarget | null): t is Field =>
  t instanceof HTMLInputElement ||
  t instanceof HTMLSelectElement ||
  t instanceof HTMLTextAreaElement;

export function koreanMessage(el: Field): string {
  const v = el.validity;
  if (v.valueMissing)
    return el instanceof HTMLSelectElement
      ? "하나를 골라 주세요."
      : el.type === "checkbox"
        ? "확인하고 체크해 주세요."
        : el.type === "date" || el.type === "time" || el.type === "datetime-local"
          ? "날짜와 시간을 골라 주세요."
          : "이 칸을 채워 주세요.";
  if (v.tooShort && "minLength" in el) return `${el.minLength}자 이상 적어 주세요.`;
  if (v.tooLong && "maxLength" in el) return `${el.maxLength}자까지 적을 수 있어요.`;
  if (el instanceof HTMLInputElement) {
    const timeLike = el.type === "date" || el.type === "time" || el.type === "datetime-local";
    if (v.rangeUnderflow)
      return timeLike
        ? "이미 지난 시간이에요. 이후 시간으로 골라 주세요."
        : `${el.min} 이상으로 적어 주세요.`;
    if (v.rangeOverflow)
      return timeLike
        ? "너무 먼 날짜예요. 더 가까운 날로 골라 주세요."
        : `${el.max} 이하로 적어 주세요.`;
    if (v.stepMismatch)
      return timeLike ? "시간을 다시 골라 주세요." : `${el.step} 단위로 적어 주세요.`;
    if (v.badInput) return "숫자로 적어 주세요.";
    if (v.typeMismatch)
      return el.type === "url"
        ? "https://로 시작하는 주소를 적어 주세요."
        : el.type === "email"
          ? "이메일 형식으로 적어 주세요."
          : "형식에 맞게 적어 주세요.";
  }
  if (v.patternMismatch) return el.title || "형식에 맞게 적어 주세요.";
  return "";
}

export function installKoreanValidation(doc: Document = document) {
  doc.addEventListener(
    "invalid",
    (e) => {
      const el = e.target;
      if (isField(el) && !el.validity.customError) {
        const m = koreanMessage(el);
        if (m) el.setCustomValidity(m);
      }
    },
    true,
  );
  const clear = (e: Event) => {
    if (isField(e.target)) e.target.setCustomValidity("");
  };
  doc.addEventListener("input", clear, true);
  doc.addEventListener("change", clear, true);
  // Before a submit (click or Enter), drop old messages so fields fixed by buttons/tiles are re-checked fresh.
  doc.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element | null)?.closest?.(
        "button,input[type=submit]",
      ) as HTMLButtonElement | null;
      const f = b?.form;
      if (f) for (const el of Array.from(f.elements)) if (isField(el)) el.setCustomValidity("");
    },
    true,
  );
}

// "YYYY-MM-DDTHH:MM" for right now on this device, for min= on date/time inputs so past times can't be picked.
export const nowForInput = (now = Date.now()) =>
  new Date(now - new Date(now).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
