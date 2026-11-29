// 옥천군 교육포털 평생학습 → 공식 프로그램. Once a day, read the newest programs and keep the ones a worker
// can attend (weekday from 18:00, or a weekend), and publish them with the source link.
// The portal is 공공누리 제1유형 (출처표시): every fact is copied from the official page, never rewritten,
// and the source is named in the description. A program whose place cannot be found on the map is skipped.
import { kstDay } from "./kst.mjs";
import { officialProgram, upsertOfficialPrograms } from "./official-programs.mjs";

const SITE = "https://www.oc.go.kr/edulife";
export const EDULIFE_PUBLISHER = "옥천군 평생학습";
const UA = { "User-Agent": "Mozilla/5.0 (compatible; eoulleong-bot; +https://eoulleong.kr)" };

const named = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
// One pass, so "&amp;lt;" stays "&lt;".
const decode = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e) =>
      e[0] === "#"
        ? String.fromCodePoint(
            e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)),
          )
        : (named[e.toLowerCase()] ?? m),
    );
const clean = (s) => decode(s).replace(/\s+/g, " ").trim();

/** Program numbers on a list page whose classes start today or later ("2026-11-29" in KST). */
export function listProgramNumbers(html, today) {
  const out = [];
  for (const row of html.split(/<tr[\s>]/).slice(1)) {
    const no = row.match(/progrmNo=(\d+)/)?.[1];
    // Columns: 번호, 과정분류, 프로그램명, 모집기간, 교육기간, 신청/정원, 상태.
    const classStart = row.split(/<td[\s>]/)[5]?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (no && classStart && classStart >= today && !out.includes(no)) out.push(no);
  }
  return out;
}

/** Fields of one detail page, as written by the portal. */
export function parseProgramPage(html) {
  const field = (name) => {
    const m = html.match(
      new RegExp(
        `<span class="desc_title">${name}</span>[\\s\\S]*?<span class="desc_text">([\\s\\S]*?)</span>`,
      ),
    );
    return m ? clean(m[1]) : "";
  };
  const title = clean(html.match(/<span class="category_title">([\s\S]*?)<\/span>/)?.[1] || "")
    .replace(/^\([^)]*\)\s*/, "")
    .trim();
  const body = decode(html.match(/<pre>([\s\S]*?)<\/pre>/)?.[1] || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const [applyFrom = "", applyTo = ""] = field("신청기간")
    .split("~")
    .map((s) => s.trim());
  const [classFrom = "", classTo = ""] = field("교육기간")
    .split("~")
    .map((s) => s.trim());
  const quota = field("신청/정원").match(/전체\s*:\s*\d+\s*\/\s*(\d+)/)?.[1];
  const line = (key) =>
    body
      .find((l) => l.replace(/^[○•\-*]\s*/, "").startsWith(key))
      ?.replace(/^[○•\-*]\s*/, "")
      .slice(key.length)
      .replace(/^\s*[:：]\s*/, "")
      .trim() || "";
  return {
    title,
    applyFrom: applyFrom.slice(0, 10),
    applyTo: applyTo.slice(0, 10),
    classFrom,
    classTo,
    time: field("교육시간"),
    place: field("교육장소"),
    target: field("교육대상"),
    fee: field("수강료"),
    capacity: quota ? Number(quota) : 0,
    how: line("신청방법"),
    contact: line("문의전화") || line("문의"),
    body,
  };
}

const weekdayOf = (day) => new Date(day + "T12:00:00Z").getUTCDay();
const nextDay = (day) =>
  new Date(Date.parse(day + "T12:00:00Z") + 86400e3).toISOString().slice(0, 10);
// "토요일", "(토)", "화·토", "수, 토" — a bare 토/일 needs a separator on both sides ("10일간" is not Sunday).
const saturday = /토요일|[,\s(·~]토[,\s)·~]/;
const sunday = /일요일|[,\s(·~]일[,\s)·~]/;

/**
 * The first session a worker can make: an evening (from 18:00) on the first class day, or else the
 * first Saturday or Sunday the schedule names. `fits` is false for weekday-daytime classes.
 */
