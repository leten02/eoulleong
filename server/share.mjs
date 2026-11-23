// /p/<postId>: link previews (KakaoTalk, messengers) read these tags, then people land on the post in the app.
import { dispatchDatabase } from "./community-db.mjs";

const escape = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const defaults = {
  title: "어울렁더울렁",
  description: "옥천 청년의 함께 주문 · 동네 모임 · 함께 귀가",
};

export function sharePage(origin, id, post, query = "") {
  const title =
    post?.title?.trim() || (post?.body || "").split("\n")[0].slice(0, 60) || defaults.title;
  const description = post
    ? (post.body || "").replace(/\s+/g, " ").trim().slice(0, 110) || defaults.description
    : defaults.description;
  // Campaign tags (utm_*) ride along so analytics can credit the shared link.
  const target = "/" + query + (id ? `#community/${id}` : "");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · 어울렁더울렁</title>
<meta property="og:type" content="article"><meta property="og:site_name" content="어울렁더울렁">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${origin}/og.jpg?v=2"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="${origin}/p/${id || ""}"><meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${escape(target)}"><script>location.replace(${JSON.stringify(target)})</script>
</head><body><a href="${escape(target)}">어울렁더울렁에서 보기</a></body></html>`;
}

export default async function handler(req, res) {
  const origin = process.env.APP_ORIGIN || "https://eoulleong.kr";
  const params = new URL(req.url, origin).searchParams;
  const id = params.get("id") || "";
  const utm = new URLSearchParams(
    [...params].filter(
      ([k, v]) => /^utm_(source|medium|campaign)$/.test(k) && /^[\w-]{1,40}$/.test(v),
    ),
  ).toString();
  let post = null;
  if (/^[0-9a-f-]{36}$/i.test(id))
    try {
      post =
        (
          await dispatchDatabase(process.env, null, false, false, "board.thread", {
            postId: id,
            cursor: null,
          })
        )?.post || null;
    } catch {}
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.end(sharePage(origin, /^[0-9a-f-]{36}$/i.test(id) ? id : "", post, utm ? "?" + utm : ""));
}
