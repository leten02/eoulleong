// Run explicitly against the configured DB. All records use an isolated test scope,
// the HTTP listener binds only loopback, and cleanup targets this run's IDs only.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { createCommunityHandler } from "../server/community.mjs";
import { database } from "../server/community-db.mjs";
import { seal } from "../server/kakao.mjs";
import { publicReadOperations } from "../server/community-validation.mjs";
const prefix = `qa:board:${randomBytes(8).toString("hex")}:`;
const db = await database(process.env.DATABASE_URL);
const env = {
  ...process.env,
  COMMUNITY_ENABLED: "true",
  COMMUNITY_TEST_MODE: "true",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  ADMIN_KAKAO_IDS: prefix + "admin",
  APP_ORIGIN: "http://127.0.0.1",
};
const server = createServer(createCommunityHandler(env));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
env.APP_ORIGIN = `http://127.0.0.1:${server.address().port}`;
let checks = 0;
async function api(user, op, data = {}, expected = 200) {
  const read = publicReadOperations.has(op),
    url = new URL("/api/community", env.APP_ORIGIN);
  if (read) {
    url.searchParams.set("op", op);
    for (const [k, v] of Object.entries(data)) url.searchParams.set(k, v);
  }
  const response = await fetch(url, {
    method: read ? "GET" : "POST",
    headers: {
      Origin: env.APP_ORIGIN,
      "Content-Type": "application/json",
      ...(user
        ? {
            Cookie:
              "eoulleong_session=" +
              seal(
                { id: prefix + user, exp: Date.now() + 600000 },
                env.SESSION_SECRET,
              ),
          }
        : {}),
    },
    body: read ? undefined : JSON.stringify({ op, data }),
  });
  const result = await response.json();
  assert.equal(
    response.status,
    expected,
    `${op}: ${result.error || "unexpected status"}`,
  );
  checks++;
  return result.data;
}
const persona = { name: "검증 계정", avatar: "grape" },
  draft = {
    category: "story",
    body: "공개되지 않는 다중 사용자 검증",
    clientId: randomUUID(),
    persona,
  };
try {
  assert.equal((await api(null, "bootstrap")).boardEnabled, true);
  await api(null, "board.create", draft, 401);
  const post = await api("alice", "board.create", draft);
  const other = await api("bob", "board.thread", { postId: post.id });
  assert.equal(other.post.body, draft.body);
  assert.equal(other.post.canEdit, false);
  await api("bob", "board.update", { ...draft, postId: post.id }, 403);
  const reply = await api("bob", "board.comment.create", {
    postId: post.id,
    body: "다른 계정의 답글",
    clientId: randomUUID(),
    persona,
  });
  const thread = await api("alice", "board.thread", { postId: post.id });
  assert.equal(thread.comments[0].id, reply.id);
  assert.equal(thread.post.commentCount, 1);
  await api("bob", "board.like", { postId: post.id, liked: true });
  assert.equal(
    (await api("alice", "board.thread", { postId: post.id })).post.likes,
    1,
  );
  await api(
    "alice",
    "board.comment.update",
    { postId: post.id, commentId: reply.id, body: "권한 우회" },
    403,
  );
  const policy = {
    category: "policy",
    title: "[검증] 비공개 정책",
    body: "실제 지원사업 아님",
    policy: { eligibility: "검증", sourceUrl: "https://www.oc.go.kr/" },
    persona,
    clientId: randomUUID(),
  };
  await api("alice", "board.create", policy, 403);
  const policyPost = await api("admin", "board.create", policy);
  await api("admin", "board.update", {
    ...policy,
    postId: policyPost.id,
    title: "[검증] 수정한 정책",
  });
  const permissions = await db.unsafe(
    "SELECT has_schema_privilege('anon','eoulleong','USAGE') AS schema,has_function_privilege('anon','eoulleong.request(text,boolean,boolean,text,jsonb)','EXECUTE') AS rpc",
  );
  assert.equal(permissions[0].schema, false);
  assert.equal(permissions[0].rpc, false);
  const visible = await db.unsafe(
    "SELECT eoulleong.request(NULL,false,false,'board.feed','{}') AS data",
  );
  assert.ok(
    !visible[0].data.posts.some((p) => [post.id, policyPost.id].includes(p.id)),
  );
  console.log(
    `Supabase board verification passed: ${checks} API checks, ownership, policy permissions and public isolation`,
  );
} finally {
  await new Promise((resolve) => server.close(resolve));
  try {
    await db.begin(async (tx) => {
      const ids =
        "SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test=true";
      await tx.unsafe(
        `DELETE FROM eoulleong.post_likes WHERE user_id IN (${ids}) OR post_id IN (SELECT id FROM eoulleong.posts WHERE author_id IN (${ids}))`,
        [prefix + "%"],
      );
      await tx.unsafe(
        `DELETE FROM eoulleong.post_comments WHERE author_id IN (${ids}) OR post_id IN (SELECT id FROM eoulleong.posts WHERE author_id IN (${ids}))`,
        [prefix + "%"],
      );
      await tx.unsafe(
        `DELETE FROM eoulleong.posts WHERE author_id IN (${ids})`,
        [prefix + "%"],
      );
      await tx.unsafe(
        `DELETE FROM eoulleong.rate_limits WHERE user_id IN (${ids})`,
        [prefix + "%"],
      );
      await tx.unsafe(
        `DELETE FROM eoulleong.audit WHERE actor_id IN (${ids})`,
        [prefix + "%"],
      );
      await tx.unsafe(
        "DELETE FROM eoulleong.users WHERE subject LIKE $1 AND is_test=true",
        [prefix + "%"],
      );
    });
  } finally {
    await db.end();
  }
}
