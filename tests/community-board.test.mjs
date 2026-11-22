import { test } from "node:test";
import assert from "node:assert/strict";
import { validateOperation } from "../server/community-validation.mjs";
import { createCommunityHandler } from "../server/community.mjs";
const id = crypto.randomUUID(),
  persona = { name: "이웃", avatar: "grape" };
test("board inputs whitelist text and never accept actor or permission overrides", () => {
  const data = validateOperation("board.create", {
    category: "wish",
    body: "같이 주문할래요",
    persona,
    clientId: id,
    authorId: id,
    isAdmin: true,
    is_test: false,
  });
  assert.equal(data.category, "wish");
  assert.equal(data.title, "");
  assert.equal(data.authorId, undefined);
  assert.equal(data.isAdmin, undefined);
  assert.deepEqual(validateOperation("board.like", { postId: id, liked: true, userId: id }), {
    postId: id,
    liked: true,
  });
  for (const liked of ["true", 1, null])
    assert.throws(() => validateOperation("board.like", { postId: id, liked }));
  assert.throws(() =>
    validateOperation("board.comment.create", {
      postId: id,
      body: "x".repeat(501),
      persona,
      clientId: id,
    }),
  );
  assert.throws(() =>
    validateOperation("board.create", { category: "story", body: "  ", persona, clientId: id }),
  );
});
test("policy requires a real HTTPS source and valid calendar deadline", () => {
  const base = {
    category: "policy",
    title: "청년 정책",
    body: "신청 조건 확인",
    persona,
    clientId: id,
    policy: {
      eligibility: "공고 기준",
      sourceUrl: "https://www.oc.go.kr/",
      deadline: "2026-11-30",
    },
  };
  assert.equal(validateOperation("board.create", base).policy.sourceUrl, "https://www.oc.go.kr/");
  for (const sourceUrl of [
    "javascript:alert(1)",
    "http://example.com",
    "https://user:password@example.com/",
    "",
  ])
    assert.throws(() =>
      validateOperation("board.create", { ...base, policy: { ...base.policy, sourceUrl } }),
    );
  assert.throws(() =>
    validateOperation("board.create", {
      ...base,
      policy: { ...base.policy, deadline: "2026-02-30" },
    }),
  );
});
test("anonymous readers may read feed/thread but cannot write, edit, or like", async () => {
  const settings = {
    DATABASE_URL: "test",
    COMMUNITY_ENABLED: "true",
    APP_ORIGIN: "https://example.test",
  };
  for (const [op, method, data, status] of [
    ["board.feed", "GET", {}, 200],
    ["board.thread", "GET", { postId: id }, 200],
    ["board.like", "POST", { postId: id, liked: true }, 401],
    ["board.delete", "POST", { postId: id }, 401],
  ]) {
    let called = false;
    const handler = createCommunityHandler(settings, async () => {
      called = true;
      return { posts: [] };
    });
    const res = {
      setHeader() {},
      end(body) {
        this.body = JSON.parse(body);
      },
    };
    await handler(
      {
        method,
        url: "/api/community?" + new URLSearchParams({ op, ...data }),
        headers: { origin: settings.APP_ORIGIN },
        body: { op, data },
      },
      res,
    );
    assert.equal(res.statusCode, status);
    assert.equal(called, status === 200);
  }
});
