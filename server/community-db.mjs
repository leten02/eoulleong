import pg from "pg";
import { readFileSync } from "node:fs";
const ca = readFileSync(new URL("./supabase-ca.crt", import.meta.url), "utf8");
let configuredUrl, client;
function connection(pool) {
  return {
    unsafe: async (text, values = []) => {
      const result = await pool.query(text, values);
      return result.rows;
    },
    begin: async (work) => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const result = await work({
          unsafe: async (text, values = []) => {
            const r = await c.query(text, values);
            return r.rows;
          },
        });
        await c.query("COMMIT");
        return result;
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
    end: () => pool.end(),
  };
}
export async function database(url) {
  if (!url) throw Error("Database is not configured");
  if (!client || configuredUrl !== url) {
    if (client) await client.end();
    const parsed = new URL(url);
    parsed.searchParams.delete("sslmode");
    const pool = new pg.Pool({
      connectionString: parsed.href,
      ssl: { rejectUnauthorized: true, ca },
      max: 1,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
      query_timeout: 20000,
      statement_timeout: 15000,
      allowExitOnIdle: true,
    });
    pool.on("error", (error) =>
      console.error("Database idle connection closed", { code: error.code || "connection_closed" }),
    );
    configuredUrl = url;
    client = connection(pool);
  }
  return client;
}
export async function dispatchDatabase(env, subject, isAdmin, test, op, data) {
  const sql = await database(env.DATABASE_URL);
  // Unnamed parameterized queries avoid transaction-pooler prepared statements and pipelining.
  const rows = await sql.unsafe(
    "SELECT eoulleong.request($1::text,$2::boolean,$3::boolean,$4::text,$5::jsonb) AS data",
    [subject, isAdmin, test, op, data],
  );
  return rows[0].data;
}
