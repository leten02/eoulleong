import { BasketArt } from "../ui/Illustrations";
import TeongEmpty from "../ui/TeongEmpty";
import { orderProblem } from "./order-problem";
import { nowForInput } from "../ui/korean-validation";
import { useState, useEffect, type FormEvent } from "react";
import DisabledHint from "../ui/DisabledHint";
import { ArrowRight, Plus, MapPin, Clock, X } from "lucide-react";
import type {
  CommunityEvent,
  CommunityUser,
  SharedOrder,
  ReturnPlan,
} from "../api/community-types";
import type { ParticipationPersona } from "../characters/persona";
import { emptyPersona, normalizePersona } from "../characters/persona";
import SavedIdentity from "../characters/SavedIdentity";
import { MeetingPlacePicker } from "../map/MeetingMap";
import {
  hasMenu,
  priceLabel,
  seatsLeft,
  orderState,
  orderLabels,
  money,
  orderTime,
  orderTemplates,
  orderTemplate,
  type OrderTemplateId,
} from "./shared-orders";
import type { PublicPlace } from "../map/places";
import "./shared-orders.css";
const selfPlan: ReturnPlan = {
  mode: "self",
  area: "",
  time: "",
  gender: "",
  sameGender: false,
  seats: 0,
};

export function OrderSummary({
  event,
  compact = false,
}: {
  event: CommunityEvent;
  compact?: boolean;
}) {
  const o = event.order!;
  const state = orderState(o, event.status === "cancelled");
  return (
    <div className="order-summary">
      <span className={`order-status status-${state}`}>{orderLabels[state]}</span>
      {!compact && <h2>{event.title}</h2>}
      <p className="order-item">{o.item}</p>
      <dl className="order-facts">
        <div>
          <dt>{hasMenu(o) ? `메뉴 ${o.options!.length}가지` : `1${o.unit}당`}</dt>
          <dd>{priceLabel(o)}</dd>
        </div>
        <div>
          <dt>함께 모은 수량</dt>
          <dd>
            {o.quantity}
            <small>
              {" "}
              / 최소 {o.minimum}
              {o.unit}
            </small>
          </dd>
        </div>
      </dl>
      <div
        className="order-progress"
        role="progressbar"
        aria-label="최소 수량까지 모인 주문"
        aria-valuemin={0}
        aria-valuemax={o.minimum}
        aria-valuenow={Math.min(o.quantity, o.minimum)}
      >
        <span style={{ width: Math.min(100, (o.quantity / o.minimum) * 100) + "%" }} />
      </div>
      <div className="order-logistics">
        <p>
          <Clock size={17} />
          {o.scheduleTbd
            ? `선착 ${o.maximum}${o.unit} · ${seatsLeft(o)}${o.unit} 남음`
            : `${orderTime(o.deadline)} 신청 마감`}
        </p>
        {!compact && (
          <>
            <p>
              <MapPin size={17} />
              {event.meetingPoint}
            </p>
            <p>
              {o.scheduleTbd ? "날짜 미정" : `이용 ${orderTime(event.startsAt)}`} · 제공 제안{" "}
              {o.supplier}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function SharedOrderDiscovery({
  events,
  query,
  ready,
  enabled,
  onOpen,
  onCreate,
}: {
  events: CommunityEvent[];
  query: string;
  ready: boolean;
  enabled: boolean;
  onOpen: (event: CommunityEvent) => void;
  onCreate: (kind: OrderTemplateId) => void;
}) {
  const [kind, setKind] = useState<"all" | OrderTemplateId>("all");
  const orders = events.filter(
    (e) =>
      e.order &&
      (kind === "all" || e.order.kind === kind) &&
      (!query.trim() ||
        [e.title, e.order.item, e.meetingPoint, e.order.supplier].some((v) =>
          v.includes(query.trim()),
        )),
  );
  return (
    <>
      <section
        className="shared-discovery"
        id="shared-orders"
        aria-labelledby="shared-orders-title"
      >
        <div className="shared-section-heading">
          <div>
            <span className="shared-eyebrow">필요한 만큼, 함께</span>
            <h2 id="shared-orders-title" tabIndex={-1}>
              같이 주문해요
            </h2>
          </div>
          <button
            className="text-link"
            onClick={() => onCreate(kind === "visit" ? "visit" : "split")}
          >
            <Plus size={17} />
            제안하기
          </button>
        </div>
        <div className="order-filters" aria-label="주문 종류">
          {(["all", "split", "visit"] as const).map((k, i) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {["전체", "반쪽 주문", "찾아오는 서비스"][i]}
            </button>
          ))}
        </div>
        {!ready ? (
          <p role="status">함께할 주문을 불러오고 있어요…</p>
        ) : orders.length ? (
          <div className="shared-order-grid">
            {orders.map((event) => (
              <article className={"shared-order-card kind-" + event.order!.kind} key={event.id}>
                <button
                  className="shared-order-picture"
                  aria-label={event.title + " 주문 내용 보기"}
                  onClick={() => onOpen(event)}
                >
                  <img src={orderTemplate(event.order!.kind).image} alt="" />
                  <span>{orderTemplate(event.order!.kind).label}</span>
                  {event.order!.scheduleTbd && (
                    <b className="order-hook">
                      선착 {event.order!.maximum}
                      {event.order!.unit} 한정 · {seatsLeft(event.order!)}
                      {event.order!.unit} 남음
                    </b>
                  )}
                </button>
                <OrderSummary event={event} />
                <button className="btn primary full" onClick={() => onOpen(event)}>
                  {event.order!.mine ? "내 신청 확인" : "주문 내용 보기"}
                  <ArrowRight size={17} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <TeongEmpty
            word={query ? "흠…" : "텅"}
            line={
              !enabled
                ? "주문 신청 기능을 준비하고 있어요"
                : query
                  ? "찾는 주문이 없어요"
                  : "아직 열린 함께 주문이 없어요"
            }
            prop={query ? undefined : <BasketArt size={42} />}
          />
        )}
      </section>
      <aside className="shared-ideas" aria-labelledby="shared-ideas-title">
        <div className="shared-ideas-heading">
          <h3 id="shared-ideas-title">어떤 주문을 열어볼까요?</h3>
          <span>구성 예시 · 실제 모집 아님</span>
        </div>
        <div className="order-template-grid">
          {orderTemplates
            .filter((t) => kind === "all" || t.kind === kind)
            .map((t) => (
              <button
                key={t.id}
                className={"order-template kind-" + t.kind}
                onClick={() => onCreate(t.kind)}
              >
                <img src={t.image} alt="" />
                <span>
                  <small>{t.label}</small>
                  <strong>{t.title}</strong>
                  <span>{t.description}</span>
                  <b>
                    이렇게 제안하기 <ArrowRight size={16} />
                  </b>
                </span>
              </button>
            ))}
        </div>
      </aside>
    </>
  );
}

export { default as OrderDetails } from "./OrderGuidedDetails";
export { default as ReserveOrderForm } from "./OrderReserveFlow";

export type OrderDraft = {
  options?: { name: string; price: number }[];
  title?: string;
  item?: string;
  supplier?: string;
  unit?: string;
  unitPrice?: number;
  minimum?: number;
  maximum?: number;
  date?: string;
  start?: string;
  end?: string;
  deadline?: string;
  place?: string;
  description?: string;
};
export function CreateOrderForm({
  kind,
  user,
  busy,
  mapsKey,
  onSubmit,
  initial,
  initialPersona,
}: {
  kind: OrderTemplateId;
  user: CommunityUser;
  busy: boolean;
  mapsKey: string;
  onSubmit: (data: Record<string, unknown>) => Promise<boolean>;
  initial?: OrderDraft;
  initialPersona?: ParticipationPersona;
}) {
  const key = "eoulleong-order-create:" + user.id + ":" + kind;
  const [draft, setDraft] = useState(() => {
    const d = {
      title: "",
      item: "",
      supplier: "",
      price: "",
      minimum: 2,
      maximum: 10,
      unit: kind === "split" ? "인분" : "건",
      date: "",
      start: "18:30",
      end: "19:30",
      deadline: "",
      tbd: false,
      place: "",
      location: null as PublicPlace | null,
      description: "",
      menus: [] as { name: string; price: string }[],
    };
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (saved?.expiresAt > Date.now() && saved?.expiresAt < Date.now() + 1800001 && saved.draft)
        for (const k of Object.keys(d))
          if (
            k !== "location" &&
            typeof saved.draft[k] === typeof d[k as keyof typeof d] &&
            (k !== "menus" || Array.isArray(saved.draft[k]))
          )
            (d as Record<string, unknown>)[k] = saved.draft[k];
    } catch {}
    // A chat draft from Podongi fills the form; the person still reviews every field before proposing.
    if (initial) {
      const { unitPrice, options, ...rest } = initial;
      if (options?.length) d.menus = options.map((o) => ({ name: o.name, price: String(o.price) }));
      Object.assign(
        d,
        Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && v !== "")),
      );
      if (unitPrice !== undefined) d.price = String(unitPrice);
    }
    return d;
  });
  const [persona, setPersona] = useState(initialPersona || user.lastPersona || emptyPersona()),
    [clientId] = useState(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || "null");
        if (saved?.expiresAt > Date.now() && /^[a-f0-9-]{36}$/i.test(saved.clientId || ""))
          return saved.clientId;
      } catch {}
      return crypto.randomUUID();
    }),
    [error, setError] = useState("");
  useEffect(() => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ draft, clientId, expiresAt: Date.now() + 1800000 }),
      );
    } catch {}
  }, [draft, key, clientId]);
  const update = (name: string, value: unknown) => setDraft((d) => ({ ...d, [name]: value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const menus = draft.menus
      .filter((m) => m.name.trim())
      .map((m) => ({ name: m.name.trim(), price: Number(m.price) || 0 }));
    if (draft.menus.some((m) => m.name.trim()) && menus.length < 2) {
      setError("메뉴를 나누려면 2개 이상 적어 주세요.");
      return;
    }
    const startsAt = `${draft.date}T${draft.start}:00+09:00`,
      endsAt = `${draft.date}T${draft.end}:00+09:00`,
      deadline = `${draft.deadline}:00+09:00`;
    const problem = orderProblem(draft, deadline, startsAt);
    if (problem) {
      setError(problem);
      return;
    }
    const ok = await onSubmit({
      clientId,
      event: {
        title: draft.title,
        description: draft.description,
        activity: kind === "split" ? "같이 저녁 먹기" : "커피와 수다",
        startsAt,
        endsAt,
        meetingPoint: draft.place,
        meetingLocation: draft.location,
        capacity: 30,
        cost:
          menus.length >= 2
            ? `메뉴 ${menus.length}가지 · ${money(Math.min(...menus.map((m) => m.price)))}부터 · 앱 결제 없음`
            : `1${draft.unit} ${money(Number(draft.price))} · 앱 결제 없음`,
        rideTimes: [draft.end],
      },
      persona,
      plan: selfPlan,
      order: {
        kind,
        item: draft.item,
        supplier: draft.supplier,
        options: menus.length >= 2 ? menus : undefined,
        unitPrice: menus.length >= 2 ? Math.min(...menus.map((m) => m.price)) : Number(draft.price),
        minimum: draft.minimum,
        maximum: draft.maximum,
        unit: draft.unit,
        deadline,
        scheduleTbd: draft.tbd,
      },
    });
    if (ok)
      try {
        sessionStorage.removeItem(key);
      } catch {}
  }
  return (
    <form className="profile-form order-create-form" onSubmit={submit}>
      <p className="order-form-kind">{orderTemplate(kind).label}</p>
      <section className="form-card">
        <h3>무엇을 함께 받을까요?</h3>
        <label>
          제안 이름
          <input
            required
            minLength={2}
            maxLength={80}
            value={draft.title}
            onChange={(e) => update("title", e.target.value)}
            placeholder={
              kind === "split" ? "예: 둘이 나누는 저녁 한 상" : "예: 함께 받는 식물 분갈이"
            }
          />
        </label>
        <label>
          1{draft.unit}에 받는 것
          <textarea
            required
            minLength={2}
            maxLength={160}
            rows={2}
            placeholder={orderTemplate(kind).item}
            value={draft.item}
            onChange={(e) => update("item", e.target.value)}
          />
        </label>
        <label>
          제공할 가게·서비스 이름
          <input
            required
            minLength={2}
            maxLength={80}
            value={draft.supplier}
            onChange={(e) => update("supplier", e.target.value)}
            placeholder="확인 중이면 ‘제공자 협의 중’"
          />
        </label>
      </section>
      <section className="form-card">
        <h3>수량과 금액</h3>
        <div className="live-form-columns">
          <label>
            수량 단위
            <input
              required
              maxLength={12}
              value={draft.unit}
              onChange={(e) => update("unit", e.target.value)}
            />
          </label>
          {draft.menus.filter((m) => m.name.trim()).length < 2 && (
            <label>
              1단위 금액 · 원
              <input
                required
                type="number"
                inputMode="numeric"
                min={0}
                max={1000000}
                step={1}
                placeholder={kind === "split" ? "예: 6000" : "예: 12000"}
                value={draft.price}
                onChange={(e) => update("price", e.target.value)}
              />
            </label>
          )}
        </div>
        <div className="live-form-columns">
          <label>
            최소 수량
            <input
              required
              type="number"
              min={2}
              max={29}
              value={draft.minimum}
              onChange={(e) => update("minimum", Number(e.target.value))}
            />
          </label>
          <label>
            최대 수량
            <input
              required
              type="number"
              min={draft.minimum}
              max={29}
              value={draft.maximum}
              onChange={(e) => update("maximum", Number(e.target.value))}
            />
          </label>
        </div>
      </section>
      <section className="form-card menu-editor">
        <h3>
          메뉴 고르기 <small>선택</small>
        </h3>
        <p className="menu-editor-hint">메뉴가 여러 개면 적어 주세요. 참여자가 메뉴별로 골라요.</p>
        {draft.menus.map((m, i) => (
          <div className="menu-row" key={i}>
            <input
              aria-label={`메뉴 ${i + 1} 이름`}
              maxLength={30}
              placeholder={i ? "예: 제육볶음" : "예: 김치찌개"}
              value={m.name}
              onChange={(e) =>
                update(
                  "menus",
                  draft.menus.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                )
              }
            />
            <input
              aria-label={`메뉴 ${i + 1} 가격`}
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              placeholder="가격"
              value={m.price}
              onChange={(e) =>
                update(
                  "menus",
                  draft.menus.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)),
                )
              }
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={`메뉴 ${i + 1} 빼기`}
              onClick={() =>
                update(
                  "menus",
                  draft.menus.filter((_, j) => j !== i),
                )
              }
            >
              <X size={18} />
            </button>
          </div>
        ))}
        {draft.menus.length < 8 && (
          <button
            type="button"
            className="text-link"
            onClick={() =>
              update("menus", [
                ...draft.menus,
                ...(draft.menus.length
                  ? [{ name: "", price: "" }]
                  : [
                      { name: "", price: draft.price },
                      { name: "", price: "" },
                    ]),
              ])
            }
          >
            <Plus size={16} />
            메뉴 추가
          </button>
        )}
      </section>
      <section className="form-card">
        <h3>언제, 어디서</h3>
        <label className="order-tbd">
          <input
            type="checkbox"
            checked={draft.tbd}
            onChange={(e) => update("tbd", e.target.checked)}
          />
          <span>
            <strong>날짜는 모이면 정해요</strong>
            <small>최대 인원이 차면 마감하고, 날짜는 대기실에서 함께 정해요.</small>
          </span>
        </label>
        {!draft.tbd && (
          <>
            <label>
              신청 마감
              <input
                required
                type="datetime-local"
                min={nowForInput()}
                max={draft.date ? `${draft.date}T${draft.start}` : undefined}
                value={draft.deadline}
                onChange={(e) => update("deadline", e.target.value)}
              />
            </label>
            <label>
              이용 날짜
              <input
                required
                type="date"
                min={nowForInput().slice(0, 10)}
                value={draft.date}
                onChange={(e) => update("date", e.target.value)}
              />
            </label>
            <div className="live-form-columns">
              <label>
                시작
                <input
                  required
                  type="time"
                  min={
                    draft.date === nowForInput().slice(0, 10) ? nowForInput().slice(11) : undefined
                  }
                  value={draft.start}
                  onChange={(e) => update("start", e.target.value)}
                />
              </label>
              <label>
                마무리
                <input
                  required
                  type="time"
                  min={draft.start || undefined}
                  value={draft.end}
                  onChange={(e) => update("end", e.target.value)}
                />
              </label>
            </div>
          </>
        )}
        <label>
          함께 이용할 공개 장소
          <input
            required
            minLength={2}
            maxLength={160}
            placeholder="예: 옥천역 앞 광장"
            value={draft.place}
            onChange={(e) => setDraft({ ...draft, place: e.target.value, location: null })}
          />
        </label>
        <MeetingPlacePicker
          mapsKey={mapsKey}
          value={draft.location}
          onChange={(p) => setDraft({ ...draft, place: p.name, location: p })}
        />
        <label>
          추가 안내 · 선택
          <textarea
            rows={2}
            placeholder="받는 방법이나 준비물 등"
            maxLength={1000}
            value={draft.description}
            onChange={(e) => update("description", e.target.value)}
          />
        </label>
      </section>
      <section className="form-card">
        <h3>대기실에서 보일 나</h3>
        <SavedIdentity
          value={persona}
          onChange={setPersona}
          previous={user.lastPersona || undefined}
          nameLabel="대기실에서 쓸 별명"
        />
      </section>
      <p className="order-payment-note">
        제안자의 주문 수량은 자동으로 포함되지 않아요. 제공자와 협의한 뒤 진행을 확정하며, 앱 결제는
        없어요.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <DisabledHint reason={!busy && !persona.name.trim() && "대기실에서 쓸 별명을 적어 주세요."} />
      <button disabled={busy || !persona.name.trim()} className="btn primary full">
        {busy ? "저장하고 있어요…" : "함께 주문 제안하기"}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
