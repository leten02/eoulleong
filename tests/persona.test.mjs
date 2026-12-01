import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyPersona,
  normalizePersona,
  conversationQuestions,
  startingPersona,
} from "../src/characters/persona.ts";
test("real name is voluntary and uses the same explicit display field", () => {
  assert.equal(emptyPersona().nameMode, "nickname");
  assert.equal(emptyPersona().name, "");
  assert.equal(
    normalizePersona({ name: "  김하늘  ", avatar: "apricot", nameMode: "name", mood: "" }).name,
    "김하늘",
  );
});
test("saved settings can be reused without mutating last participation", () => {
  const previous = { name: "감자", avatar: "sage", nameMode: "nickname", mood: "" };
  const next = normalizePersona(previous);
  next.name = "새감자";
  assert.equal(previous.name, "감자");
  assert.notEqual(emptyPersona(), emptyPersona());
});
test("participation values are bounded and unsupported choices do not persist", () => {
  const result = normalizePersona({
    name: "a".repeat(30),
    avatar: "unknown",
    nameMode: "unknown",
    mood: "untrusted",
  });
  assert.equal(result.name.length, 12);
  assert.equal(result.avatar, "grape");
  assert.equal(result.nameMode, "nickname");
  assert.equal(result.mood, "");
});
test("conversation prompts adapt to activity and respect quiet participation", () => {
  assert.match(conversationQuestions("보드게임 한 판", "")[0], /보드게임/);
  assert.match(conversationQuestions("동네 한 바퀴", "")[0], /산책/);
  assert.match(conversationQuestions("같이 저녁 먹기", "조용히 듣고 싶어요")[0], /말없이/);
  const text = conversationQuestions("같이 저녁 먹기", "").join(" ");
  assert.ok(!text.includes("직장"));
  assert.ok(!text.includes("실명"));
});
test("character accessories migrate old settings and reject unknown artwork choices", () => {
  const base = { name: "오늘친구", avatar: "sage", nameMode: "nickname", mood: "" };
  assert.equal(normalizePersona(base).accessory, "wave");
  assert.equal(normalizePersona({ ...base, accessory: "unknown" }).accessory, "wave");
  for (const accessory of ["wave", "meal", "book", "walk"])
    assert.equal(normalizePersona({ ...base, accessory }).accessory, accessory);
  const previous = { ...base, accessory: "book" };
  const next = normalizePersona(previous);
  next.accessory = "walk";
  assert.equal(previous.accessory, "book");
});

test("a new join form starts from the last persona, else the first-login name", () => {
  const last = { ...emptyPersona(), name: "느긋한친구", avatar: "sage" };
  assert.equal(startingPersona({ lastPersona: last, displayName: "새봄" }).name, "느긋한친구");
  // A persona that used the account name follows a renamed account.
  const real = { ...emptyPersona(), name: "새봄", nameMode: "name" };
  assert.equal(startingPersona({ lastPersona: real, displayName: "봄이" }).name, "봄이");
  const named = startingPersona({ lastPersona: null, displayName: "새봄" });
  assert.equal(named.name, "새봄");
  assert.equal(named.nameMode, "name");
  // A look saved before any meeting leaves an empty name; the account name still fills it.
  const looked = startingPersona({
    lastPersona: { ...emptyPersona(), avatar: "apricot" },
    displayName: "새봄",
  });
  assert.deepEqual([looked.name, looked.avatar], ["새봄", "apricot"]);
  assert.equal(startingPersona({ lastPersona: null, displayName: null }).name, "");
});
