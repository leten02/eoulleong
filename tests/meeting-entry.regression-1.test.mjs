// Regression: JOINED-FULL — a member's full meeting was labelled closed in its details sheet.
// Found by /qa on 2026-11-15
// Report: .gstack/qa-reports/podongi-full-flow-2026-11-15.md
import { test } from "node:test";
import assert from "node:assert/strict";
import { meetingEntryState } from "../src/home/home-state.ts";
test("existing members can enter their waiting room even when capacity is reached", () => {
  assert.deepEqual(meetingEntryState(true, 2, 2), { label: "대기실 열기", disabled: false });
  assert.deepEqual(meetingEntryState(true, 1, 2), { label: "대기실 열기", disabled: false });
  assert.deepEqual(meetingEntryState(false, 2, 2), { label: "정원이 찼어요", disabled: true });
  assert.deepEqual(meetingEntryState(false, 1, 2), {
    label: "이 모임에 참여하기",
    disabled: false,
  });
});