export function sessionOf(p) {
  const m = p.time.match(/(\d{1,2}):(\d{2})\s*[~\-–]\s*(\d{1,2}):(\d{2})/);
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(p.classFrom)) return null;
  const pad = (h) => String(h).padStart(2, "0");
  const start = `${pad(m[1])}:${m[2]}`,
    end = `${pad(m[3])}:${m[4]}`;
  if (Number(m[1]) >= 18) return { date: p.classFrom, start, end, fits: true };
  const last = /^\d{4}-\d{2}-\d{2}$/.test(p.classTo) ? p.classTo : p.classFrom;
  const text = ` ${p.time} `;
  const days = [
    ...(saturday.test(text) || /주말/.test(text) ? [6] : []),
    ...(sunday.test(text) || /주말/.test(text) ? [0] : []),
  ];
  // A one-day class on a weekend fits even when the time line names no day.
  if (!days.length && last === p.classFrom)
    days.push(weekdayOf(p.classFrom) % 6 === 0 ? weekdayOf(p.classFrom) : -1);
  for (let day = p.classFrom, n = 0; day <= last && n < 120; day = nextDay(day), n++)
    if (days.includes(weekdayOf(day))) return { date: day, start, end, fits: true };
  return { date: p.classFrom, start, end, fits: false };
}

/** The official program record, or null when it is not for workers or lacks a date. */
export function programFrom(no, p, place) {
  const session = sessionOf(p);
  // No announced quota means no honest number to show, so the class waits for an operator.
  if (!session?.fits || !p.title || !p.applyTo || !p.capacity || !place) return null;
  const url = `${SITE}/viewTnCnteduProgrmU.do?key=3890&progrmNo=${no}`;
  const schedule = `${p.classFrom}${p.classTo && p.classTo !== p.classFrom ? ` ~ ${p.classTo}` : ""} · ${p.time}`;
  return {
    slug: `edulife-${no}`,
    publisher: EDULIFE_PUBLISHER,
    title: p.title.slice(0, 160),
    description: [
      `교육 일정: ${schedule}`,
      ...p.body.filter((l) => !/문의|신청방법|교육장소|교육기간|운영과정/.test(l)).slice(0, 6),
      "출처: 옥천군 교육포털 평생학습 (공공누리 제1유형)",
    ]
      .join("\n")
      .slice(0, 1500),
    activity: "평생학습",
    startsAt: `${session.date}T${session.start}:00+09:00`,
    endsAt: `${session.date}T${session.end}:00+09:00`,
    meetingPoint: p.place.slice(0, 160),
    meetingLocation: place,
    capacity: Math.min(p.capacity, 10000),
    cost: p.fee ? `수강료 ${p.fee} (공식 안내 기준)` : "공식 안내에서 확인해 주세요.",
    sourceUrl: url,
    applyUrl: url,
    registrationStart: p.applyFrom || p.applyTo,
    registrationEnd: p.applyTo,
    eligibility: p.target || "공식 안내에서 확인해 주세요.",
    selection: p.how || "공식 안내에서 확인해 주세요.",
    cancellation: "공식 안내에서 확인해 주세요.",
    contact: (p.contact || "옥천군 평생학습 담당").slice(0, 200),
  };
}

/** Candidate search words for a place like "주민정보화교육장(다목적회관 3층)" or "센터(옥천읍 가화4길 58) 2층". */
export function placeQueries(place) {
  const inner = [...place.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim());
  const outer = place
    .replace(/\([^)]*\)/g, " ")
    .replace(/\d+층.*$/, "")
    .trim();
  const address = inner.find((s) => /[가-힣0-9]+(로|길)\s*\d/.test(s));
  const named = [outer, ...inner.filter((s) => s !== address)]
    .map((s) =>
      s
        .replace(/\d+층.*$/, "")
        .replace(/\s*\/.*$/, "")
        .trim(),
    )
    .filter((s) => s.length >= 2);
  return { address: address ? `충북 옥천군 ${address}` : "", names: [...new Set(named)] };
}

