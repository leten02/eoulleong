import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { database } from "../server/community-db.mjs";
const sql = await database(process.env.DATABASE_URL),
  prefix = "qa:example:" + randomUUID() + ":";
let gid;
try {
  const [host] = await sql.unsafe(
    "INSERT INTO eoulleong.users(subject,is_test) VALUES($1,true) RETURNING id",
    [prefix + "host"],
  );
  const [g] = await sql.unsafe(
    "INSERT INTO eoulleong.gatherings(host_id,client_id,title,activity,starts_at,ends_at,place,capacity,cost,return_times,is_test,is_example) VALUES($1,$2,'[예시] 격리 검증','동네 한 바퀴',now()+interval '1 day',now()+interval '2 days','옥천역',4,'예시',ARRAY['20:50'],true,true) RETURNING id",
    [host.id, randomUUID()],
  );
  gid = g.id;
  const [view] = await sql.unsafe(
    "SELECT eoulleong.gathering_json(g) AS value FROM eoulleong.gatherings g WHERE id=$1",
    [gid],
  );
  assert.equal(view.value.isExample, true);
  assert.equal(view.value.count, 0);
  await assert.rejects(
    () =>
      sql.unsafe("SELECT eoulleong.request($1,false,true,$2,$3::jsonb)", [
        prefix + "peer",
        "event.join",
        JSON.stringify({ gatheringId: gid }),
      ]),
    (e) => e.code === "P0001" && e.message.includes("예시 모임"),
  );
  const [count] = await sql.unsafe(
    "SELECT count(*)::int AS value FROM eoulleong.participations WHERE gathering_id=$1",
    [gid],
  );
  assert.equal(count.value, 0);
  console.log("Example marker, zero attendance and server-side join rejection verified");
} finally {
  if (gid)
    await sql.unsafe("DELETE FROM eoulleong.gatherings WHERE id=$1 AND is_test AND is_example", [
      gid,
    ]);
  await sql.unsafe("DELETE FROM eoulleong.users WHERE subject LIKE $1 AND is_test", [prefix + "%"]);
  await sql.end();
}
