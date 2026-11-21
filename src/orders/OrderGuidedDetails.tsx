import { useState } from "react";
import { ArrowRight, Clock, MapPin, Check } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { orderState, orderLabels, money, orderTime, hasMenu, priceLabel, itemsTotal, itemsText } from "./shared-orders";
import { CharacterPrompt, SheetSteps } from "../ui/GuidedSheet";
type Props = {
  event: CommunityEvent;
  busy: boolean;
  enabled: boolean;
  isHost: boolean;
  onReserve: () => void;
  onRoom: () => void;
  onWithdraw: () => void;
  onConfirm: () => void;
};
export default function OrderGuidedDetails({
  event,
  busy,
  enabled,
  isHost,
  onReserve,
  onRoom,
  onWithdraw,
  onConfirm,
}: Props) {
  const [agreed, setAgreed] = useState(false),
    [withdraw, setWithdraw] = useState(false);
  const o = event.order!,
    state = orderState(o, event.status === "cancelled"),
    closed =
      ["expired", "confirmed", "cancelled"].includes(state) ||
      (state === "full" && !o.mine),
    canConfirm = isHost && ["ready", "full"].includes(state);
  return (
    <section className="guided-flow">
      <SheetSteps current={0} />
      <div className="guided-body">
        <CharacterPrompt
          text={
            o.kind === "split"
              ? "필요한 만큼 나눠요."
              : "우리 동네에서 같이 받아요."
          }
        />
        <section className="guided-card">
          <span className={"order-status status-" + state}>
            {orderLabels[state]}
          </span>
          <h3>{event.title}</h3>
          <p>{o.item}</p>
          {hasMenu(o) && (
            <ul className="menu-list">
              {o.options!.map((m) => (
                <li key={m.name}>
                  <span>{m.name}</span>
                  <b>{money(m.price)}</b>
                </li>
              ))}
            </ul>
          )}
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
                  / 최소 {o.minimum}
                  {o.unit}
                </small>
              </dd>
            </div>
          </dl>
          <div className="order-logistics">
            <p>
              <Clock size={17} />
              {o.scheduleTbd
                ? `선착 ${o.maximum}${o.unit} · ${Math.max(0, o.maximum - o.quantity)}${o.unit} 남음 · 날짜는 모이면 정해요`
                : `${orderTime(o.deadline)} 신청 마감`}
            </p>
            <p>
              <MapPin size={17} />
              {event.meetingPoint}
            </p>
            <p>이용 {orderTime(event.startsAt)}</p>
          </div>
        </section>
        <details className="order-condition-details">
          <summary>진행 조건과 변경·취소 안내</summary>
          <dl className="order-terms">
            <div>
              <dt>성립 조건</dt>
              <dd>
                {o.minimum}
                {o.unit} 이상 · 최대 {o.maximum}
                {o.unit}
              </dd>
            </div>
            <div>
              <dt>조건이 안 모이면</dt>
              <dd>진행되지 않아요. 결제된 금액은 없어요.</dd>
            </div>
            <div>
              <dt>신청 변경·취소</dt>
              <dd>진행 확정 전까지 가능해요. 확정 후에는 제안자와 확인해요.</dd>
            </div>
            <div>
              <dt>제공 제안</dt>
              <dd>{o.supplier}</dd>
            </div>
          </dl>
          {event.description && (
            <p className="order-description">{event.description}</p>
          )}
        </details>
        <p className="order-payment-note">
          앱에서는 결제하지 않아요. 제공자 협의 후 제안자가 진행을 확정해요.
        </p>
        {o.mine > 0 && (
          <p className="guided-order-state">
            내 신청 {itemsText(o, o.myItems) || `${o.mine}${o.unit}`} · 예상{" "}
            {money(hasMenu(o) ? itemsTotal(o, o.myItems || []) : o.mine * o.unitPrice)}
          </p>
        )}
        {closed && (
          <p className="guided-order-state" role="status">
            {state === "confirmed"
              ? "진행이 확정됐어요. 대화에서 이용 안내를 확인해 주세요."
              : state === "expired"
                ? "신청이 마감됐어요. 진행 확정이 없으면 이용하지 마세요."
                : orderLabels[state]}
          </p>
        )}
        {canConfirm && (
          <section className="guided-card">
            <h3>제공자와 확인했나요?</h3>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              가격·장소·시간·제공 수량을 제공자와 확인했어요.
            </label>
            <button
              type="button"
              className="btn primary full"
              disabled={busy || !agreed}
              onClick={onConfirm}
            >
              모집을 닫고 진행 확정
              <Check size={17} />
            </button>
          </section>
        )}
        {o.mine > 0 && !o.confirmedAt && (
          <>
            {withdraw ? (
              <div className="order-cancel-confirm">
                <p>
                  내 {o.mine}
                  {o.unit} 신청을 취소할까요?
                </p>
                <button
                  type="button"
                  className="btn danger"
                  disabled={busy}
                  onClick={onWithdraw}
                >
                  신청 취소
                </button>
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => setWithdraw(false)}
                >
                  유지하기
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => setWithdraw(true)}
              >
                내 수량 신청 취소
              </button>
            )}
          </>
        )}
      </div>
      <footer className="guided-actions">
        {!closed && (
          <button
            type="button"
            className="btn primary full"
            disabled={busy || !enabled}
            onClick={onReserve}
          >
            {hasMenu(o) ? (o.mine ? "메뉴 바꾸기" : "메뉴 고르기") : o.mine ? "신청 수량 바꾸기" : "필요한 수량 고르기"}
            <ArrowRight size={17} />
          </button>
        )}
        {(o.mine > 0 || isHost) && (
          <button
            type="button"
            className={"btn full " + (closed ? "primary" : "outlined")}
            disabled={busy}
            onClick={onRoom}
          >
            대기실에서 이야기하기
            <ArrowRight size={17} />
          </button>
        )}
      </footer>
    </section>
  );
}
