import { useEffect, useState } from "react";
import { ArrowRight, Car } from "lucide-react";
import RideTripMap, { useTripRoute } from "../map/RideTripMap";
import type { RouteStop } from "../map/RideRouteMap";
import { rideAreaOffices } from "../map/ride-areas";
import { parsePublicPlace } from "../map/places";
import { communityApi } from "../api/community-api";
import { Timeline } from "./RideHome";
import type { CommunityEvent, CommunityRoom, DropPoint } from "../api/community-types";

const clock = (ms: number) =>
  new Intl.DateTimeFormat("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  }).format(new Date(ms));

// First screen of 함께 귀가 in the same ride-app layout as the detail: the way home on a full-width map,
// then a sheet with time to home and the 출발 → 하차 timeline. Without a gathering, the nearest one is a preview.
export default function RideLanding({
  mapsKey,
  event,
  dropPoint,
  joined,
  onOpen,
  onEditDrop,
}: {
  mapsKey: string;
  event: CommunityEvent;
  dropPoint?: DropPoint | null;
  joined: boolean;
  onOpen: () => void;
  onEditDrop: () => void;
}) {
  const [plan, setPlan] = useState<CommunityRoom["me"]["plan"] | null>(null);
  useEffect(() => {
    if (!joined) {
      setPlan(null);
      return;
    }
    const control = new AbortController();
    setPlan(null);
    communityApi<CommunityRoom>("snapshot", { gatheringId: event.id }, control.signal)
      .then((room) => setPlan(room.me.plan))
      .catch(() => undefined);
    return () => control.abort();
  }, [event.id, joined]);
  const place = parsePublicPlace(event.meetingLocation);
  const area = plan && plan.mode !== "self" && plan.area ? plan.area : undefined;
  const home: RouteStop | null = dropPoint
    ? { lat: dropPoint.lat, lng: dropPoint.lng, label: dropPoint.name }
    : null;
  const office = area ? rideAreaOffices[area] : undefined;
  const destination: RouteStop | null =
    home || (office && area ? { ...office, label: area } : null);
  const route = useTripRoute(place, home, [], home ? undefined : area);
  const time = plan?.time || event.end;
  const base = Date.parse(`${event.date}T${time}:00+09:00`);
  const eta = (leg: number) => {
    if (!route?.legs || !Number.isFinite(base)) return null;
    return base + route.legs.slice(0, leg + 1).reduce((n, l) => n + (l.duration || 0), 0) * 1000;
  };
  const minutes =
    route && !route.estimated && route.duration != null
      ? Math.max(1, Math.round(route.duration / 60))
      : null;
  const headline = minutes
    ? `집까지 약 ${minutes}분`
    : destination
      ? "길을 찾고 있어요"
      : "집을 저장해 주세요";
  const [, mm, dd] = event.date.split("-").map(Number),
    shortDate = `${mm}.${dd} ${"일월화수목금토"[new Date(`${event.date}T12:00:00+09:00`).getUTCDay()]}`;
  return (
    <section className="ride-trip" aria-label={joined ? "다음 귀가" : "모임에서 집까지"}>
      <RideTripMap
        mapsKey={mapsKey}
        meetingPoint={event.meetingPoint}
        place={place}
        route={route}
        stops={[]}
        endLabel={home ? "내리는 곳" : area || "도착"}
        onSetHome={!destination ? onEditDrop : undefined}
      />
      <div className="ride-sheet">
        <div className="trip-head">
          <span className="trip-badge" aria-hidden="true">
            <Car size={26} />
          </span>
          <div>
            <h2>{headline}</h2>
            <p>
              {shortDate} · {event.title}
            </p>
          </div>
          <span className="trip-box">
            <small>
              {joined
                ? plan?.mode === "driver"
                  ? "운전"
                  : plan?.mode === "passenger"
                    ? "동승"
                    : "귀가"
                : "미리보기"}
            </small>
            <strong>{time}</strong>
          </span>
        </div>
        <Timeline
          route={route}
          startTime={Number.isFinite(base) ? clock(base) : time}
          meetingPoint={event.meetingPoint}
          stops={[]}
          destination={destination}
          driver={false}
          eta={eta}
          onEditDrop={onEditDrop}
        />
        <div className="trip-actions">
          <button className="btn primary full" onClick={onOpen}>
            {joined ? "귀가 확인하기" : "이 모임 보기"}
            <ArrowRight size={17} />
          </button>
        </div>
        {home ? (
          <div className="drop-prompt">
            <p>나만 보는 길이에요.</p>
            <button type="button" className="text-link" onClick={onEditDrop}>
              내릴 곳 바꾸기
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
