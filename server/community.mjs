import { draftWithPodongi, answerAsPodongi, draftOrderWithPodongi } from "./podongi-ai.mjs";
import { coordinate } from "./coordination-ai.mjs";
import { unseal } from "./kakao.mjs";
import { deliverPending } from "./push.mjs";
import {
  readOperations,
  publicReadOperations,
  publicWriteOperations,
  validateOperation,
  InputError,
} from "./community-validation.mjs";
import { dispatchDatabase } from "./community-db.mjs";
function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}
// Photos (image.upload) may be up to ~1MB; every other request stays under 12KB (checked after parsing).
const MAX_BODY = 1000000,
  MAX_TEXT_BODY = 12000;
async function body(req) {
  if (req.body && typeof req.body === "object") {
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY)
      throw new InputError("입력 내용이 너무 길어요.");
    return req.body;
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body) > MAX_BODY) throw new InputError("입력 내용이 너무 길어요.");
    try {
      return JSON.parse(req.body);
    } catch {
      throw new InputError("요청 형식을 확인해 주세요.");
    }
  }
  let raw = "";
  for await (const piece of req) {
    raw += piece;
    if (Buffer.byteLength(raw) > MAX_BODY) throw new InputError("입력 내용이 너무 길어요.");
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw new InputError("요청 형식을 확인해 주세요.");
  }
}
export function createCommunityHandler(env = process.env, dispatch = dispatchDatabase) {
  return async function handle(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Vercel-CDN-Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!["GET", "POST"].includes(req.method)) {
      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { error: "지원하지 않는 요청 방식이에요." });
    }
    if (!env.DATABASE_URL || env.COMMUNITY_ENABLED !== "true")
      return send(res, 503, { error: "서버 연결을 준비하고 있어요. 잠시 후 다시 시도해 주세요." });
    const origin = env.APP_ORIGIN || "";
    if (req.method === "POST" && req.headers.origin !== origin)
      return send(res, 403, { error: "접근한 사이트를 다시 확인해 주세요." });
    try {
      const request =
        req.method === "POST"
          ? await body(req)
          : Object.fromEntries(new URL(req.url, "http://local").searchParams);
      if (
        req.method === "POST" &&
        request?.op !== "image.upload" &&
        Buffer.byteLength(JSON.stringify(request)) > MAX_TEXT_BODY
      )
        throw new InputError("입력 내용이 너무 길어요.");
      const op = request.op;
      if (
        typeof op !== "string" ||
        (req.method === "GET" && !readOperations.has(op)) ||
        (req.method === "POST" && readOperations.has(op))
      )
        return send(res, 405, { error: "요청 방식을 확인해 주세요." });
      const cookies = Object.fromEntries(
        (req.headers.cookie || "").split(";").map((s) => {
          const i = s.indexOf("=");
          return [s.slice(0, i).trim(), s.slice(i + 1)];
        }),
      );
      const session = env.SESSION_SECRET
        ? unseal(cookies.eoulleong_session || "", env.SESSION_SECRET)
        : null;
      // A gender agreed at Kakao login fills same-gender ride conditions, so riders are not asked again.
      const sessionGender = ["여성", "남성"].includes(session?.gender) ? session.gender : "";
      const raw = req.method === "POST" ? request.data : request;
      if (sessionGender && raw?.plan && typeof raw.plan === "object" && !Array.isArray(raw.plan))
        raw.plan = { ...raw.plan, gender: sessionGender };
      const data = validateOperation(op, raw);
      const loopback =
        URL.canParse(origin) && ["localhost", "127.0.0.1"].includes(new URL(origin).hostname);
      const test = loopback && env.COMMUNITY_TEST_MODE === "true";
      const subject =
        typeof session?.id === "string" &&
        (/^\d{1,24}$/.test(session.id) || (test && /^qa:[a-zA-Z0-9:-]{1,100}$/.test(session.id)))
          ? session.id
          : null;
      if (!publicReadOperations.has(op) && !publicWriteOperations.has(op) && !subject)
        return send(res, 401, { error: "카카오 로그인 후 이용해 주세요." });
      const isAdmin =
        !!subject &&
        (env.ADMIN_KAKAO_IDS || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .includes(subject);
      let result;
      if (op === "plan.recommend") {
        const snapshot = await dispatch(env, subject, isAdmin, test, "plan.prepare", data);
        const recommendation = await coordinate(snapshot.plan, env);
        result = await dispatch(env, subject, isAdmin, test, "plan.save", {
          postId: data.postId,
          revision: snapshot.plan.revision,
          recommendation,
        });
      } else if (op === "greeting.draft") {
        await dispatch(env, subject, isAdmin, test, op, {});
        result = await draftWithPodongi(env, data.turns);
      } else if (op === "order.draft") {
        // Same login check and hourly limit as the meeting-proposal chat.
        await dispatch(env, subject, isAdmin, test, "greeting.draft", {});
        result = await draftOrderWithPodongi(
          env,
          data.kind,
          data.turns,
          new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short" }).format(
            new Date(),
          ) +
            " " +
            new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", weekday: "long" }).format(
              new Date(),
            ),
        );
      } else if (op === "greeting.ask") {
        const { postId, clientId } = data;
        const ticket = await dispatch(env, subject, isAdmin, test, "greeting.prepare", data);
        result = ticket.run
          ? await dispatch(env, subject, isAdmin, test, "greeting.finish", {
              postId,
              clientId,
              body: await answerAsPodongi(env, ticket.activity, data.body),
            })
          : { ok: !ticket.pending };
      } else result = await dispatch(env, subject, isAdmin, test, op, data);
      // Writes may have created notifications for other people: push them now (never blocks or fails the request).
      if (req.method === "POST" && !test && env.VAPID_PRIVATE_KEY)
        await Promise.race([
          deliverPending(env).catch(() => 0),
          new Promise((r) => setTimeout(r, 2500)),
        ]);
      if (op === "bootstrap" && result?.me)
        result = { ...result, me: { ...result.me, gender: sessionGender } };
      return send(res, 200, { data: result });
    } catch (error) {
      if (error instanceof InputError) return send(res, 400, { error: error.message });
      if (error?.code === "P0001") {
        let message = String(error.message).slice(0, 350),
          status = 409;
        for (const [prefix, code] of [
          ["AUTH:", 401],
          ["FORBIDDEN:", 403],
          ["RATE:", 429],
        ])
          if (message.startsWith(prefix)) {
            status = code;
            message = message.slice(prefix.length);
          }
        return send(res, status, { error: message });
      }
      if (error?.code === "23505")
        return send(res, 409, {
          error: "이미 처리됐거나 다른 귀가 연결이 먼저 확정됐어요. 새로 확인해 주세요.",
        });
      if (["23514", "23502", "22P02", "22007", "22008"].includes(error?.code))
        return send(res, 400, { error: "입력한 날짜·이름·귀가 조건을 다시 확인해 주세요." });
      // Never return SQL statements, connection details, cookies, or personal data.
      console.error("Community request failed", { code: error?.code || "database_unavailable" });
      return send(res, 503, {
        error: "서버에 연결하지 못했어요. 입력한 내용은 유지됩니다. 잠시 후 다시 시도해 주세요.",
      });
    }
  };
}
export default createCommunityHandler();
