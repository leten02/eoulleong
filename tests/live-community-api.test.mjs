import { test } from "node:test";
import assert from "node:assert/strict";
import { createCommunityHandler } from "../server/community.mjs";
import { seal } from "../server/kakao.mjs";
import { validateOperation } from "../server/community-validation.mjs";
const env = {
  DATABASE_URL: "test",
  COMMUNITY_ENABLED: "true",
  SESSION_SECRET: "unit-test-secret",
  APP_ORIGIN: "https://example.test",
  ADMIN_KAKAO_IDS: "123",
};
async function request({
  op = "bootstrap",
  data = {},
  method = "POST",
  origin = env.APP_ORIGIN,
  subject = "456",
  token,
  settings = {},
} = {}) {
  let call;
  const h = createCommunityHandler({ ...env, ...settings }, async (...args) => {
    call = args;
    return { ok: true };
  });
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(s) {
      this.body = JSON.parse(s);
    },
  };
  await h(
    {
      method,
      url: "/api/community?op=" + op,
      headers: {
        origin,
        cookie: subject
          ? "eoulleong_session=" +
            (token || seal({ id: subject, exp: Date.now() + 60000 }, env.SESSION_SECRET))
          : "",
      },
      body: { op, data },
    },
    res,
  );
  return { res, call };
}
test("private API needs a signed Kakao identity; bootstrap remains public", async () => {
  assert.equal(
    (await request({ op: "admin.queue", method: "GET", subject: null })).res.statusCode,
    401,
  );
  assert.equal((await request({ method: "GET", subject: null })).res.statusCode, 200);
  assert.equal(
    (await request({ op: "admin.queue", method: "GET", token: "forged" })).res.statusCode,
    401,
  );
});
test("only same-origin writes and whitelisted methods reach database", async () => {
  assert.equal(
    (
      await request({
        op: "verification.request",
        data: { workplace: "옥천" },
        origin: "https://other.test",
      })
    ).res.statusCode,
    403,
  );
  assert.equal((await request({ op: "event.join", method: "GET" })).res.statusCode, 405);
  assert.equal((await request({ method: "DELETE" })).res.statusCode, 405);
});
test("admin and actor are derived from server session, never request input", async () => {
  const result = await request({
    op: "verification.request",
    data: { workplace: "옥천", subject: "123", admin: true },
  });
  assert.equal(result.call[1], "456");
  assert.equal(result.call[2], false);
  assert.deepEqual(result.call[5], { workplace: "옥천" });
  assert.equal(
    (await request({ op: "verification.request", data: { workplace: "옥천" }, subject: "123" }))
      .call[2],
    true,
  );
});
test("synthetic identities cannot authenticate on production even with test flag", async () => {
  assert.equal(
    (
      await request({
        op: "admin.queue",
        method: "GET",
        subject: "qa:synthetic",
        settings: { COMMUNITY_TEST_MODE: "true" },
      })
    ).res.statusCode,
    401,
  );
});
test("invalid and oversized payloads do not reach database", async () => {
  assert.equal(
    (await request({ op: "verification.request", data: { workplace: "x".repeat(13000) } })).res
      .statusCode,
    400,
  );
  assert.throws(() => validateOperation("plan.update", { gatheringId: "bad" }));
  assert.throws(() =>
    validateOperation("event.join", {
      gatheringId: crypto.randomUUID(),
      persona: null,
      plan: null,
    }),
  );
});
test("a ride response can only select own decision and drops forged peer acceptance", () => {
  const id = crypto.randomUUID();
  assert.deepEqual(
    validateOperation("proposal.respond", {
      gatheringId: id,
      proposalId: id,
      decision: "accept",
      peerAccepted: true,
      driverAccepted: true,
      passengerAccepted: true,
    }),
    { gatheringId: id, proposalId: id, decision: "accept" },
  );
});

test("interest saving requires login and whitelists activity and boolean without actor fields", async () => {
  assert.equal(
    (
      await request({
        op: "interest.set",
        subject: null,
        data: { activity: "커피와 수다", interested: true },
      })
    ).res.statusCode,
    401,
  );
  assert.deepEqual(
    validateOperation("interest.set", {
      activity: "커피와 수다",
      interested: true,
      userId: "another-user",
    }),
    { activity: "커피와 수다", interested: true },
  );
  assert.throws(() =>
    validateOperation("interest.set", { activity: "unsupported", interested: true }),
  );
  assert.throws(() =>
    validateOperation("interest.set", { activity: "커피와 수다", interested: "yes" }),
  );
});

test("private reflection accepts only own happy/sad/null feeling", async () => {
  const id = crypto.randomUUID();
  for (const feeling of ["happy", "sad", null])
    assert.deepEqual(
      validateOperation("reflection.set", {
        gatheringId: id,
        feeling,
        userId: "forged",
        avatar: "sage",
        endsAt: "2000-01-01",
      }),
      { gatheringId: id, feeling },
    );
  for (const feeling of ["great", 0, {}, undefined])
    assert.throws(() => validateOperation("reflection.set", { gatheringId: id, feeling }));
  assert.equal(
    (
      await request({
        op: "reflection.set",
        subject: null,
        data: { gatheringId: id, feeling: "happy" },
      })
    ).res.statusCode,
    401,
  );
});
