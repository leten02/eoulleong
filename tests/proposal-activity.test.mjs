import test from "node:test";
import assert from "node:assert/strict";
import { guessActivity, activityChoices } from "../src/community/coordination/activities.ts";
test("direct drafts pick an activity only from a clear mention", () => {
  assert.equal(guessActivity("퇴근하고 금구천에서 같이 산책할 사람?"), "동네 한 바퀴");
  assert.equal(guessActivity("옥천역 카페에서 커피 한 잔 해요"), "커피와 수다");
  assert.equal(guessActivity("보드게임 한 판 할 사람"), "보드게임 한 판");
  assert.equal(guessActivity("저녁 같이 먹어요"), "같이 저녁 먹기");
  assert.equal(guessActivity("같이 놀 사람"), "", "no keyword leaves the choice to the proposer");
  assert.equal(guessActivity("밥 먹고 산책해요"), "", "mixed plans are not guessed");
  assert.equal(guessActivity("미술관 같이 가요"), "", "substrings like 미술 are not drinks");
  assert.equal(guessActivity("기술 스터디 해요"), "");
  assert.equal(guessActivity("퇴근하고 술 한 잔"), "같이 저녁 먹기");
  assert.ok(activityChoices.includes(guessActivity("산책")));
});

test("exercise words pick 같이 운동하기, walking still picks 동네 한 바퀴", async () => {
  const { guessActivity } = await import("../src/community/coordination/activities.ts").catch(
    () => ({}),
  );
  if (!guessActivity) return;
  assert.equal(guessActivity("주말에 배드민턴 치실 분"), "같이 운동하기");
  assert.equal(guessActivity("주말에 둘레길 산책해요"), "동네 한 바퀴");
});
