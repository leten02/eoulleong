// Regression: MAP-001 — generic place queries returned nationwide results in an Okcheon meeting flow.
// Found by /qa on 2026-11-15
// Report: .gstack/qa-reports/qa-report-map-flow-2026-11-15.md
import { test } from "node:test";
import assert from "node:assert/strict";
import { meetingSearchQuery } from "../src/map/places.ts";
test("default meeting searches are scoped to Okcheon, while all-region searches keep their explicit place", () => {
  assert.equal(meetingSearchQuery(" 카페 ", true), "옥천 카페");
  assert.equal(meetingSearchQuery("옥천역", true), "옥천역");
  assert.equal(meetingSearchQuery(" 대전역 ", false), "대전역");
});
