import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const output = await build({
  entryPoints: ["src/notifications/notify-title.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { notifyTitle } = await import(
  "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
);

test("a 'today' reminder names its day once that day has passed", () => {
  const item = {
    kind: "today",
    title: "오늘 14:00 어울렁이 있어요",
    createdAt: "2026-11-28T00:05:00+09:00",
  };
  assert.equal(notifyTitle(item, Date.parse("2026-11-28T13:00:00+09:00")), item.title);
  assert.equal(
    notifyTitle(item, Date.parse("2026-11-30T21:00:00+09:00")),
    "11월 28일 14:00 어울렁이 있었어요",
  );
  const join = { kind: "join", title: "ABC 님이 참여했어요", createdAt: item.createdAt };
  assert.equal(notifyTitle(join, Date.parse("2026-11-30T21:00:00+09:00")), join.title);
});
