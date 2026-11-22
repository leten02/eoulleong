import assert from "node:assert/strict";
import { test } from "node:test";
import { rideRoute, thinPath, createRouteHandler } from "../server/ride-route.mjs";
import { seal } from "../server/kakao.mjs";

const from = { lat: 36.3026, lng: 127.5705 };
test("Kakao directions become a lat/lng path with distance and time", async () => {
  let called;
  const result = await rideRoute(
    { KAKAO_REST_API_KEY: "k" },
    from,
    "대전 동구",
    async (url, init) => {
      called = { url, init };
      return {
        ok: true,
        json: async () => ({
          routes: [
            {
              result_code: 0,
              summary: { distance: 18000, duration: 1500 },
              sections: [
                {
                  roads: [
                    { vertexes: [127.57, 36.3, 127.5, 36.31] },
                    { vertexes: [127.46, 36.31] },
                  ],
                },
              ],
            },
          ],
        }),
      };
    },
  );
  assert.match(called.url, /origin=127.5705,36.3026&destination=127.4549,36.3119/);
  assert.equal(called.init.headers.Authorization, "KakaoAK k");
  assert.deepEqual(result.path, [
    [36.3, 127.57],
    [36.31, 127.5],
    [36.31, 127.46],
  ]);
  assert.equal(result.duration, 1500);
  assert.equal(result.estimated, false);
  assert.equal(result.to.label, "대전 동구청");
});
test("without a key or on failure the route falls back to a straight estimate", async () => {
  assert.equal((await rideRoute({}, from, "옥천읍")).estimated, true);
  const failed = await rideRoute({ KAKAO_REST_API_KEY: "k" }, from, "옥천읍", async () => ({
    ok: false,
  }));
  assert.deepEqual(failed.path, [
    [from.lat, from.lng],
    [36.3064, 127.5711],
  ]);
});
test("long paths are thinned but keep both ends", () => {
  const points = Array.from({ length: 1000 }, (_, i) => [i, i]);
  const thin = thinPath(points, 10);
  assert.equal(thin.length, 10);
  assert.deepEqual(thin[0], [0, 0]);
  assert.deepEqual(thin[9], [999, 999]);
});
test("the route endpoint needs a session and only known neighbourhoods inside Korea", async () => {
  const handle = createRouteHandler({ SESSION_SECRET: "s" }, async () => {
    throw Error("no network");
  });
  const call = async (query, cookie = "") => {
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      end(b) {
        this.body = JSON.parse(b);
      },
    };
    await handle({ url: "/api/route?" + query, headers: { cookie } }, res);
    return res;
  };
  assert.equal((await call("lat=36.3&lng=127.5&area=옥천읍")).statusCode, 401);
  const cookie = "eoulleong_session=" + seal({ id: "1", exp: Date.now() + 60000 }, "s");
  assert.equal((await call("lat=10&lng=127.5&area=옥천읍", cookie)).statusCode, 400);
  assert.equal((await call("lat=36.3&lng=127.5&area=서울", cookie)).statusCode, 400);
  const ok = await call("lat=36.3&lng=127.5&area=옥천읍", cookie);
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.data.estimated, true);
});
import { dropOrder } from "../server/ride-route.mjs";
test("stops along the way use the waypoint API and keep the given order", async () => {
  let called;
  const result = await rideRoute(
    { KAKAO_REST_API_KEY: "k" },
    from,
    "",
    async (url, init) => {
      called = { url, body: JSON.parse(init.body) };
      return {
        ok: true,
        json: async () => ({
          routes: [
            {
              result_code: 0,
              summary: { distance: 9000, duration: 900 },
              sections: [{ roads: [{ vertexes: [127.57, 36.3, 127.5, 36.31] }] }],
            },
          ],
        }),
      };
    },
    { to: { lat: 36.31, lng: 127.45, label: "내 도착" }, via: [{ lat: 36.32, lng: 127.5 }] },
  );
  assert.match(called.url, /waypoints\/directions/);
  assert.deepEqual(called.body.waypoints, [{ x: 127.5, y: 36.32 }]);
  assert.equal(result.to.label, "내 도착");
  assert.equal(result.estimated, false);
  assert.equal(result.legs.length, 1);
});
test("drop order visits the nearest stop first", () => {
  const order = dropOrder({ lat: 36.3, lng: 127.57 }, [
    { id: "far", lat: 36.35, lng: 127.38 },
    { id: "near", lat: 36.31, lng: 127.5 },
  ]);
  assert.deepEqual(
    order.map((s) => s.id),
    ["near", "far"],
  );
});
