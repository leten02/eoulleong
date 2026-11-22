import { useEffect, useRef, useState } from "react";
import { MapPin, Flag } from "lucide-react";
import { loadSdk } from "./kakao-maps-sdk";
import { kakaoPlaceLink, type PublicPlace } from "./places";

type Point = { lat: number; lng: number };
export type RouteStop = Point & { label: string };
type RideRoute = {
  from: Point;
  to: Point & { label: string };
  distance: number | null;
  duration: number | null;
  path: [number, number][];
  estimated: boolean;
};

export function routeSummary(route: Pick<RideRoute, "distance" | "duration" | "estimated"> | null) {
  if (!route || route.estimated || route.duration == null || route.distance == null)
    return "차로 가는 길을 지도에서 확인해요";
  const minutes = Math.max(1, Math.round(route.duration / 60)),
    km = route.distance / 1000;
  return `차로 약 ${minutes}분 · ${km < 10 ? km.toFixed(1) : Math.round(km)}km`;
}

// Start (public meeting place) → optional stops → destination, drawn like a ride app.
// The destination is either a neighbourhood office (area) or a saved drop point (to).
export default function RideRouteMap({
  mapsKey,
  meetingPoint,
  place,
  area,
  to,
  stops = [],
  note,
  onSetHome,
}: {
  mapsKey: string;
  meetingPoint: string;
  place?: PublicPlace | null;
  area?: string;
  to?: RouteStop | null;
  stops?: RouteStop[];
  note?: string;
  onSetHome?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [route, setRoute] = useState<RideRoute | null>(null),
    [failed, setFailed] = useState(false);
  const key = JSON.stringify([place?.lat, place?.lng, area, to, stops]);
  useEffect(() => {
    if (!place) return;
    // No destination yet: show the start alone so the map still reads as the way home.
    if (!area && !to) {
      setRoute({
        from: place,
        to: { lat: place.lat, lng: place.lng, label: "" },
        distance: null,
        duration: null,
        path: [[place.lat, place.lng]],
        estimated: true,
      });
      return;
    }
    const control = new AbortController();
    setRoute(null);
    const query = new URLSearchParams({ lat: String(place.lat), lng: String(place.lng) });
    if (to) {
      query.set("to", `${to.lat},${to.lng}`);
      query.set("label", to.label);
    } else if (area) query.set("area", area);
    if (stops.length) query.set("via", stops.map((s) => `${s.lat},${s.lng}`).join(";"));
    fetch("/api/route?" + query, { credentials: "same-origin", signal: control.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (body?.data) setRoute(body.data);
      })
      .catch(() => undefined);
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!mapsKey || !route || !ref.current) return;
    let live = true,
      observer: ResizeObserver | undefined;
    const drawn: any[] = [];
    setFailed(false);
    loadSdk(mapsKey)
      .then(() => {
        if (!live || !ref.current) return;
        const k = window.kakao.maps;
        const map = new k.Map(ref.current, {
          center: new k.LatLng(route.from.lat, route.from.lng),
          level: 8,
          scrollwheel: false,
        });
        const path = route.path.map(([lat, lng]) => new k.LatLng(lat, lng));
        const startOnly = !area && !to;
        if (!startOnly)
          drawn.push(
            new k.Polyline({
              map,
              path,
              strokeWeight: 6,
              strokeColor: "#315e7d",
              strokeOpacity: route.estimated ? 0.5 : 0.9,
              strokeStyle: route.estimated ? "shortdash" : "solid",
            }),
          );
        const pin = (p: Point, kind: string, text = "") =>
          drawn.push(
            new k.CustomOverlay({
              map,
              position: new k.LatLng(p.lat, p.lng),
              yAnchor: 1,
              content: `<span class="ride-pin ride-pin-${kind}" aria-hidden="true">${text}</span>`,
            }),
          );
        pin(route.from, "start");
        stops.forEach((s, i) => pin(s, "stop", String(i + 1)));
        if (!startOnly) pin(route.to, "end");
        const fit = () => {
          map.relayout();
          if (startOnly) {
            map.setLevel(5);
            map.setCenter(path[0]);
            return;
          }
          const bounds = new k.LatLngBounds();
          path.forEach((p: any) => bounds.extend(p));
          map.setBounds(bounds, 48, 32, 48, 32);
        };
        fit();
        observer = new ResizeObserver(fit);
        observer.observe(ref.current);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      observer?.disconnect();
      drawn.forEach((d) => d.setMap(null));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsKey, route]);
  const end = to?.label || area || "";
  return (
    <section className="ride-route-map" aria-label="함께 귀가 경로">
      <div className="ride-route-stage">
        {mapsKey && place && !failed ? (
          <div
            ref={ref}
            className="ride-route-canvas"
            aria-label={`${meetingPoint}에서 ${end}까지 지도`}
          />
        ) : (
          <div className="ride-route-canvas is-empty" aria-hidden="true" />
        )}
        <ol className="ride-route-stops">
          <li>
            <MapPin size={16} />
            <span>
              <small>출발</small>
              <strong>{meetingPoint}</strong>
            </span>
          </li>
          {stops.map((s, i) => (
            <li key={i} className="is-stop">
              <b aria-hidden="true">{i + 1}</b>
              <span>
                <small>{i + 1}번째로 내려 줘요</small>
                <strong>{s.label}</strong>
              </span>
            </li>
          ))}
          <li>
            <Flag size={16} />
            <span>
              <small>도착</small>
              <strong>{end || "집을 저장해 주세요"}</strong>
            </span>
          </li>
        </ol>
        {!end && onSetHome && (
          <button type="button" className="ride-route-set-home btn primary" onClick={onSetHome}>
            집 저장하고 길 보기
          </button>
        )}
      </div>
      <p className="ride-route-summary">
        <strong>{end ? routeSummary(route) : "집까지 경로는 내릴 곳을 저장하면 보여요"}</strong>
        {route && end && (
          <small>
            {note ||
              (to ? "저장한 내릴 곳 기준" : `${route.to.label} 기준 · 집 주소는 공유하지 않아요`)}
          </small>
        )}
      </p>
      <a
        className="text-link"
        href={kakaoPlaceLink(meetingPoint, place, true)}
        target="_blank"
        rel="noopener noreferrer"
      >
        카카오맵에서 출발 장소 길찾기 ↗
      </a>
      {failed && <p role="status">지도를 불러오지 못했어요. 카카오맵에서 확인해 주세요.</p>}
    </section>
  );
}
