import { test } from "node:test";
import assert from "node:assert/strict";
import { meetingEntryState } from "../src/home/home-state.ts";
test("example meetings cannot present an active join or waiting-room action", () => {
  for (const joined of [true, false])
    assert.deepEqual(meetingEntryState(joined, 0, 6, true), {
      label: "예시 모임 · 모집하지 않아요",
      disabled: true,
    });
});
