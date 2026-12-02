// Used by the operator import command, not by public write requests.
const allowed = new Set([
  "www.instagram.com",
  "instagram.com",
  "form.naver.com",
  "linktr.ee",
  "www.oc.go.kr",
  "oc.go.kr",
  "www.cpu.ac.kr",
  "nol.yanolja.com",
  "tickets.interpark.com",
]);
function text(value, name, min = 1, max = 1500) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max)
    throw Error(`Invalid program ${name}`);
  return value.trim();
}
function url(value, name) {
  const normalized = text(value, name, 10, 1000);
  const parsed = new URL(normalized);
  if (
    parsed.protocol !== "https:" ||
    !allowed.has(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.port
  )
    throw Error(`Invalid official ${name}`);
  parsed.hash = "";
  return parsed.href;
}
function day(value, name) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    new Date(value + "T00:00:00Z").toISOString().slice(0, 10) !== value
  )
    throw Error(`Invalid ${name}`);
  return value;
}
export function officialProgram(value) {
  if (!value || typeof value !== "object") throw Error("Program required");
  const slug = text(value.slug, "slug", 3, 100);
  if (!/^[a-z0-9-]+$/.test(slug)) throw Error("Invalid program slug");
  const start = text(value.startsAt, "start"),
    end = text(value.endsAt, "end");
  if (
    !Number.isFinite(Date.parse(start)) ||
    !Number.isFinite(Date.parse(end)) ||
    Date.parse(end) <= Date.parse(start)
  )
    throw Error("Invalid program time");
  const registrationStart = day(value.registrationStart, "registration start"),
    registrationEnd = day(value.registrationEnd, "registration end");
  if (registrationEnd < registrationStart) throw Error("Invalid registration window");
  const p = value.meetingLocation;
  if (
    !p ||
    !Number.isFinite(p.lat) ||
    !Number.isFinite(p.lng) ||
    p.lat < 33 ||
    p.lat > 39 ||
    p.lng < 124 ||
    p.lng > 132
  )
    throw Error("Invalid program place");
  // Some public programs (performances, open classes) publish no headcount; show "공식 안내 확인".
  if (
    value.capacity !== null &&
    (!Number.isInteger(value.capacity) || value.capacity < 1 || value.capacity > 10000)
  )
    throw Error("Invalid program quota");
  return {
    slug,
    publisher: text(value.publisher, "publisher", 1, 100),
    title: text(value.title, "title", 2, 160),
    description: text(value.description, "description"),
    activity: text(value.activity, "activity", 1, 80),
    startsAt: start,
    endsAt: end,
    meetingPoint: text(value.meetingPoint, "place", 1, 160),
    meetingLocation: {
      id: text(p.id, "place id", 1, 80),
      name: text(p.name, "place name", 1, 160),
      address: text(p.address, "address", 1, 240),
      lat: p.lat,
      lng: p.lng,
    },
    capacity: value.capacity,
    cost: text(value.cost, "cost", 1, 300),
    sourceUrl: url(value.sourceUrl, "source URL"),
    applyUrl: url(value.applyUrl, "application URL"),
    registrationStart,
    registrationEnd,
    eligibility: text(value.eligibility, "eligibility", 1, 1000),
    selection: text(value.selection, "selection", 1, 1000),
    cancellation: text(value.cancellation, "cancellation", 1, 1000),
    contact: text(value.contact, "contact", 1, 200),
  };
}
export async function upsertOfficialPrograms(sql, programs, isTest = false) {
  return sql.begin(async (tx) => {
    const saved = [];
    for (const raw of programs) {
      const p = officialProgram(raw);
      const rows = await tx.unsafe(
        `INSERT INTO eoulleong.official_programs
        (slug,publisher,title,description,activity,starts_at,ends_at,place,place_point,capacity,cost,source_url,apply_url,registration_start,registration_end,eligibility,selection,cancellation,contact,is_test,verified_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,now())
        ON CONFLICT(slug,is_test) DO UPDATE SET publisher=EXCLUDED.publisher,title=EXCLUDED.title,description=EXCLUDED.description,activity=EXCLUDED.activity,
          starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,place=EXCLUDED.place,place_point=EXCLUDED.place_point,capacity=EXCLUDED.capacity,
          cost=EXCLUDED.cost,source_url=EXCLUDED.source_url,apply_url=EXCLUDED.apply_url,registration_start=EXCLUDED.registration_start,
          registration_end=EXCLUDED.registration_end,eligibility=EXCLUDED.eligibility,selection=EXCLUDED.selection,cancellation=EXCLUDED.cancellation,
          contact=EXCLUDED.contact,status='published',verified_at=now(),updated_at=now()
        RETURNING id,title,source_url`,
        [
          p.slug,
          p.publisher,
          p.title,
          p.description,
          p.activity,
          p.startsAt,
          p.endsAt,
          p.meetingPoint,
          JSON.stringify(p.meetingLocation),
          p.capacity,
          p.cost,
          p.sourceUrl,
          p.applyUrl,
          p.registrationStart,
          p.registrationEnd,
          p.eligibility,
          p.selection,
          p.cancellation,
          p.contact,
          isTest,
        ],
      );
      saved.push(rows[0]);
    }
    return saved;
  });
}
