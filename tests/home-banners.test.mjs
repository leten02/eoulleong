import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
const output = await build({
  entryPoints: ["src/home/home-banners.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { homeBanners } = await import(
  "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
);
const source = JSON.parse(readFileSync("server/data/ok-youth-20261128.json", "utf8"));
const events = source.programs.map((p) => ({
  ...p,
  id: p.slug,
  date: p.startsAt.slice(0, 10),
  start: "19:00",
  status: "open",
  count: 0,
  external: p,
}));
const center = {
  id: "center",
  category: "policy",
  title: "옥천 청년센터 청년이랑 공간·프로그램",
  createdAt: "2026-11-19T00:00:00Z",
  policy: { cover: "youth-center", deadline: "", eligibility: "옥천 청년" },
};
const now = Date.parse("2026-12-01T12:00:00+09:00");
test("banners link the matching official artwork and actual policy records", () => {
  const banners = homeBanners(events, [center], now);
  assert.deepEqual(
    banners.map((b) => b.theme),
    ["ring", "meal", "center"],
  );
  assert.equal(banners[0].event.external.applyUrl, "https://form.naver.com/response/7fAI1ueXKjr");
  assert.equal(banners[2].post, center);
  assert.deepEqual(homeBanners([], [], now), []);
});
test("recruitment disappears after the Korean deadline, before the event itself", () => {
  assert.equal(homeBanners(events, [], Date.parse("2026-12-03T23:59:00+09:00")).length, 2);
  assert.deepEqual(homeBanners(events, [], Date.parse("2026-12-04T00:00:00+09:00")), []);
  assert.deepEqual(homeBanners(events, [], Date.parse("2026-11-26T23:59:00+09:00")), []);
});
test("cancelled, example, ended and source-mismatched programs cannot become promotions", () => {
  const meal = events[0];
  const input = [
    { ...meal, status: "cancelled" },
    { ...meal, isExample: true },
    { ...meal, startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-11-01T01:00:00Z" },
    { ...meal, external: { ...meal.external, sourceUrl: "https://example.com/unverified" } },
    { ...meal, external: { ...meal.external, publisher: "unverified" } },
  ];
  assert.deepEqual(homeBanners(input, [], now), []);
});
test("the center slot requires a real policy, its matching image type and a valid deadline", () => {
  assert.deepEqual(
    homeBanners(
      [],
      [
        { ...center, category: "story" },
        { ...center, policy: { ...center.policy, cover: "rent" } },
        { ...center, policy: { ...center.policy, deadline: "2026-11-30" } },
      ],
      now,
    ),
    [],
  );
});
