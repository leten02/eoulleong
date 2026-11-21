import { useState, useEffect, useRef, type FormEvent } from "react";
import { ArrowRight, ChevronLeft, Plus, Minus } from "lucide-react";
import type { CommunityEvent, CommunityUser } from "../api/community-types";
import {
  emptyPersona,
  normalizePersona,
  type ParticipationPersona,
} from "../characters/persona";
import SavedIdentity from "../characters/SavedIdentity";
import DisabledHint from "../ui/DisabledHint";
import { CharacterPrompt, SheetSteps } from "../ui/GuidedSheet";
import { money, hasMenu, itemsTotal, itemsText } from "./shared-orders";
export default function OrderReserveFlow({
  event,
  user,
  busy,
  onSubmit,
}: {
  event: CommunityEvent;
  user: CommunityUser;
  busy: boolean;
  onSubmit: (
    quantity: number,
    persona: ParticipationPersona,
    note: string,
    items: number[],
  ) => Promise<boolean>;
}) {
  const o = event.order!,
    maximum = Math.min(5, o.maximum - o.quantity + o.mine),
    key = `eoulleong-order-reserve:${user.id}:${event.id}`;
  const [saved] = useState(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(key) || "null");
      if (
        d?.expiresAt > Date.now() &&
        d.expiresAt < Date.now() + 1800001 &&
        Number.isInteger(d.quantity) &&
        d.quantity >= 1 &&
        d.quantity <= 5 &&
        typeof d.persona?.name === "string"
      )
        return d;
    } catch {}
    return null;
  });
  const [quantity, setQuantity] = useState(
      Math.min(saved?.quantity || o.mine || 1, Math.max(1, maximum)),
    ),
    [persona, setPersona] = useState<ParticipationPersona>(
      saved
        ? normalizePersona(saved.persona)
        : o.persona || user.lastPersona || emptyPersona(),
    ),
    [agreed, setAgreed] = useState(false),
    [note, setNote] = useState(o.myNote || ""),
    [step, setStep] = useState(1);
  // With menus, quantity is the sum of the per-menu counts.
  const menu = hasMenu(o);
  const [items, setItems] = useState<number[]>(() =>
    menu ? o.options!.map((_, i) => o.myItems?.[i] || 0) : [],
  );
  const picked = menu ? items.reduce((a, b) => a + b, 0) : quantity;
  const total = menu ? itemsTotal(o, items) : quantity * o.unitPrice;
  const bump = (i: number, d: number) =>
    setItems((list) => list.map((n, j) => (j === i ? Math.max(0, n + d) : n)));
  const body = useRef<HTMLDivElement>(null),
    prompt = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ quantity, persona, expiresAt: Date.now() + 1800000 }),
      );
    } catch {}
  }, [key, quantity, persona]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0, behavior: "instant" });
    prompt.current?.focus({ preventScroll: true });
  }, [step]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    if (
      busy ||
      !agreed ||
      !persona.name.trim() ||
      picked < 1 ||
      picked > maximum
    )
      return;
    if (await onSubmit(picked, persona, note.trim(), menu ? items : []))
      try {
        sessionStorage.removeItem(key);
      } catch {}
  }
  return (
    <form className="guided-flow" onSubmit={submit}>
      <SheetSteps current={step} />
      <div className="guided-body" ref={body}>
        <h3 className="sr-only" tabIndex={-1} ref={prompt}>
          {step === 1 ? "필요한 수량 선택" : "신청 내용 확인"}
        </h3>
        <CharacterPrompt
          text={step === 1 ? (menu ? "뭐 먹을래요?" : "얼마나 필요해요?") : "이렇게 같이 만나요."}
        />
        {step === 1 ? (
          <section className="guided-card">
            <h3>{o.item}</h3>
            <p>
              한 사람당 최대 {maximum}
              {o.unit}까지 골라요.
            </p>
            {maximum < 1 && (
              <p role="status">
                남은 수량이 없어요. 주문 내용을 다시 확인해 주세요.
              </p>
            )}
            {menu ? (
              <ul className="menu-picks" aria-label="메뉴 고르기">
                {o.options!.map((option, i) => (
                  <li key={option.name}>
                    <span>
                      <strong>{option.name}</strong>
                      <small>{money(option.price)}</small>
                    </span>
                    <div className="menu-stepper">
                      <button
                        type="button"
                        aria-label={`${option.name} 줄이기`}
                        disabled={!items[i] || busy}
                        onClick={() => bump(i, -1)}
                      >
                        <Minus size={16} />
                      </button>
                      <output aria-live="polite">{items[i] || 0}</output>
                      <button
                        type="button"
                        aria-label={`${option.name} 늘리기`}
                        disabled={picked >= maximum || busy}
                        onClick={() => bump(i, 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="guided-quantity">
              <button
                type="button"
                aria-label="수량 줄이기"
                disabled={quantity <= 1 || busy}
                onClick={() => setQuantity((q) => q - 1)}
              >
                <Minus size={20} />
              </button>
              <output aria-live="polite">
                {quantity}
                {o.unit}
              </output>
              <button
                type="button"
                aria-label="수량 늘리기"
                disabled={quantity >= maximum || busy}
                onClick={() => setQuantity((q) => q + 1)}
              >
                <Plus size={20} />
              </button>
            </div>
            )}
            <div className="guided-total">
              <span>{menu ? `${picked}${o.unit} · 예상 금액` : "예상 금액"}</span>
              <strong>{money(total)}</strong>
            </div>
          </section>
        ) : (
          <>
            <section className="guided-card">
              <p>{event.title}</p>
              <div className="guided-total">
                <strong>
                  {itemsText(o, items) || `${picked}${o.unit}`}
                </strong>
                <strong>{money(total)}</strong>
              </div>
            </section>
            <label className="order-note">
              내 옵션 · 선택
              <input
                maxLength={60}
                value={note}
                placeholder="예: 양념 반, 덜 맵게"
                onChange={(e) => setNote(e.target.value)}
              />
              <small>함께 신청한 사람들만 대기실에서 봐요.</small>
            </label>
            <SavedIdentity
              value={persona}
              onChange={setPersona}
              previous={user.lastPersona || undefined}
              nameLabel="대기실에서 쓸 별명"
            />
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={agreed}
                required
                onChange={(e) => setAgreed(e.target.checked)}
              />
              수량이 모여도 제공자 확인 전에는 진행이 확정되지 않는 점을
              확인했어요.
            </label>
          </>
        )}
        <p className="order-payment-note">
          앱에서 결제하지 않아요. 제공자와 직접 정산해요.
        </p>
      </div>
      <footer className="guided-actions">
        <DisabledHint
          reason={
            !busy &&
            step === 2 &&
            (!persona.name.trim()
              ? "대기실에서 쓸 별명을 적어 주세요."
              : !agreed && "위 확인 항목에 체크하면 신청할 수 있어요.")
          }
        />
        <button
          className="btn primary full"
          disabled={
            busy ||
            picked < 1 ||
            picked > maximum ||
            (step === 2 && (!agreed || !persona.name.trim()))
          }
        >
          {busy
            ? "저장하고 있어요…"
            : step === 1
              ? "다음"
              : o.mine
                ? "수량 변경하고 대기실로"
                : "신청하고 대기실로"}
          <ArrowRight size={17} />
        </button>
        {step === 2 && (
          <button
            type="button"
            className="text-link"
            disabled={busy}
            onClick={() => setStep(1)}
          >
            <ChevronLeft size={16} />
            수량 다시 고르기
          </button>
        )}
      </footer>
    </form>
  );
}
