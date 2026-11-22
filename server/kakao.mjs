import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
const ttl = 60 * 60 * 24 * 7;
export function seal(value, secret) {
  const body = Buffer.from(JSON.stringify(value)).toString("base64url");
  return body + "." + createHmac("sha256", secret).update(body).digest("base64url");
}
export function unseal(token, secret) {
  try {
    const [body, sig, ...rest] = token.split(".");
    if (rest.length || !body || !sig) return null;
    const expected = createHmac("sha256", secret).update(body).digest();
    const actual = Buffer.from(sig, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const value = JSON.parse(Buffer.from(body, "base64url"));
    return value.exp > Date.now() ? value : null;
  } catch {
    return null;
  }
}
export function createHandler(env = process.env, fetcher = fetch) {
  return async function handle(req, res) {
    const path = new URL(req.url, "http://local").pathname;
    const origin = env.APP_ORIGIN || "http://127.0.0.1:5174";
    const secure = origin.startsWith("https:") ? "; Secure" : "";
    const secret = env.SESSION_SECRET || "";
    const ready = !!(
      env.KAKAO_REST_API_KEY &&
      env.KAKAO_CLIENT_SECRET &&
      secret.length >= 32 &&
      env.APP_ORIGIN
    );
    const cookies = Object.fromEntries(
      (req.headers.cookie || "").split(";").map((s) => {
        const i = s.indexOf("=");
        return [s.slice(0, i).trim(), s.slice(i + 1)];
      }),
    );
    const cookie = (name, value, age) =>
      `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secure}`;
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Vercel-CDN-Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const json = (status, value) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(value));
    };
    const redirect = (url) => {
      res.statusCode = 302;
      res.setHeader("Location", url);
      res.end();
    };
    if (path === "/api/logout") {
      if (req.method !== "POST") return json(405, { error: "method" });
      if (req.headers.origin !== origin) return json(403, { error: "origin" });
      res.setHeader("Set-Cookie", cookie("eoulleong_session", "", 0));
      return json(200, { ok: true });
    }
    if (req.method !== "GET") return json(405, { error: "method" });
    if (path === "/api/kakao-config")
      return json(200, {
        loginEnabled: ready,
        mapsKey: env.KAKAO_JAVASCRIPT_KEY || "",
        pushKey: env.VAPID_PUBLIC_KEY || "",
      });
    if (path === "/api/session") {
      const user = secret ? unseal(cookies.eoulleong_session || "", secret) : null;
      return json(200, { user: user ? { id: user.id } : null });
    }
    if (path === "/api/kakao-login") {
      if (!ready) return json(503, { error: "카카오 앱 연결을 준비하고 있어요." });
      const state = randomBytes(32).toString("base64url");
      res.setHeader(
        "Set-Cookie",
        cookie("eoulleong_oauth", seal({ state, exp: Date.now() + 600000 }, secret), 600),
      );
      const params = new URLSearchParams({
        client_id: env.KAKAO_REST_API_KEY,
        redirect_uri: origin + "/api/kakao-callback",
        response_type: "code",
        state,
      });
      return redirect("https://kauth.kakao.com/oauth/authorize?" + params);
    }
    if (path === "/api/kakao-callback") {
      const params = new URL(req.url, origin).searchParams;
      const pending = secret ? unseal(cookies.eoulleong_oauth || "", secret) : null;
      res.setHeader("Set-Cookie", cookie("eoulleong_oauth", "", 0));
      if (
        !ready ||
        !pending ||
        params.get("state") !== pending.state ||
        !params.get("code") ||
        params.has("error")
      )
        return redirect(origin + "/?auth=failed#profile");
      try {
        const response = await fetcher("https://kauth.kakao.com/oauth/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            client_id: env.KAKAO_REST_API_KEY,
            client_secret: env.KAKAO_CLIENT_SECRET,
            redirect_uri: origin + "/api/kakao-callback",
            code: params.get("code"),
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw Error("token");
        const token = await response.json();
        if (!token.access_token) throw Error("token");
        const account = await fetcher("https://kapi.kakao.com/v2/user/me", {
          headers: { Authorization: "Bearer " + token.access_token },
          signal: AbortSignal.timeout(10000),
        });
        if (!account.ok) throw Error("user");
        const user = await account.json();
        if (!Number.isSafeInteger(user.id) || user.id <= 0) throw Error("id");
        res.setHeader("Set-Cookie", [
          cookie("eoulleong_oauth", "", 0),
          cookie(
            "eoulleong_session",
            seal(
              { id: String(user.id), gender: kakaoGender(user), exp: Date.now() + ttl * 1000 },
              secret,
            ),
            ttl,
          ),
        ]);
        return redirect(origin + "/?auth=success#profile");
      } catch {
        return redirect(origin + "/?auth=failed#profile");
      }
    }
    return json(404, { error: "not_found" });
  };
}
export default createHandler();

// Gender is an optional Kakao consent item; only an agreed value is kept, and only for same-gender rides.
export function kakaoGender(user) {
  const a = user?.kakao_account;
  if (!a || a.gender_needs_agreement === true) return "";
  return a.gender === "female" ? "여성" : a.gender === "male" ? "남성" : "";
}
