import assert from "node:assert/strict";
import { test } from "node:test";
import { sharePage } from "../server/share.mjs";

test("shared post links carry escaped preview tags and open the post in the app", () => {
  const id = "3cafbe4d-3955-4e49-b58a-8870496c3427";
  const html = sharePage("https://eoulleong.vercel.app", id, {
    title: "",
    body: '<b>퇴근하고</b> "커피"\n두 번째 줄',
  });
  assert.match(html, /og:title" content="&lt;b&gt;퇴근하고&lt;\/b&gt; &quot;커피&quot;"/);
  assert.match(html, /og:image" content="https:\/\/eoulleong.vercel.app\/og.jpg\?v=2"/);
  assert.ok(html.includes(`location.replace("/community/${id}")`));
  assert.ok(!html.includes("<b>"));
});
test("a missing post still gets the default preview and goes home", () => {
  const html = sharePage("https://eoulleong.vercel.app", "", null);
  assert.match(html, /og:title" content="어울렁더울렁"/);
  assert.ok(html.includes('location.replace("/")'));
});
test("campaign tags on a shared link carry through to the app for analytics", () => {
  const id = "3cafbe4d-3955-4e49-b58a-8870496c3427";
  const html = sharePage("https://eoulleong.kr", id, null, "?utm_source=share&utm_campaign=post");
  assert.ok(
    html.includes(`location.replace("/community/${id}?utm_source=share&utm_campaign=post")`),
  );
  assert.ok(html.includes(`url=/community/${id}?utm_source=share&amp;utm_campaign=post`));
});
