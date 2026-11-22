import test from "node:test";
import assert from "node:assert/strict";
import { createCronHandler, deliverPending } from "../server/push.mjs";
const call = async (env, headers = {}) => {
  let status = 0,
    body = "";
  const res = {
    setHeader() {},
    set statusCode(v) {
      status = v;
    },
    get statusCode() {
      return status;
    },
    end(v) {
      body = v;
    },
  };
  await createCronHandler(env)({ headers }, res);
  return { status, body };
};
test("reminder cron only runs with the Vercel cron secret", async () => {
  assert.equal((await call({})).status, 401);
  assert.equal(
    (await call({ CRON_SECRET: "s3cret" }, { authorization: "Bearer nope" })).status,
    401,
  );
});
test("push delivery is skipped without VAPID keys or a database", async () => {
  assert.equal(await deliverPending({}), 0);
  assert.equal(await deliverPending({ VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y" }), 0);
});
