import test from "node:test";
import assert from "node:assert/strict";
import {
  lookOptions,
  normalizeLook,
  plainLook,
  isPlainLook,
  randomLook,
} from "../src/characters/look.ts";
import { lookChoices, validateOperation } from "../server/community-validation.mjs";

test("server whitelist and client catalog list the same look items", () => {
  for (const [part, ids] of Object.entries(lookChoices))
    assert.deepEqual(
      lookOptions[part].map((o) => o.id),
      ids,
      part,
    );
  assert.deepEqual(Object.keys(lookOptions).sort(), Object.keys(lookChoices).sort());
});

test("unknown look values fall back part by part to the plain Podongi", () => {
  assert.deepEqual(normalizeLook(null), plainLook);
  assert.deepEqual(normalizeLook({ hat: "crown", glasses: "<script>", face: 3 }), {
    ...plainLook,
    hat: "crown",
  });
  assert.equal(isPlainLook(plainLook), true);
  assert.equal(isPlainLook({ ...plainLook, shoes: "boots" }), false);
  const r = randomLook(() => 0.99);
  assert.deepEqual(normalizeLook(r), r);
});

test("profile.look accepts only listed items and a known color", () => {
  const look = { ...plainLook, hat: "straw" };
  assert.deepEqual(validateOperation("profile.look", { avatar: "grape", look }), {
    avatar: "grape",
    accessory: "wave",
    look,
  });
  assert.equal(
    validateOperation("profile.look", { avatar: "grape", accessory: "book", look }).accessory,
    "book",
  );
  assert.throws(() =>
    validateOperation("profile.look", { avatar: "grape", accessory: "staff", look }),
  );
  assert.throws(() =>
    validateOperation("profile.look", { avatar: "grape", look: { ...look, hat: "tiara" } }),
  );
  assert.throws(() => validateOperation("profile.look", { avatar: "pink", look }));
  assert.throws(() => validateOperation("profile.look", { avatar: "grape", look: [] }));
  // Extra keys never reach the database.
  assert.equal(
    "admin" in
      validateOperation("profile.look", { avatar: "grape", look: { ...look, admin: true } }).look,
    false,
  );
});

test("profile.name takes a trimmed 1-12 character name that is not 포동이", () => {
  assert.deepEqual(validateOperation("profile.name", { name: "  새봄  " }), { name: "새봄" });
  assert.throws(() => validateOperation("profile.name", { name: "   " }));
  assert.throws(() => validateOperation("profile.name", { name: "가".repeat(13) }));
  assert.throws(() => validateOperation("profile.name", { name: "포동이" }));
  assert.throws(() => validateOperation("profile.name", {}));
});

test("admin tool operations accept only ids, flags and a short name query", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(validateOperation("admin.members", { query: "  새봄  " }), { query: "새봄" });
  assert.deepEqual(validateOperation("admin.members", {}), { query: "" });
  assert.deepEqual(validateOperation("admin.role", { userId: id, admin: true }), {
    userId: id,
    admin: true,
  });
  assert.throws(() => validateOperation("admin.role", { userId: "x", admin: true }));
  assert.throws(() => validateOperation("admin.role", { userId: id, admin: "yes" }));
  assert.deepEqual(validateOperation("admin.post.pin", { postId: id, pinned: false }), {
    postId: id,
    pinned: false,
  });
});