/** Kakao local search, limited to results inside 옥천군. */
export async function locate(place, key, fetcher = fetch) {
  if (!key) return null;
  const headers = { Authorization: "KakaoAK " + key };
  const get = async (path, query) => {
    const r = await fetcher(
      `https://dapi.kakao.com/v2/local/search/${path}.json?query=${encodeURIComponent(query)}`,
      { headers, signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) return [];
    return (await r.json()).documents || [];
  };
  const inOkcheon = (d) =>
    /옥천군/.test(d.address_name || d.road_address_name || d.address?.address_name || "");
  const { address, names } = placeQueries(place);
  if (address) {
    const hit = (await get("address", address)).find(inOkcheon);
    if (hit)
      return {
        id: `addr-${hit.x}-${hit.y}`.slice(0, 80),
        name: place.slice(0, 160),
        address: (hit.road_address?.address_name || hit.address_name).slice(0, 240),
        lat: Number(hit.y),
        lng: Number(hit.x),
      };
  }
  for (const name of names) {
    const hit = (await get("keyword", `옥천 ${name}`)).find(inOkcheon);
    if (hit)
      return {
        id: String(hit.id).slice(0, 80),
        name: hit.place_name.slice(0, 160),
        address: (hit.road_address_name || hit.address_name).slice(0, 240),
        lat: Number(hit.y),
        lng: Number(hit.x),
      };
  }
  return null;
}

/**
 * Reads the first list pages, then each upcoming program; publishes the ones for workers.
 * One bad page or record is skipped, never the whole run, and the run stops at `budgetMs`.
 */
export async function runEdulifeFeed(
  env,
  sql,
  { now = Date.now(), fetcher = fetch, budgetMs = 60e3 } = {},
) {
  if (!env.KAKAO_REST_API_KEY) {
    console.warn("Edulife feed needs KAKAO_REST_API_KEY to place classes on the map");
    return { checked: 0, published: 0, skipped: 0 };
  }
  const today = kstDay(now);
  const until = Date.now() + budgetMs;
  const page = async (url) => {
    const left = Math.max(1000, Math.min(15000, until - Date.now()));
    const r = await fetcher(url, { headers: UA, signal: AbortSignal.timeout(left) });
    if (!r.ok) throw Error(`edulife ${r.status}`);
    return r.text();
  };
  const numbers = [];
  for (const n of [1, 2]) {
    const html = await page(`${SITE}/selectTnCnteduProgrmListU.do?key=3890&cpn=${n}`);
    for (const no of listProgramNumbers(html, today)) if (!numbers.includes(no)) numbers.push(no);
  }
  const programs = [],
    skipped = [];
  for (const no of numbers.slice(0, 20)) {
    if (Date.now() > until) {
      skipped.push({ no, reason: "time" });
      continue;
    }
    try {
      const p = parseProgramPage(
        await page(`${SITE}/viewTnCnteduProgrmU.do?key=3890&progrmNo=${no}`),
      );
      // Only classes a worker can attend and still apply to.
      if (!sessionOf(p)?.fits || !p.applyTo || p.applyTo < today) continue;
      const place = await locate(p.place, env.KAKAO_REST_API_KEY, fetcher).catch(() => null);
      const program = programFrom(no, p, place);
      if (!program) {
        skipped.push({ no, reason: place ? "incomplete" : "place", place: p.place });
        continue;
      }
      programs.push(officialProgram(program));
    } catch (e) {
      skipped.push({ no, reason: e?.message || "error" });
    }
  }
  if (skipped.length) console.warn("Edulife programs skipped", { skipped });
  // A program an operator took down stays down.
  const hidden = programs.length
    ? await sql.unsafe(
        "SELECT slug FROM eoulleong.official_programs WHERE is_test=false AND status<>'published' AND slug = ANY($1::text[])",
        [programs.map((p) => p.slug)],
      )
    : [];
  const fresh = programs.filter((p) => !hidden.some((h) => h.slug === p.slug));
  const saved = fresh.length ? await upsertOfficialPrograms(sql, fresh) : [];
  return { checked: numbers.length, published: saved.length, skipped: skipped.length };
}
