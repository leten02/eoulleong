import RideTripMap, { useTripRoute, type TripRoute } from "../map/RideTripMap";
import type { RouteStop } from "../map/RideRouteMap";
import { dropOrder } from "../map/drop-order";
import { canStartNavi, startNavi, kakaoMapTo } from "../map/kakao-navi";
import { rideAreaOffices } from "../map/ride-areas";
import { CheckCircle2, Circle, ArrowRight, Car } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import { PodongiDrivingArt, PodongiHomeArt } from "../ui/Illustrations";
import type { CommunityRoom, CommunityUser } from "../api/community-types";
import { clockTime } from "../lib/time";

type Proposal = CommunityRoom["proposals"][number];

// 함께 귀가 in a ride-app layout: full-width map with the route on top, a sheet below with the status,
// the 출발 → 하차 → 도착 timeline with estimated times, then the ride actions and matching.
export default function CommunityReturns({
  room,
  user,
  mapsKey,
  busy,
  onVerify,
  onEdit,
  onPropose,
  onRespond,
  onRide,
  onEditDrop,
}: {
  mapsKey: string;
  onEditDrop: () => void;
  room: CommunityRoom;
  user: CommunityUser;
  busy: boolean;
  onVerify: () => void;
  onEdit: () => void;
  onPropose: (id: string) => void;
  onRespond: (id: string, decision: "accept" | "decline" | "cancel") => void;
  onRide: (id: string, step: "depart" | "arrive") => void;
}) {
  const plan = room.me.plan,
    place = room.event.meetingLocation,
    mine = user.dropPoint;
  const driver = plan.mode === "driver",
    self = plan.mode === "self";
  const accepted = room.proposals.filter((p) => p.status === "accepted");
  const pending = room.proposals.filter((p) => p.status !== "accepted");
  const neighbors = room.neighbors.filter(
    (peer) => !room.proposals.some((proposal) => proposal.peer.id === peer.id),
  );
  const office = plan.area ? rideAreaOffices[plan.area] : undefined;
  const home: RouteStop | null = mine ? { lat: mine.lat, lng: mine.lng, label: mine.name } : null;
  const stops =
    driver && place
      ? dropOrder(
          place,
          accepted
            .filter((p) => p.peerDrop && !p.arrivedAt)
            .map((p) => ({
              lat: p.peerDrop!.lat,
              lng: p.peerDrop!.lng,
              label: p.peer.name + " 님 내려 주기",
            })),
        )
      : [];
  const destination: RouteStop | null =
    home || (office && !self ? { ...office, label: plan.area } : null);
  const route = useTripRoute(
    place,
    home || (driver && stops.length && office ? { ...office, label: plan.area } : null),
    stops,
    home || self ? undefined : plan.area || undefined,
  );
  const endLabel = home ? "내리는 곳" : plan.area || "도착";

  const departedAt = accepted
    .map((p) => p.departedAt)
    .filter(Boolean)
    .map((d) => Date.parse(d!))
    .sort()[0];
  const arrived = accepted.length > 0 && accepted.every((p) => p.arrivedAt);
  const plannedTime = accepted[0]?.time || plan.time;
  const planned = plannedTime ? Date.parse(`${room.event.date}T${plannedTime}:00+09:00`) : NaN;
  const base = departedAt || planned;
  const eta = (leg: number) => {
    if (!route?.legs || !Number.isFinite(base)) return null;
    const seconds = route.legs.slice(0, leg + 1).reduce((n, l) => n + (l.duration || 0), 0);
    return base + seconds * 1000;
  };
  const total = route && !route.estimated ? route.duration : null;
  const minutesLeft =
    departedAt && total != null
      ? Math.max(1, Math.round((departedAt + total * 1000 - Date.now()) / 60000))
      : null;

  const peer = accepted[0]?.peer;
  const headline = arrived
    ? "잘 도착했어요"
    : departedAt
      ? minutesLeft != null
        ? `약 ${minutesLeft}분 후 도착해요`
        : "집으로 가는 중이에요"
      : accepted.length
        ? `${plannedTime} 출발해요`
        : self
          ? "오늘은 따로 돌아가요"
          : driver
            ? "같이 갈 이웃을 찾고 있어요"
            : plan.area
              ? "같이 갈 운전자를 찾고 있어요"
              : "집까지 길을 확인해요";
  const sub = accepted.length
    ? driver
      ? accepted.map((p) => p.peer.name).join(", ") + " 님과 함께 가요"
      : `${peer?.name} 님 차로 함께 가요`
    : total != null
      ? `집까지 차로 약 ${Math.max(1, Math.round(total / 60))}분`
      : room.event.meetingPoint;

  return (
    <section className="ride-trip" aria-label="함께 귀가">
      <RideTripMap
        mapsKey={mapsKey}
        meetingPoint={room.event.meetingPoint}
        place={place}
        route={route}
        stops={stops}
        endLabel={endLabel}
        onSetHome={!destination ? onEditDrop : undefined}
      />
      <div className="ride-sheet">
        <div className="trip-head">
          <span className={"trip-badge" + (peer ? " has-peer" : "")} aria-hidden="true">
            {peer ? (
              <FriendAvatar tone={peer.avatar} accessory={peer.accessory} look={peer.look} />
            ) : (
              <Car size={26} />
            )}
          </span>
          <div>
            <h2>{headline}</h2>
            <p>{sub}</p>
          </div>
          <span className="trip-box">
            <small>{driver ? "운전" : self ? "귀가" : "동승"}</small>
            <strong>
              {driver
                ? `빈자리 ${Math.max(0, plan.seats - accepted.length)}`
                : self
                  ? "따로"
                  : plannedTime || "—"}
            </strong>
          </span>
        </div>
        <Timeline
          route={route}
          startTime={Number.isFinite(base) ? clockTime(base) : plannedTime}
          meetingPoint={room.event.meetingPoint}
          stops={stops}
          destination={destination}
          driver={driver}
          eta={eta}
          onEditDrop={onEditDrop}
        />
        <TripActions accepted={accepted} driver={driver} busy={busy} onRide={onRide} />
        {driver && stops.length > 0 && destination && (
          <div className="trip-actions">
            {canStartNavi() && (
              <button
                type="button"
                className="btn primary full"
                onClick={() => void startNavi(mapsKey, destination, stops).catch(() => undefined)}
              >
                카카오내비로 안내 시작
              </button>
            )}
            <div className="trip-links">
              {[...stops, destination].map((s, i) => (
                <a
                  key={i}
                  className="text-link"
                  href={kakaoMapTo(s)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {i < stops.length ? `${i + 1}번 길찾기` : "도착 길찾기"} ↗
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="drop-prompt">
          <p>
            {home
              ? driver
                ? "마지막 도착지는 저장한 내릴 곳이에요."
                : "내리는 곳은 운전자에게 지도 핀으로만 보이고, 도착하면 사라져요."
              : "집(내릴 곳)을 저장하면 집 앞까지 경로와 도착 시각을 알려 드려요."}
          </p>
          <button type="button" className="text-link" onClick={onEditDrop}>
            {home ? "내릴 곳 바꾸기" : "내릴 곳 저장하기"}
          </button>
        </div>
        <div className="section-title">
          <h3>같이 돌아가는 방법</h3>
          <button className="text-link" onClick={onEdit}>
            {self ? "귀가 방향 등록" : "귀가 방향 수정"}
          </button>
        </div>
        {!self && (
          <>
            {user.verification !== "verified" && (
              <div className="live-verification">
                <strong>
                  {user.verification === "pending"
                    ? "운영자가 확인하고 있어요."
                    : user.verification === "rejected"
                      ? "확인 내용을 보완해 주세요."
                      : "함께 귀가 전, 운영자 확인이 필요해요."}
                </strong>
                <p>
                  {user.verification === "pending"
                    ? "확인이 끝나면 같은 방향의 이웃에게 제안할 수 있어요."
                    : "모임 참여와 대화는 계속할 수 있어요."}
                </p>
                {user.verificationNote && <p>{user.verificationNote}</p>}
                {user.verification !== "pending" && (
                  <button className="btn outlined" onClick={onVerify}>
                    {user.verification === "rejected" ? "확인 내용 보완" : "운영자 확인 요청"}
                  </button>
                )}
              </div>
            )}
            {pending.map((proposal) => (
              <article className={`live-proposal ${proposal.status}`} key={proposal.id}>
                <div className="live-proposal-person">
                  <FriendAvatar
                    tone={proposal.peer.avatar}
                    accessory={proposal.peer.accessory}
                    look={proposal.peer.look}
                  />
                  <div>
                    <span>함께 귀가 제안</span>
                    <h3>{proposal.peer.name}</h3>
                  </div>
                </div>
                <div className="live-proposal-checks">
                  <span>
                    {proposal.myAccepted ? <CheckCircle2 size={16} /> : <Circle size={16} />}내 확인{" "}
                    {proposal.myAccepted ? "완료" : "대기"}
                  </span>
                  <span>
                    {proposal.peerAccepted ? <CheckCircle2 size={16} /> : <Circle size={16} />}상대
                    확인 {proposal.peerAccepted ? "완료" : "대기"}
                  </span>
                </div>
                <p className="live-proposal-guidance">
                  {proposal.myAccepted
                    ? "상대가 확인하면 함께 갈 사람이 정해져요."
                    : "모임에서 서로 만난 뒤, 함께 갈지 확인해 주세요."}
                </p>
                <button
                  className="btn primary full"
                  disabled={busy || proposal.myAccepted || user.verification !== "verified"}
                  onClick={() => onRespond(proposal.id, "accept")}
                >
                  {proposal.myAccepted ? "상대의 확인을 기다리고 있어요" : "이 이웃과 함께 갈게요"}
                </button>
                <button
                  className="text-link live-proposal-cancel"
                  disabled={busy}
                  onClick={() => onRespond(proposal.id, proposal.myAccepted ? "cancel" : "decline")}
                >
                  {proposal.myAccepted ? "보낸 제안 취소" : "이번 제안 거절"}
                </button>
              </article>
            ))}
            {!arrived && (neighbors.length > 0 || !room.proposals.length) && (
              <h3 className="live-neighbors-title">같은 방향의 이웃</h3>
            )}
            {!arrived &&
              (neighbors.length ? (
                neighbors.map((peer) => (
                  <div className="live-neighbor" key={peer.id}>
                    <FriendAvatar tone={peer.avatar} accessory={peer.accessory} look={peer.look} />
                    <div>
                      <strong>{peer.name}</strong>
                      <small>
                        {peer.mode === "driver"
                          ? `빈자리 ${peer.availableSeats}개`
                          : "차가 필요해요"}{" "}
                        · {peer.time}
                      </small>
                      <span>{peer.verified ? "운영자 확인 완료" : "운영자 확인 대기"}</span>
                    </div>
                    <button
                      className="text-link"
                      disabled={busy || user.verification !== "verified" || !peer.verified}
                      onClick={() => onPropose(peer.id)}
                    >
                      함께 귀가 제안
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ))
              ) : !room.proposals.length ? (
                <div className="live-neighbor-wait">
                  <p className="live-neighbors-empty">아직 같은 방향의 이웃이 없어요.</p>
                </div>
              ) : null)}
            {accepted
              .filter((p) => !p.arrivedAt)
              .map((p) => (
                <button
                  key={p.id}
                  className="text-link live-proposal-cancel"
                  disabled={busy}
                  onClick={() => onRespond(p.id, "cancel")}
                >
                  {p.peer.name} 님과 귀가 연결 취소
                </button>
              ))}
          </>
        )}
      </div>
    </section>
  );
}

export function Timeline({
  route,
  startTime,
  meetingPoint,
  stops,
  destination,
  driver,
  eta,
  onEditDrop,
}: {
  route: TripRoute | null;
  startTime: string;
  meetingPoint: string;
  stops: RouteStop[];
  destination: RouteStop | null;
  driver: boolean;
  eta: (leg: number) => number | null;
  onEditDrop: () => void;
}) {
  const at = (leg: number) => {
    const t = eta(leg);
    return t ? `약 ${clockTime(t)}` : "";
  };
  return (
    <ol className="trip-timeline" aria-label="귀가 일정">
      <li className="is-ride">
        <span className="trip-dot is-art" aria-hidden="true">
          <PodongiDrivingArt size={40} />
        </span>
        <b>출발</b>
        <span>
          <strong>{startTime || "시간 미정"}</strong>
          <small>{meetingPoint}</small>
        </span>
      </li>
      {driver &&
        stops.map((s, i) => (
          <li key={i} className="is-ride">
            <span className="trip-dot" aria-hidden="true">
              {i + 1}
            </span>
            <b>경유</b>
            <span>
              <strong>{at(i) || "예상 시각 계산 중"}</strong>
              <small>{s.label}</small>
            </span>
          </li>
        ))}
      <li>
        <span className="trip-dot is-art" aria-hidden="true">
          <PodongiHomeArt size={40} />
        </span>
        <b>{driver ? "도착" : "하차"}</b>
        {destination ? (
          <span>
            <strong>{route?.legs ? at(route.legs.length - 1) : route ? "" : "경로 계산 중"}</strong>
            <small>{destination.label}</small>
          </span>
        ) : (
          <span>
            <strong>내릴 곳을 정해 주세요</strong>
            <button type="button" className="text-link" onClick={onEditDrop}>
              집 저장하기
            </button>
          </span>
        )}
      </li>
    </ol>
  );
}

// Accepted ride → 출발 → 도착. The passenger confirms arrival; then Eoulleong gives the driver grape points.
function TripActions({
  accepted,
  driver,
  busy,
  onRide,
}: {
  accepted: Proposal[];
  driver: boolean;
  busy: boolean;
  onRide: (id: string, step: "depart" | "arrive") => void;
}) {
  if (!accepted.length) return null;
  const waiting = accepted.filter((p) => !p.departedAt),
    riding = accepted.filter((p) => p.departedAt && !p.arrivedAt),
    done = accepted.filter((p) => p.arrivedAt);
  return (
    <div className="trip-actions">
      {waiting.length > 0 && (
        <button
          className="btn primary full"
          disabled={busy}
          onClick={() => waiting.forEach((p) => onRide(p.id, "depart"))}
        >
          출발했어요
        </button>
      )}
      {riding.length > 0 &&
        (driver ? (
          <p className="trip-note">함께 탄 이웃이 도착을 확인하면 어울렁이 포도송이를 드려요.</p>
        ) : (
          <button
            className="btn primary full"
            disabled={busy}
            onClick={() => riding.forEach((p) => onRide(p.id, "arrive"))}
          >
            잘 도착했어요
          </button>
        ))}
      {done.length > 0 && (
        <p className="trip-note">
          {driver
            ? done.some((p) => p.grapes)
              ? `도착 확인 완료 · 포도송이 ${done.reduce((n, p) => n + (p.grapes || 0), 0)}송이를 받았어요`
              : "도착 확인 완료 · 오늘 받을 수 있는 포도송이를 모두 받았어요"
            : done[0].grapes
              ? "도착을 확인했어요. 운전한 이웃에게 어울렁이 포도송이를 드렸어요."
              : "도착을 확인했어요. 함께 와 줘서 고마워요."}
        </p>
      )}
    </div>
  );
}
