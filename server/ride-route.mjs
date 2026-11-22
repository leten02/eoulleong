// Route from the public meeting place to the neighbourhood a ride goes to, via Kakao Mobility directions.
// Destinations are district offices, never a person's home: the app only knows the neighbourhood.
import { unseal } from "./kakao.mjs";

export const rideAreas = {
  "대전 동구": { lat: 36.3119, lng: 127.4549, label: "대전 동구청" },
  "대전 중구": { lat: 36.3256, lng: 127.4213, label: "대전 중구청" },
  "대전 서구": { lat: 36.3554, lng: 127.3838, label: "대전 서구청" },
  "대전 유성구": { lat: 36.3623, lng: 127.3563, label: "대전 유성구청" },
  "대전 대덕구": { lat: 36.3466, lng: 127.4156, label: "대전 대덕구청" },
  옥천읍: { lat: 36.3064, lng: 127.5711, label: "옥천군청" },
};

// Keeps the drawn line light: at most `max` points, always including both ends.
export function thinPath(points, max = 240) {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export async function rideRoute(
  env,
  from,
  area,
  fetcher = fetch,
  { to: target = null, via = [] } = {},
) {
  const office = rideAreas[area];
  if (!office && !target) throw Error("unknown_area");
  const to = target
    ? { lat: target.lat, lng: target.lng, label: target.label || "도착" }
    : { lat: office.lat, lng: office.lng, label: office.label };
  const base = {
    from,
    to,
    via,
    distance: null,
    duration: null,
    path: [[from.lat, from.lng], ...via.map((p) => [p.lat, p.lng]), [to.lat, to.lng]],
    estimated: true,
  };
  if (!env.KAKAO_REST_API_KEY) return base;
  try {
    const headers = { Authorization: "KakaoAK " + env.KAKAO_REST_API_KEY };
    const response = via.length
      ? await fetcher("https://apis-navi.kakaomobility.com/v1/waypoints/directions", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            origin: { x: from.lng, y: from.lat },
            destination: { x: to.lng, y: to.lat },
            waypoints: via.map((p) => ({ x: p.lng, y: p.lat })),
            priority: "RECOMMEND",
          }),
        })
      : await fetcher(
          `https://apis-navi.kakaomobility.com/v1/directions?origin=${from.lng},${from.lat}&destination=${to.lng},${to.lat}&priority=RECOMMEND`,
          { headers, signal: AbortSignal.timeout(8000) },
        );
    if (!response.ok) return base;
    const route = (await response.json()).routes?.[0];
    if (!route || route.result_code !== 0) return base;
    const points = [];
    for (const section of route.sections || [])
      for (const road of section.roads || [])
        for (let i = 0; i + 1 < road.vertexes.length; i += 2)
          points.push([road.vertexes[i + 1], road.vertexes[i]]);
    if (points.length < 2) return base;
    return {
      ...base,
      distance: route.summary.distance,
      duration: route.summary.duration,
      legs: (route.sections || []).map((section) => ({
        distance: section.distance,
        duration: section.duration,
      })),
      path: thinPath(points),
      estimated: false,
    };
  } catch {
    return base;
  }
}

// Nearest-first drop order from the start; with at most three stops this matches the best order in practice.
export function dropOrder(from, stops) {
  const left = [...stops],
    order = [];
  let here = from;
  const d = (a, b) =>
    Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180));
  while (left.length) {
    left.sort((a, b) => d(here, a) - d(here, b));
    here = left.shift();
    order.push(here);
  }
  return order;
}

function readCoordinate(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

// Per-instance limit: 30 route lookups per account per 10 minutes protects the Kakao Mobility quota.
const routeHits = new Map();
export function allowRoute(id, now = Date.now(), limit = 30, windowMs = 600000) {
  const hits = (routeHits.get(id) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    routeHits.set(id, hits);
    return false;
  }
  hits.push(now);
  routeHits.set(id, hits);
  if (routeHits.size > 5000) routeHits.delete(routeHits.keys().next().value);
  return true;
}

export function createRouteHandler(env = process.env, fetcher = fetch) {
  return async function handle(req, res) {
    const send = (status, data) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.end(JSON.stringify(data));
    };
    const url = new URL(req.url, "http://local");
    const cookie = (req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("eoulleong_session="));
    const session = env.SESSION_SECRET ? unseal(cookie?.slice(18) || "", env.SESSION_SECRET) : null;
    if (!session) return send(401, { error: "카카오 로그인 후 이용해 주세요." });
    if (!allowRoute(String(session.id)))
      return send(429, { error: "경로를 너무 자주 찾았어요. 잠시 후 다시 시도해 주세요." });
    // Korea bounding box keeps the API from being used as a general routing proxy.
    const point = (raw) => {
      const [a, b] = (raw || "").split(",");
      const lat = readCoordinate(a, 33, 39),
        lng = readCoordinate(b, 124, 132);
      return lat === null || lng === null ? null : { lat, lng };
    };
    const lat = readCoordinate(url.searchParams.get("lat"), 33, 39),
      lng = readCoordinate(url.searchParams.get("lng"), 124, 132),
      area = url.searchParams.get("area") || "";
    const to = url.searchParams.get("to") ? point(url.searchParams.get("to")) : null,
      viaRaw = (url.searchParams.get("via") || "").split(";").filter(Boolean),
      via = viaRaw.map(point);
    if (
      lat === null ||
      lng === null ||
      (!rideAreas[area] && !to) ||
      (url.searchParams.get("to") && !to) ||
      via.length > 3 ||
      via.some((p) => !p)
    )
      return send(400, { error: "출발 장소와 도착지를 확인해 주세요." });
    return send(200, {
      data: await rideRoute(env, { lat, lng }, area, fetcher, {
        to: to && { ...to, label: url.searchParams.get("label")?.slice(0, 40) || "도착" },
        via,
      }),
    });
  };
}
export default createRouteHandler();
