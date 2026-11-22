import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const load = async (entry) => {
  const out = await build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    write: false,
    platform: "neutral",
  });
  return import(
    "data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64")
  );
};

test("order form explains one problem at a time", async () => {
  const { orderProblem } = await load("src/orders/order-problem.ts");
  const now = Date.parse("2026-11-22T12:00:00+09:00");
  const base = { minimum: 2, maximum: 10, tbd: false, start: "18:30", end: "19:30" };
  const at = (d) => d + ":00+09:00";
  assert.equal(
    orderProblem({ ...base, maximum: 1 }, at("2026-11-23T10:00"), at("2026-11-23T18:30"), now),
    "최대 수량은 최소 수량(2) 이상이어야 해요.",
  );
  assert.match(
    orderProblem(base, at("2026-11-22T11:00"), at("2026-11-22T11:30"), now),
    /시작 시간이 이미 지났어요/,
  );
  assert.match(
    orderProblem({ ...base, end: "18:00" }, at("2026-11-23T10:00"), at("2026-11-23T18:30"), now),
    /마무리 시간/,
  );
  assert.match(
    orderProblem(base, at("2026-11-22T11:00"), at("2026-11-23T18:30"), now),
    /신청 마감이 이미 지났어요/,
  );
  assert.match(
    orderProblem(base, at("2026-11-23T19:00"), at("2026-11-23T18:30"), now),
    /이용 시작 전/,
  );
  assert.equal(orderProblem(base, at("2026-11-23T10:00"), at("2026-11-23T18:30"), now), "");
  assert.equal(orderProblem({ ...base, tbd: true }, "x", "y", now), "");
});
