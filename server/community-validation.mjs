const areas = ["대전 동구", "대전 중구", "대전 서구", "대전 유성구", "대전 대덕구", "옥천읍"];
const activities = [
  "같이 저녁 먹기",
  "보드게임 한 판",
  "동네 한 바퀴",
  "커피와 수다",
  "같이 운동하기",
];
const moods = ["", "편하게 이야기할래요", "조용히 듣고 싶어요", "새로운 걸 해볼래요"];
// Must match src/characters/look.ts (a test checks this).
export const lookChoices = {
  face: ["smile", "bright", "wink", "surprise", "excited", "sleepy", "shy"],
  hat: ["", "beanie", "straw", "cap", "crown", "ribbon", "flower"],
  glasses: ["", "round", "sunglasses", "heart"],
  top: ["", "stripe", "knit", "hoodie", "overalls"],
  neck: ["", "scarf", "bowtie", "lei"],
  shoes: ["", "sneakers", "boots", "loafers"],
};
export class InputError extends Error {}
const fail = (message) => {
  throw new InputError(message);
};
const text = (v, min, max, label) => {
  if (typeof v !== "string") fail(`${label}을 확인해 주세요.`);
  const s = v.trim().normalize("NFC");
  // Reject invisible control characters (tabs and line breaks are allowed).
  // eslint-disable-next-line no-control-regex
  if (s.length < min || s.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))
    fail(`${label}은 ${min}~${max}자로 입력해 주세요.`);
  return s;
};
const one = (v, choices, label) => (choices.includes(v) ? v : fail(`${label}을 골라 주세요.`));
const uuid = (v) =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
    ? v
    : fail("대상을 다시 선택해 주세요.");
const integer = (v, min, max) =>
  Number.isInteger(v) && v >= min && v <= max ? v : fail("인원과 빈자리를 확인해 주세요.");
