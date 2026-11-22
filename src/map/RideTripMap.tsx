import { useEffect, useRef, useState } from "react";
import { Route as RouteIcon } from "lucide-react";
import { loadSdk } from "./kakao-maps-sdk";
import { CarArt, HouseArt } from "../ui/Illustrations";
import { kakaoPlaceLink, type PublicPlace } from "./places";
import type { RouteStop } from "./RideRouteMap";

type Point = { lat: number; lng: number };
export type TripRoute = {
  from: Point;
  to: Point & { label: string };
  distance: number | null;
  duration: number | null;
  legs?: { distance: number; duration: number }[];
  path: [number, number][];
  estimated: boolean;
};

export function useTripRoute(
  place: PublicPlace | null | undefined,
  to: RouteStop | null,
  stops: RouteStop[],
  area?: string,
) {
  const [route, setRoute] = useState<TripRoute | null>(null);
  const key = JSON.stringify([place?.lat, place?.lng, to, stops, area]);
  useEffect(() => {
    if (!place || (!to && !area)) {
      setRoute(null);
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
  return route;
}

// Route line uses the brand grape (--primary #7b3694); Kakao overlays cannot read CSS variables.
// Full-width ride map: the drawn route, a "타는 곳" label at the meeting place, "경유" numbers for drop stops
// and a "내리는 곳" label at the end, like ride apps. "전체 경로보기" fits the whole way again.
export default function RideTripMap({
  mapsKey,
  meetingPoint,
  place,
  route,
  stops,
  endLabel,
  onSetHome,
  quiet = false,
}: {
  /** Just the town map: no 타는 곳 pin or labels (함께 귀가 with nothing to show yet). */
  quiet?: boolean;
  mapsKey: string;
  meetingPoint: string;
  place?: PublicPlace | null;
  route: TripRoute | null;
  stops: RouteStop[];
  endLabel: string;
  onSetHome?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    fitRef = useRef<() => void>(() => {}),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!mapsKey || !place || !ref.current) return;
    let live = true,
      observer: ResizeObserver | undefined;
    const drawn: any[] = [];
    setFailed(false);
    // A blocked or unauthorised map key never answers: fall back to the drawn route after 8 seconds.
    const giveUp = setTimeout(() => {
      if (live) setFailed(true);
    }, 8000);
    loadSdk(mapsKey)
      .then(() => {
        clearTimeout(giveUp);
        if (!live || !ref.current) return;
        const k = window.kakao.maps;
        const start = new k.LatLng(place.lat, place.lng);
        const map = new k.Map(ref.current, { center: start, level: 5, scrollwheel: false });
        const label = (p: Point, html: string, yAnchor = 2.1) =>
          drawn.push(
            new k.CustomOverlay({
              map,
              position: new k.LatLng(p.lat, p.lng),
              yAnchor,
              content: html,
            }),
          );
        const path = route ? route.path.map(([lat, lng]) => new k.LatLng(lat, lng)) : [start];
        if (route && !route.estimated)
          drawn.push(
            new k.Polyline({
              map,
              path,
              strokeWeight: 7,
              strokeColor: "#7b3694",
              strokeOpacity: 0.95,
            }),
          );
        else if (route)
          drawn.push(
            new k.Polyline({
              map,
              path,
              strokeWeight: 5,
              strokeColor: "#7b3694",
              strokeOpacity: 0.6,
              strokeStyle: "shortdash",
            }),
          );
        if (!quiet) {
          label(place, '<span class="trip-pin trip-pin-start" aria-hidden="true"></span>', 1);
          label(
            place,
            `<a class="trip-label" href="${kakaoPlaceLink(meetingPoint, place, true)}" target="_blank" rel="noopener noreferrer">타는 곳 <b>›</b></a>`,
          );
        }
        stops.forEach((s, i) =>
          label(s, `<span class="trip-via" aria-hidden="true">${i + 1}</span>`, 0.5),
        );
        if (route) {
          label(route.to, '<span class="trip-pin trip-pin-end" aria-hidden="true"></span>', 1);
          label(route.to, `<span class="trip-label">${endLabel} <b>›</b></span>`);
        }
        const fit = () => {
          map.relayout();
          if (path.length < 2) {
            map.setCenter(start);
            map.setLevel(5);
            return;
          }
          const b = new k.LatLngBounds();
          path.forEach((p: any) => b.extend(p));
          map.setBounds(b, 70, 40, 40, 40);
        };
        fitRef.current = fit;
        fit();
        observer = new ResizeObserver(fit);
        observer.observe(ref.current);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      clearTimeout(giveUp);
      observer?.disconnect();
      drawn.forEach((d) => d.setMap(null));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsKey, place?.lat, place?.lng, route, endLabel, stops.length, quiet]);
  return (
    <div className="trip-map">
      {mapsKey && place && !failed ? (
        <div
          ref={ref}
          className="trip-map-canvas"
          aria-label={`${meetingPoint}에서 ${endLabel}까지 지도`}
        />
      ) : route ? (
        <RouteSketch
          route={route}
          stops={stops}
          label={`${meetingPoint}에서 ${endLabel}까지 경로`}
        />
      ) : (
        <div className="trip-map-canvas is-empty" aria-hidden="true" />
      )}
      {failed && !route && (
        <p className="trip-map-failed" role="status">
          지도를 불러오지 못했어요. 카카오맵에서 확인해 주세요.
        </p>
      )}
      {!route && onSetHome ? (
        <button type="button" className="trip-map-action is-primary" onClick={onSetHome}>
          집 저장하고 길 보기
        </button>
      ) : (
        route && (
          <button type="button" className="trip-map-action" onClick={() => fitRef.current()}>
            <RouteIcon size={16} />
            전체 경로보기
          </button>
        )
      )}
    </div>
  );
}

// When the Kakao map cannot load (unregistered address, outage), draw the real route coordinates as a simple sketch
// so the way home is still visible: grape line, car at the start, numbered stops, house at the end.
function RouteSketch({
  route,
  stops,
  label,
}: {
  route: TripRoute;
  stops: RouteStop[];
  label: string;
}) {
  const points = [...route.path, ...stops.map((s) => [s.lat, s.lng] as [number, number])];
  const lats = points.map((p) => p[0]),
    lngs = points.map((p) => p[1]);
  const pad = 0.18,
    minLat = Math.min(...lats),
    maxLat = Math.max(...lats),
    minLng = Math.min(...lngs),
    maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat - minLat, 0.002),
    spanLng = Math.max(maxLng - minLng, 0.002);
  const x = (lng: number) => (pad + ((1 - 2 * pad) * (lng - minLng)) / spanLng) * 100,
    y = (lat: number) => (pad + ((1 - 2 * pad) * (maxLat - lat)) / spanLat) * 100;
  const line = route.path
    .map(([lat, lng]) => `${x(lng).toFixed(2)},${y(lat).toFixed(2)}`)
    .join(" ");
  const at = (lat: number, lng: number) => ({ left: `${x(lng)}%`, top: `${y(lat)}%` });
  return (
    <div className="trip-map-canvas route-sketch" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline
          points={line}
          fill="none"
          stroke="#fff"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line}
          fill="none"
          stroke="#7b3694"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={route.estimated ? "10 10" : undefined}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="sketch-pin" style={at(route.from.lat, route.from.lng)}>
        <CarArt size={34} />
      </span>
      {stops.map((s, i) => (
        <span key={i} className="sketch-pin sketch-via" style={at(s.lat, s.lng)}>
          {i + 1}
        </span>
      ))}
      <span className="sketch-pin" style={at(route.to.lat, route.to.lng)}>
        <HouseArt size={38} />
      </span>
    </div>
  );
}
