import { database } from "./community-db.mjs";

// Post photos: public like the posts they belong to, immutable once uploaded, so browsers and the CDN cache them for a year.
export async function readImage(sql, id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
  const rows = await sql.unsafe(
    "SELECT mime,bytes FROM eoulleong.post_images WHERE id=$1 AND NOT is_test",
    [id],
  );
  return rows[0] || null;
}
export function createImageHandler(env = process.env, load = readImage) {
  return async function handle(req, res) {
    const id = new URL(req.url, "http://local").searchParams.get("id");
    try {
      const image = await load(await database(env.DATABASE_URL), id);
      if (!image) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", image.mime);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.end(image.bytes);
    } catch {
      res.statusCode = 503;
      res.end();
    }
  };
}
export default createImageHandler();
