// Price, progress toward the minimum and the deadline of a group order (card and room header).
import { MapPin, Clock } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import { hasMenu, priceLabel, seatsLeft, orderState, orderLabels } from "./shared-orders";
import "./shared-orders.css";
import { orderTime } from "../lib/time";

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
