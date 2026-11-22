import { test } from "node:test";
import assert from "node:assert/strict";
import { groupMeetingPlaces } from "../src/map/places.ts";
const point = { id: "1", name: "옥천역", address: "옥천읍", lat: 36.298, lng: 127.565 };
test("meetings at the same venue share one pin without losing either meeting", () => {
  const groups = groupMeetingPlaces([
    { id: "first", meetingLocation: point },
    { id: "second", meetingLocation: { ...point, id: "another-place-id" } },
    { id: "third", meetingLocation: { ...point, lng: 127.57 } },
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].ids, ["first", "second"]);
  assert.deepEqual(groups[1].ids, ["third"]);
});
test("text-only and malformed venues never get invented coordinates", () => {
  assert.deepEqual(
    groupMeetingPlaces([
      { id: "legacy", meetingPoint: "옥천역 앞" },
      { id: "bad", meetingLocation: { ...point, lat: NaN } },
    ]),
    [],
  );
  assert.deepEqual(groupMeetingPlaces([]), []);
});
