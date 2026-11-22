import test from "node:test";
import assert from "node:assert/strict";
import { createHandler, seal, unseal } from "../server/kakao.mjs";
const env = {
  APP_ORIGIN: "https://eoulleong.vercel.app",
  KAKAO_REST_API_KEY: "test-rest",
  KAKAO_CLIENT_SECRET: "test-client-secret",
  SESSION_SECRET: "a".repeat(64),
};
async function call(path, options = {}, settings = env, fetcher) {
  const headers = {};
  let body = "";
  const res = {
    setHeader: (k, v) => (headers[k.toLowerCase()] = v),
    end: (v) => (body = v || ""),
    statusCode: 200,
  };
  await createHandler(settings, fetcher)(
    { url: path, method: "GET", headers: {}, ...options },
    res,
  );
  return { status: res.statusCode, headers, body };
}
test("signed sessions reject tampering and expiry", () => {
  const value = seal({ id: "12", exp: Date.now() + 10000 }, env.SESSION_SECRET);
  assert.equal(unseal(value, env.SESSION_SECRET).id, "12");
  assert.equal(unseal(value + "x", env.SESSION_SECRET), null);
  assert.equal(unseal(seal({ exp: 0 }, env.SESSION_SECRET), env.SESSION_SECRET), null);
});
test("missing app credentials cannot enable login and expose no secrets", async () => {
  const config = await call("/api/kakao-config", {}, {});
  assert.deepEqual(JSON.parse(config.body), { loginEnabled: false, mapsKey: "", pushKey: "" });
  assert.equal((await call("/api/kakao-login", {}, {})).status, 503);
  assert.equal(config.headers["cache-control"], "private, no-store");
});
test("login redirects only to Kakao with fixed callback and state", async () => {
  const r = await call("/api/kakao-login");
  const url = new URL(r.headers.location);
  assert.equal(url.origin, "https://kauth.kakao.com");
  assert.equal(url.searchParams.get("redirect_uri"), env.APP_ORIGIN + "/api/kakao-callback");
  assert.ok(url.searchParams.get("state"));
  assert.match(r.headers["set-cookie"], /HttpOnly; SameSite=Lax/);
  assert.match(r.headers["set-cookie"], /Secure/);
});
test("callback rejects state mismatch without exchanging credentials", async () => {
  let requests = 0;
  const r = await call("/api/kakao-callback?code=fake&state=bad", {}, env, () => {
    requests++;
  });
  assert.equal(requests, 0);
  assert.match(r.headers.location, /auth=failed/);
});
test("successful callback creates private identity session without storing Kakao tokens", async () => {
  const login = await call("/api/kakao-login");
  const url = new URL(login.headers.location);
  const cookie = login.headers["set-cookie"].split(";")[0];
  let requests = 0;
  const r = await call(
    "/api/kakao-callback?code=good&state=" + url.searchParams.get("state"),
    { headers: { cookie } },
    env,
    async () => ({
      ok: true,
      json: async () => (++requests === 1 ? { access_token: "NEVER_STORE_TOKEN" } : { id: 123 }),
    }),
  );
  assert.equal(requests, 2);
  assert.match(r.headers.location, /auth=success/);
  const session = r.headers["set-cookie"][1].split(";")[0];
  assert.ok(!JSON.stringify(r).includes("NEVER_STORE_TOKEN"));
  const result = await call("/api/session", { headers: { cookie: session } });
  assert.deepEqual(JSON.parse(result.body), { user: { id: "123" } });
});
test("logout requires POST and same origin", async () => {
  assert.equal((await call("/api/logout")).status, 405);
  assert.equal(
    (await call("/api/logout", { method: "POST", headers: { origin: "https://other.test" } }))
      .status,
    403,
  );
  assert.equal(
    (await call("/api/logout", { method: "POST", headers: { origin: env.APP_ORIGIN } })).status,
    200,
  );
});
test("map config exposes only the public JavaScript key, never server credentials", async () => {
  const r = await call("/api/kakao-config", {}, { ...env, KAKAO_JAVASCRIPT_KEY: "public-map-key" });
  assert.deepEqual(JSON.parse(r.body), {
    loginEnabled: true,
    mapsKey: "public-map-key",
    pushKey: "",
  });
  for (const secret of [env.KAKAO_REST_API_KEY, env.KAKAO_CLIENT_SECRET, env.SESSION_SECRET])
    assert.equal(r.body.includes(secret), false);
});

test("kakao gender is kept only when the user agreed to share it", async () => {
  const { kakaoGender } = await import("../server/kakao.mjs");
  assert.equal(
    kakaoGender({ kakao_account: { gender: "female", gender_needs_agreement: false } }),
    "여성",
  );
  assert.equal(kakaoGender({ kakao_account: { gender: "male" } }), "남성");
  assert.equal(
    kakaoGender({ kakao_account: { gender: "female", gender_needs_agreement: true } }),
    "",
  );
  assert.equal(kakaoGender({ kakao_account: {} }), "");
  assert.equal(kakaoGender({}), "");
});