const boolean = (v) => (typeof v === "boolean" ? v : fail("선택 조건을 확인해 주세요."));
// Date left for later: a placeholder 60 days out keeps the order open until the maximum fills;
// screens show '모이면 정해요' instead of these times.
// Menus a group order offers: 2–8 named choices with their own price (none = one item at unitPrice).
export function menuOptions(v) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 8) fail("메뉴는 8개까지 정할 수 있어요.");
  const list = v.map((o) => ({
    name: text(o?.name, 1, 30, "메뉴 이름"),
    price: integer(o?.price, 0, 1000000),
  }));
  if (list.length === 1) fail("메뉴가 하나면 받을 것과 가격만 적어 주세요.");
  if (new Set(list.map((o) => o.name)).size !== list.length) fail("메뉴 이름이 겹쳐요.");
  return list;
}
export function menuItems(v) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 8 || v.some((n) => !Number.isInteger(n) || n < 0 || n > 5))
    fail("메뉴별 수량을 다시 골라 주세요.");
  return v;
}
export function tbdSchedule(now = Date.now()) {
  const day = new Date(now + 60 * 86400000).toISOString().slice(0, 10);
  return {
    startsAt: `${day}T19:00:00+09:00`,
    endsAt: `${day}T20:00:00+09:00`,
    rideTimes: ["20:00"],
    deadline: `${new Date(now + 59 * 86400000).toISOString().slice(0, 10)}T19:00:00+09:00`,
  };
}
export function persona(v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail("이번 이름과 캐릭터를 확인해 주세요.");
  return {
    name: text(v.name, 1, 12, "이번 이름"),
    avatar: one(v.avatar, ["grape", "apricot", "sage"], "캐릭터 색"),
    accessory: one(v.accessory || "wave", ["wave", "meal", "book", "walk"], "소품"),
    nameMode: one(v.nameMode || "nickname", ["nickname", "name"], "이름 표시 방식"),
    mood: one(v.mood || "", moods, "오늘의 기분"),
  };
}
export function plan(v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail("귀가 조건을 확인해 주세요.");
  const mode = one(v.mode, ["self", "driver", "passenger"], "돌아가는 방법");
  if (mode === "self") return { mode, area: "", time: "", gender: "", sameGender: false, seats: 0 };
  const sameGender = boolean(v.sameGender);
  const gender = one(v.gender || "", ["", "여성", "남성"], "성별");
  if (sameGender && !gender) fail("동성 조건에는 성별 선택이 필요해요.");
  const time =
    typeof v.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)
      ? v.time
      : fail("출발 시간을 확인해 주세요.");
  return {
    mode,
    area: one(v.area, areas, "돌아갈 동네"),
    time,
    gender,
    sameGender,
    seats: mode === "driver" ? integer(v.seats, 1, 3) : 0,
  };
}
function publicPlace(v) {
  if (v == null) return null;
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    typeof v.lat !== "number" ||
    !Number.isFinite(v.lat) ||
    Math.abs(v.lat) > 90 ||
    typeof v.lng !== "number" ||
    !Number.isFinite(v.lng) ||
    Math.abs(v.lng) > 180
  )
    fail("지도에서 장소를 다시 골라 주세요.");
  return {
    id: text(v.id, 1, 80, "장소 ID"),
    name: text(v.name, 1, 160, "장소 이름"),
    address: text(v.address || "", 0, 240, "장소 주소"),
    lat: v.lat,
    lng: v.lng,
  };
}
function event(v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail("모임 정보를 확인해 주세요.");
  const start = text(v.startsAt, 20, 35, "시작 시간"),
    end = text(v.endsAt, 20, 35, "종료 시간");
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/;
  if (
    !pattern.test(start) ||
    !pattern.test(end) ||
    !Number.isFinite(Date.parse(start)) ||
    !Number.isFinite(Date.parse(end))
  )
    fail("모임 날짜와 시간을 확인해 주세요.");
  if (
    !Array.isArray(v.rideTimes) ||
    !v.rideTimes.length ||
    v.rideTimes.length > 4 ||
    v.rideTimes.some((t) => typeof t !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
  )
    fail("귀가 시간을 1~4개 골라 주세요.");
  return {
    title: text(v.title, 2, 80, "모임 이름"),
    description: text(v.description || "", 0, 1000, "모임 소개"),
    activity: one(v.activity, activities, "활동"),
    startsAt: start,
    endsAt: end,
    meetingPoint: text(v.meetingPoint, 2, 160, "만날 장소"),
    meetingLocation: publicPlace(v.meetingLocation),
    capacity: integer(v.capacity, 2, 30),
    cost: text(v.cost, 1, 120, "비용 안내"),
    rideTimes: [...new Set(v.rideTimes)].sort(),
  };
}
export const publicReadOperations = new Set([
  "bootstrap",
  "board.feed",
  "board.thread",
  "plan.get",
  "question.list",
]);
// Anyone with the link can leave feedback; the database caps anonymous sends.
export const publicWriteOperations = new Set(["feedback.send"]);
export const readOperations = new Set([
  ...publicReadOperations,
  "snapshot",
  "admin.queue",
  "greeting.read",
  "block.list",
  "admin.reports",
  "admin.stats",
  "admin.members",
  "admin.recent",
  "admin.trends",
  "admin.feedback",
  "notify.list",
]);
function safeUrl(v, required = false) {
  const value = text(v || "", required ? 1 : 0, 1000, "공식 링크");
  if (!value) return "";
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password) throw Error();
    return u.href;
  } catch {
    fail("https로 시작하는 공식 링크를 입력해 주세요.");
  }
}
// 밸런스 게임: 2–4 short, different choices; it may point at an open meeting to join after voting.
function poll(v) {
  if (!v || typeof v !== "object" || !Array.isArray(v.options))
    fail("투표 선택지를 확인해 주세요.");
  const options = v.options.map((o) => text(o, 1, 20, "투표 선택지"));
  if (options.length < 2 || options.length > 4) fail("투표 선택지는 2~4개로 적어 주세요.");
  if (new Set(options).size !== options.length) fail("투표 선택지가 겹쳐요.");
  return { options, ...(v.gatheringId ? { gatheringId: uuid(v.gatheringId) } : {}) };
}
function postFields(v) {
  const category = one(v.category, ["story", "wish", "policy"], "글 종류");
  let policy = null;
  if (category === "policy") {
    const p = v.policy || {};
    const deadline = text(p.deadline || "", 0, 10, "정책 신청 마감");
    if (
      deadline &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
        !Number.isFinite(Date.parse(deadline)) ||
        new Date(deadline).toISOString().slice(0, 10) !== deadline)
    )
      fail("정책 마감일을 확인해 주세요.");
    policy = {
      ...(p.cover == null
        ? {}
        : { cover: one(p.cover, ["youth-center", "jobs", "rent"], "정책 사진") }),
      eligibility: text(p.eligibility, 1, 300, "신청 대상"),
      sourceUrl: safeUrl(p.sourceUrl, true),
      applyUrl: safeUrl(p.applyUrl),
      deadline,
      contact: text(p.contact || "", 0, 160, "문의처"),
    };
  }
  return {
    category,
    title: text(v.title || "", category === "policy" ? 2 : 0, 100, "제목"),
    body: text(v.body, 1, 2000, "글 내용"),
    policy,
  };
}
function coordinationTime(value) {
  const v = text(value, 20, 35, "후보 시간");
  if (
    !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/.test(v) ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v.slice(0, 10)).toISOString().slice(0, 10) !== v.slice(0, 10)
  )
    fail("후보 날짜와 시간대를 확인해 주세요.");
  return new Date(v).toISOString();
}
export function validateOperation(op, v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail("요청 형식을 확인해 주세요.");
  if (op === "bootstrap" || op === "admin.queue") return {};
  if (op === "admin.members") {
    const query = typeof v.query === "string" ? v.query.trim().slice(0, 12) : "";
    return { query };
  }
  if (op === "admin.recent" || op === "admin.feedback") return {};
  if (op === "feedback.send")
    return {
      kind: one(v.kind, ["idea", "problem", "good"], "의견 종류"),
      body: text(v.body, 1, 1000, "의견"),
      contact: text(v.contact || "", 0, 100, "연락처"),
      page: text(String(v.page || "").slice(0, 60), 0, 60, "화면"),
    };
  if (op === "admin.trends")
    return { days: Number(one(String(v.days ?? 30), ["7", "30", "90"], "기간")) };
  if (op === "admin.role") return { userId: uuid(v.userId), admin: boolean(v.admin) };
  if (op === "admin.post.pin") return { postId: uuid(v.postId), pinned: boolean(v.pinned) };
  if (op === "profile.name") {
    const name = text(v.name, 1, 12, "이름");
    if (/^포동이(?:\s|[·.:]|$)/.test(name)) fail("포동이와 구분할 수 있는 이름을 써 주세요.");
    return { name };
  }
  if (op === "profile.look") {
    const l = v.look;
    if (!l || typeof l !== "object" || Array.isArray(l)) fail("포동이 꾸미기를 다시 골라 주세요.");
    return {
      avatar: one(v.avatar, ["grape", "apricot", "sage"], "포동이 색"),
      accessory: one(v.accessory || "wave", ["wave", "meal", "book", "walk"], "손 소품"),
      look: Object.fromEntries(
        Object.entries(lookChoices).map(([part, ids]) => [
          part,
          one(l[part] ?? "", ids, "꾸미기 항목"),
        ]),
      ),
    };
  }
  if (op === "greeting.propose") {
    const clientId = uuid(v.clientId);
    const plan = validateOperation("plan.start", { ...v.plan, postId: clientId });
    const post = validateOperation("board.create", {
      clientId,
      category: "story",
      title: plan.title,
      body: v.body,
      persona: v.persona,
    });
    return { post, plan };
  }
  if (op === "order.draft") {
    if (!Array.isArray(v.turns) || v.turns.length < 1 || v.turns.length > 12)
      fail("대화는 1~12개 메시지로 정리해 주세요.");
    return {
      kind: one(v.kind, ["split", "visit"], "주문 종류"),
      turns: v.turns.map((turn) => ({
        role: one(turn?.role, ["user", "assistant"], "대화 역할"),
        content: text(turn?.content, 1, 400, "메시지"),
      })),
    };
  }
  if (op === "greeting.draft") {
    if (!Array.isArray(v.turns) || v.turns.length < 1 || v.turns.length > 8)
      fail("대화는 1~8개 메시지로 정리해 주세요.");
    return {
      turns: v.turns.map((turn) => ({
        role: one(turn?.role, ["user", "assistant"], "대화 역할"),
        content: text(turn?.content, 1, 400, "메시지"),
      })),
    };
  }
  if (op === "greeting.attend") return { postId: uuid(v.postId), persona: persona(v.persona) };
  if (op === "greeting.read" || op === "greeting.enter")
    return { postId: uuid(v.postId), before: v.before ? uuid(v.before) : null };
  if (op === "greeting.send" || op === "greeting.ask") {
    const data = {
      postId: uuid(v.postId),
      clientId: uuid(v.clientId),
      body: text(v.body, 1, 400, "메시지"),
    };
    const name = text(v.name, 1, 12, "별명");
    if (/^포동이(?:\s|[·.:]|$)/.test(name)) fail("포동이와 구분할 수 있는 별명을 써 주세요.");
    return { ...data, name };
  }
  if (op === "plan.get" || op === "plan.recommend" || op === "plan.cancel")
    return { postId: uuid(v.postId) };
  if (op === "plan.start" || op === "plan.vote") {
    if (!Array.isArray(v.slots) || v.slots.length > 5)
      fail("가능한 시간을 5개 안에서 골라 주세요.");
    const slots = [...new Set(v.slots.map(coordinationTime))].sort();
    if (slots.length && v.consent !== true) fail("가능한 시간의 조율 이용에 동의해 주세요.");
    if (op === "plan.vote") return { postId: uuid(v.postId), slots };
    if (slots.length < 2) fail("후보 시간을 2개 이상 골라 주세요.");
    const minimum = integer(v.minimum, 2, 30);
    return {
      postId: uuid(v.postId),
      slots,
      title: text(v.title, 2, 80, "모임 이름"),
      activity: one(v.activity, activities, "활동"),
      minimum,
      capacity: integer(v.capacity, minimum, 30),
      duration: one(v.duration, [60, 90, 120], "소요 시간"),
    };
  }
  if (op === "plan.extend") {
    const startsAt = coordinationTime(v.startsAt);
    if (v.consent !== true) fail("제안자의 참석 가능한 시간인지 확인해 주세요.");
    return { postId: uuid(v.postId), startsAt };
  }
  if (op === "plan.confirm") {
    const startsAt = coordinationTime(v.startsAt);
    return {
      postId: uuid(v.postId),
      revision: integer(v.revision, 1, 2147483647),
      startsAt,
      meetingPoint: text(v.meetingPoint, 2, 160, "만날 장소"),
      meetingLocation: publicPlace(v.meetingLocation),
      cost: text(v.cost, 1, 120, "비용 안내"),
      placeChecked: boolean(v.placeChecked),
      costChecked: boolean(v.costChecked),
      persona: persona(v.persona),
    };
  }
  if (op === "board.feed")
    return {
      category: one(v.category || "all", ["all", "story", "wish", "policy"], "글 종류"),
      query: text(v.query || "", 0, 80, "검색어"),
      cursor: v.cursor ? uuid(v.cursor) : null,
    };
  if (op === "board.thread")
    return { postId: uuid(v.postId), cursor: v.cursor ? uuid(v.cursor) : null };
  if (op === "board.create")
    return {
      ...postFields(v),
      persona: persona(v.persona),
      clientId: uuid(v.clientId),
      ...(v.imageId ? { imageId: uuid(v.imageId) } : {}),
      ...(v.recapOf ? { recapOf: uuid(v.recapOf) } : {}),
      ...(v.poll ? { poll: poll(v.poll) } : {}),
      ...(v.official === true ? { official: true } : {}),
    };
  if (op === "image.upload") {
    const data =
      typeof v.data === "string" && v.data.length <= 960000 && /^[A-Za-z0-9+/]+={0,2}$/.test(v.data)
        ? v.data
        : fail("사진을 다시 골라 주세요.");
    return {
      mime: one(v.mime, ["image/jpeg", "image/webp", "image/png"], "사진 형식"),
      data,
      width: integer(v.width, 1, 4000),
      height: integer(v.height, 1, 4000),
    };
  }
  if (op === "board.update") return { ...postFields(v), postId: uuid(v.postId) };
  if (op === "board.delete") return { postId: uuid(v.postId) };
  if (op === "board.like") return { postId: uuid(v.postId), liked: boolean(v.liked) };
  if (op === "board.vote") return { postId: uuid(v.postId), choice: integer(v.choice, 0, 3) };
  if (op === "board.comment.create")
    return {
      postId: uuid(v.postId),
      body: text(v.body, 1, 500, "답글"),
      persona: persona(v.persona),
      clientId: uuid(v.clientId),
    };
  if (op === "board.comment.update")
    return {
      postId: uuid(v.postId),
      commentId: uuid(v.commentId),
      body: text(v.body, 1, 500, "답글"),
    };
  if (op === "board.comment.delete")
    return { postId: uuid(v.postId), commentId: uuid(v.commentId) };

  if (op === "interest.set")
    return {
      activity: one(v.activity, activities, "관심 활동"),
      interested: boolean(v.interested),
    };
  if (op === "drop.clear") return {};
  if (op === "drop.set") {
    if (v.consent !== true) fail("내릴 곳을 운전자에게 지도 핀으로 보여주는 데 동의해 주세요.");
    const p = publicPlace(v.place);
    if (!p) fail("내릴 곳을 지도에서 골라 주세요.");
    if (p.lat < 33 || p.lat > 39 || p.lng < 124 || p.lng > 132)
      fail("국내 위치만 저장할 수 있어요.");
    return {
      kind: one(v.kind, ["public", "home"], "내릴 곳 종류"),
      place: { name: p.name, address: p.address, lat: p.lat, lng: p.lng },
      consent: true,
    };
  }
  if (op === "verification.request") return { workplace: text(v.workplace, 2, 80, "근무처") };
  if (op === "verification.review")
    return {
      userId: uuid(v.userId),
      decision: one(v.decision, ["verified", "rejected"], "검토 결과"),
      note: text(v.note, 2, 300, "확인 방법과 메모"),
    };
  if (op === "order.create") {
    const o = v.order || {};
    const tbd = o.scheduleTbd === true;
    const e = event(tbd ? { ...v.event, ...tbdSchedule() } : v.event);
    const minimum = integer(o.minimum, 2, 29),
      maximum = integer(o.maximum, minimum, 29);
    const deadline = tbd ? tbdSchedule().deadline : text(o.deadline, 20, 35, "모집 마감");
    if (!Number.isFinite(Date.parse(deadline)) || Date.parse(deadline) >= Date.parse(e.startsAt))
      fail("마감은 이용 시작 전으로 정해 주세요.");
    return {
      clientId: uuid(v.clientId),
      event: { ...e, capacity: 30 },
      persona: persona(v.persona),
      plan: plan(v.plan),
      order: {
        kind: one(o.kind, ["split", "visit"], "주문 종류"),
        item: text(o.item, 2, 160, "받을 것"),
        unit: text(o.unit, 1, 12, "수량 단위"),
        unitPrice: integer(o.unitPrice, 0, 1000000),
        minimum,
        maximum,
        deadline,
        supplier: text(o.supplier, 2, 80, "제공자"),
        scheduleTbd: tbd,
        options: menuOptions(o.options),
      },
    };
  }
  if (op === "event.create")
    return {
      clientId: uuid(v.clientId),
      event: event(v.event),
      persona: persona(v.persona),
      plan: plan(v.plan),
    };
  if (op === "notify.list" || op === "notify.read") return {};
  if (op === "push.subscribe") {
    const endpoint = text(v.endpoint, 20, 600, "알림 주소");
    if (!/^https:\/\//.test(endpoint)) fail("알림 주소를 확인해 주세요.");
    return {
      endpoint,
      p256dh: text(v.p256dh, 20, 200, "알림 키"),
      auth: text(v.auth, 8, 100, "알림 키"),
    };
  }
  if (op === "push.unsubscribe") return { endpoint: text(v.endpoint, 20, 600, "알림 주소") };
  if (op === "report.create")
    return {
      kind: one(v.kind, ["member", "message", "question", "post", "meeting"], "신고 대상"),
      targetId: uuid(v.targetId),
      reason: one(v.reason, ["spam", "abuse", "unsafe", "noshow", "other"], "신고 이유"),
      detail: text(v.detail || "", 0, 300, "자세한 내용"),
    };
  if (op === "block.add") return { participationId: uuid(v.participationId) };
  if (op === "block.remove") return { userId: uuid(v.userId) };
  if (op === "block.list" || op === "admin.reports" || op === "admin.stats") return {};
  if (op === "admin.report.resolve")
    return { reportId: uuid(v.reportId), note: text(v.note || "", 0, 300, "처리 메모") };
  if (op === "question.answer")
    return { questionId: uuid(v.questionId), body: text(v.body, 1, 300, "답변") };
  if (op === "question.delete") return { questionId: uuid(v.questionId) };
  if (op === "program.go")
    return {
      programId: uuid(v.programId),
      persona: persona(v.persona),
      note: text(v.note || "", 0, 60, "같이 가요 한마디"),
    };
  if (op === "program.leave") return { programId: uuid(v.programId) };
  const base = { gatheringId: uuid(v.gatheringId) };
  if (op === "question.list") return base;
  if (op === "question.ask")
    return { ...base, body: text(v.body, 2, 200, "질문"), name: text(v.name || "", 0, 20, "별명") };
  if (op === "order.reserve") {
    const quantity = integer(v.quantity, 1, 5),
      items = menuItems(v.items);
    if (items.length && items.reduce((a, b) => a + b, 0) !== quantity)
      fail("메뉴별 수량을 다시 골라 주세요.");
    return {
      ...base,
      quantity,
      items,
      note: text(v.note || "", 0, 60, "내 옵션"),
      persona: persona(v.persona),
      plan: plan(v.plan),
    };
  }
  if (op === "order.withdraw") return base;
  if (op === "order.confirm") return { ...base, supplierAgreed: boolean(v.supplierAgreed) };
  if (op === "order.schedule") {
    const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+09:00$/;
    const startsAt = text(v.startsAt, 25, 25, "받는 시간"),
      endsAt = text(v.endsAt, 25, 25, "끝나는 시간");
    if (
      !pattern.test(startsAt) ||
      !pattern.test(endsAt) ||
      !(Date.parse(endsAt) > Date.parse(startsAt)) ||
      Date.parse(endsAt) - Date.parse(startsAt) > 12 * 3600000 ||
      Date.parse(startsAt) < Date.now() + 3600000
    )
      fail("받는 날짜와 시간을 다시 확인해 주세요.");
    return { ...base, startsAt, endsAt };
  }
  if (op === "reflection.set")
    return {
      ...base,
      feeling: v.feeling === null ? null : one(v.feeling, ["happy", "sad"], "그날의 느낌"),
    };
  if (["snapshot", "event.cancel", "event.leave", "chat.read"].includes(op)) return base;
  if (op === "event.join") return { ...base, persona: persona(v.persona), plan: plan(v.plan) };
  if (op === "persona.update") {
    const card = v.card || {};
    if (
      card.interests !== undefined &&
      (!Array.isArray(card.interests) ||
        card.interests.length > 8 ||
        card.interests.some(
          (x) => !["밥 한 끼", "보드게임", "산책", "커피", "책", "음악"].includes(x),
        ))
    )
      fail("관심사를 다시 골라 주세요.");
    return {
      ...base,
      persona: persona(v.persona),
      card: {
        intro: text(card.intro || "", 0, 160, "한마디"),
        interests: card.interests || [],
        visible: card.visible === true,
      },
    };
  }
  if (op === "plan.update") return { ...base, plan: plan(v.plan) };
  if (op === "message.send")
    return { ...base, body: text(v.body, 1, 500, "메시지"), clientId: uuid(v.clientId) };
  if (op === "message.delete") return { ...base, messageId: uuid(v.messageId) };
  if (op === "proposal.create") return { ...base, peerId: uuid(v.peerId) };
  if (op === "ride.depart" || op === "ride.arrive")
    return { ...base, proposalId: uuid(v.proposalId) };
  if (op === "proposal.respond")
    return {
      ...base,
      proposalId: uuid(v.proposalId),
      decision: one(v.decision, ["accept", "decline", "cancel"], "응답"),
    };
  fail("지원하지 않는 요청이에요.");
}
