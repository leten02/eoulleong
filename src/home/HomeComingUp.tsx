import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { CommunityEvent } from "../api/community-types";
import MeetingCoverImage from "../meetings/MeetingCoverImage";
import { priceLabel } from "../orders/shared-orders";
import { daysUntil } from "../lib/time";
import { whenShort } from "./HomeSections";
import "./home-coming-up.css";

type Kind = "all" | "meet" | "program" | "order";
export default function HomeComingUp({
  events,
  joinedIds,
  ready,
  error,
  onOpen,
  onMore,
  onPropose,
  onRetry,
}: {
  events: CommunityEvent[];
  joinedIds: string[];
  ready: boolean;
  error: boolean;
  onOpen: (e: CommunityEvent) => void;
  onMore: (kind: Kind) => void;
  onPropose: () => void;
  onRetry: () => void;
}) {
  const [kind, setKind] = useState<Kind>("all");
  const rail = useRef<HTMLDivElement>(null);
  const upcoming = events
    .filter(
      (e) =>
        (e.order?.scheduleTbd || (daysUntil(e.date) >= 0 && daysUntil(e.date) < 14)) &&
        (kind === "all" ||
          (kind === "program"
            ? !!e.external
            : kind === "order"
              ? !!e.order
              : !e.external && !e.order)),
    )
    .slice(0, 8);
  return (
    <section className="coming home-block" aria-labelledby="coming-title">
      <div className="home-block-heading">
        <div>
          <p className="coming-kicker">퇴근 후, 옥천에서</p>
          <h2 id="coming-title">곧 만나요</h2>
        </div>
        <div className="coming-actions">
          <button type="button" className="text-link home-browse" onClick={() => onMore(kind)}>
            전체 보기 <ArrowRight size={16} />
          </button>
          {[-1, 1].map((n) => (
            <button
              key={n}
              className="coming-arrow"
              type="button"
              aria-label={n === 1 ? "다음 모임" : "이전 모임"}
              onClick={() =>
                rail.current?.scrollBy({
                  left: n * rail.current.clientWidth * 0.8,
                  behavior: "smooth",
                })
              }
            >
              {n === 1 ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
            </button>
          ))}
        </div>
      </div>
      <div className="coming-filters" aria-label="모임 종류">
        {(
          [
            ["all", "전체"],
            ["meet", "동네 모임"],
            ["program", "클래스·행사"],
            ["order", "함께 주문"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => {
              setKind(value);
              rail.current?.scrollTo({ left: 0, behavior: "instant" });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!ready ? (
        <p className="home-feed-state" role="status">
          {error ? (
            <>
              모임을 불러오지 못했어요.{" "}
              <button type="button" className="text-link" onClick={onRetry}>
                다시 확인
              </button>
            </>
          ) : (
            "모임을 불러오고 있어요…"
          )}
        </p>
      ) : upcoming.length ? (
        <div
          ref={rail}
          className="coming-rail home-meeting-grid"
          tabIndex={0}
          aria-label="다가오는 모임"
        >
          {upcoming.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`coming-card home-meeting${e.external ? " is-official" : ""}`}
              onClick={() => onOpen(e)}
            >
              <span className="coming-cover">
                <MeetingCoverImage event={e} />
                <span className="coming-label">
                  {joinedIds.includes(e.id)
                    ? "참여 중"
                    : e.external
                      ? e.external.publisher
                      : e.order
                        ? "함께 주문"
                        : "동네 모임"}
                </span>
              </span>
              <strong>{e.title}</strong>
              <span className="coming-when">
                {e.order?.scheduleTbd ? "날짜 조율 중" : `${whenShort(e.date)} ${e.start}`} ·{" "}
                {e.meetingPoint}
              </span>
              <span className="coming-meta">
                {e.external
                  ? "모집 안내 확인"
                  : e.order
                    ? `${priceLabel(e.order)} / ${e.order.unit}`
                    : `${e.count}/${e.capacity}명 · ${e.cost || "비용은 모임에서 확인"}`}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="coming-empty">
          <p>아직 모집 중인 {kind === "program" ? "클래스·행사가" : "모임이"} 없어요.</p>
          <button type="button" className="text-link" onClick={onPropose}>
            포동이랑 모임 열기 <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
