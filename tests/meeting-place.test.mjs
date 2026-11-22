import { test } from "node:test";
import assert from "node:assert/strict";
import { validateOperation } from "../server/community-validation.mjs";
import { parsePublicPlace, kakaoPlaceLink } from "../src/map/places.ts";
const place = { id: "123", name: "옥천역", address: "충북 옥천군", lat: 36.298, lng: 127.568 };
const payload = () => ({
  clientId: crypto.randomUUID(),
  event: {
    title: "같이 어울렁",
    activity: "동네 한 바퀴",
    startsAt: "2026-12-01T18:30:00+09:00",
    endsAt: "2026-12-01T20:30:00+09:00",
    meetingPoint: "옥천역",
    capacity: 5,
    cost: "각자 부담",
    rideTimes: ["20:50"],
  },
  persona: { name: "모모", avatar: "grape", accessory: "wave", nameMode: "nickname", mood: "" },
  plan: { mode: "self", area: "", time: "", gender: "", sameGender: false, seats: 0 },
});
test("only a public venue point survives event validation; GPS and extra fields are dropped", () => {
  const data = payload();
  data.event.meetingLocation = { ...place, userLocation: { lat: 1, lng: 2 } };
  data.event.userLocation = { lat: 3, lng: 4 };
  const result = validateOperation("event.create", data);
  assert.deepEqual(result.event.meetingLocation, place);
  assert.equal("userLocation" in result.event, false);
  const old = validateOperation("event.create", payload());
  assert.equal(old.event.meetingLocation, null);
});
test("invalid coordinates and names cannot be saved or restored", () => {
  for (const v of [
    { ...place, lat: 91 },
    { ...place, lng: 181 },
    { ...place, lat: "36" },
    { ...place, lat: NaN },
    { ...place, name: "" },
  ]) {
    const data = payload();
    data.event.meetingLocation = v;
    assert.throws(() => validateOperation("event.create", data));
    assert.equal(parsePublicPlace(v), null);
  }
});
test("directions use exact selected venue; legacy text has an encoded search fallback", () => {
  assert.match(kakaoPlaceLink("옥천역", place, true), /\/to\/.*36.298,127.568$/);
  assert.equal(kakaoPlaceLink("A/B & C"), "https://map.kakao.com/link/search/A%2FB%20%26%20C");
});
