import type { ReactNode } from "react";
import { Car, ChevronRight, House, MapPin, PencilLine } from "lucide-react";
import { GrapeArt } from "../ui/Illustrations";
import MascotMotion from "../characters/MascotMotion";
import type { CommunityEvent } from "../api/community-types";
import "./page-identity.css";
import { dateText } from "../lib/time";

// 함께 귀가: the scene is the way home itself, from the meeting point to the neighbourhood.
export function RideRoute({
  from,
  to,
  character,
}: {
  from: string;
  to: string;
  character?: ReactNode;
}) {
  return (
    <div className="ride-route" aria-hidden="true">
      <span className="ride-route-stop">
        <span className="ride-route-pin">
          <MapPin size={20} />
        </span>
        <b>{from}</b>
      </span>
      <span className="ride-route-road">
        <i />
        <span className="ride-route-car">
          <Car size={22} />
        </span>
        <i />
      </span>
      <span className="ride-route-stop is-home">
        <span className="ride-route-pin">
          <House size={20} />
        </span>
        <b>{to}</b>
      </span>
      <span className="ride-route-travellers">
        {character || <MascotMotion action="together" />}
      </span>
    </div>
  );
}

// 내 어울렁: me first (character, name, grapes), then the next meetup as one tappable card.
export function MyEoulleongHeader({
  avatar,
  name,
  grapes,
  mine,
  onOpen,
  onDress,
  onRename,
  children,
}: {
  onDress?: () => void;
  onRename?: () => void;
  avatar?: ReactNode;
  name?: string;
  grapes?: number;
  mine: CommunityEvent[];
  onOpen?: (event: CommunityEvent) => void;
  children?: ReactNode;
}) {
  const now = Date.now(),
    next = mine
      .filter((e) => e.status !== "cancelled" && Date.parse(e.endsAt) > now)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  // One grape per meeting that actually happened (not cancelled, already over).
  const met = mine.filter(
    (e) => !e.external && e.status !== "cancelled" && Date.parse(e.endsAt) <= now,
  ).length;
  return (
    <header className="my-eoulleong-head">
      <div className="my-eoulleong-me">
        {onDress ? (
          <button type="button" className="my-eoulleong-avatar is-dress" onClick={onDress}>
            {avatar || <MascotMotion action="wave" />}
            <span className="my-dress-tag">꾸미기</span>
          </button>
        ) : (
          <span className="my-eoulleong-avatar" aria-hidden="true">
            {avatar || <MascotMotion action="wave" />}
          </span>
        )}
        <div className="my-eoulleong-copy">
          <h1>
            {onRename ? (
              <button type="button" className="my-name-edit" onClick={onRename}>
                {name || "이름 정하기"}
                <PencilLine size={18} aria-hidden="true" />
                <span className="sr-only">이름 바꾸기</span>
              </button>
            ) : (
              name || "내 어울렁"
            )}
          </h1>
          {grapes !== undefined && (
            <span className="my-grapes" title="어울렁에서 만난 횟수만큼 포도알이 열려요">
              <GrapeArt size={18} />
              포도알 <b>{met}</b>
              {grapes > 0 && (
                <>
                  {" · "}포도송이 <b>{grapes}</b>
                </>
              )}
            </span>
          )}
          {children}
        </div>
      </div>
      {next && onOpen && (
        <button type="button" className="my-next" onClick={() => onOpen(next)}>
          <small>곧 만나요</small>
          <strong>{next.title}</strong>
          <span>
            {next.order?.scheduleTbd ? "날짜 미정" : `${dateText(next.date)} ${next.start}`} ·{" "}
            {next.meetingPoint}
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
    </header>
  );
}
