import webpush from "web-push";
import { database } from "./community-db.mjs";

// Sends notifications written in the last 15 minutes that have not been pushed yet, then marks them pushed.
// Expired subscriptions (404/410) are removed. Test-scope rows are never pushed.
export async function deliverPending(env, limit = 100) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.DATABASE_URL) return 0;
  webpush.setVapidDetails(
    env.VAPID_SUBJECT || "mailto:th200202@gachon.ac.kr",
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  const sql = await database(env.DATABASE_URL);
  const rows = await sql.unsafe(
    `UPDATE eoulleong.notifications SET pushed_at=now() WHERE id IN (
   SELECT id FROM eoulleong.notifications WHERE pushed_at IS NULL AND NOT is_test AND created_at>now()-interval '15 minutes' ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED)
  RETURNING id,user_id,title,body,link`,
    [limit],
  );
  if (!rows.length) return 0;
  const subs = await sql.unsafe(
    "SELECT endpoint,user_id,p256dh,auth FROM eoulleong.push_subscriptions WHERE user_id = ANY($1::uuid[])",
    [[...new Set(rows.map((r) => r.user_id))]],
  );
  let sent = 0;
  await Promise.all(
    rows.flatMap((n) =>
      subs
        .filter((s) => s.user_id === n.user_id)
        .map(async (s) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify({ title: n.title, body: n.body, link: n.link, tag: n.id }),
              { TTL: 86400, timeout: 5000 },
            );
            sent++;
          } catch (e) {
            if (e?.statusCode === 404 || e?.statusCode === 410)
              await sql.unsafe("DELETE FROM eoulleong.push_subscriptions WHERE endpoint=$1", [
                s.endpoint,
              ]);
            else console.error("Push failed", { status: e?.statusCode || "network" });
          }
        }),
    ),
  );
  return sent;
}

// Daily cron (09:00 KST): today's meeting reminders, then push them.
export function createCronHandler(env = process.env) {
  return async function handle(req, res) {
    const send = (status, data) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    if (!env.CRON_SECRET || req.headers.authorization !== `Bearer ${env.CRON_SECRET}`)
      return send(401, { error: "unauthorized" });
    try {
      const sql = await database(env.DATABASE_URL);
      const [{ n }] = await sql.unsafe("SELECT eoulleong.today_reminders() AS n");
      const sent = await deliverPending(env, 500);
      return send(200, { reminders: n, sent });
    } catch (e) {
      console.error("Reminder cron failed", { code: e?.code || "unknown" });
      return send(503, { error: "unavailable" });
    }
  };
}
export default createCronHandler();
