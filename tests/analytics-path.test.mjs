import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

test("screens are reported by name with ids removed", async () => {
  const out = await build({
    entryPoints: ["src/lib/analytics.ts"],
    bundle: true,
    write: false,
    format: "esm",
    define: { "import.meta.env": "{}" },
  });
  const { screenPath, analyticsStart } = await import(
    "data:text/javascript," + encodeURIComponent(out.outputFiles[0].text)
  );
  assert.equal(screenPath(""), "/today");
  assert.equal(screenPath("#community"), "/community");
  assert.equal(screenPath("#community/3cafbe4d-3955-4e49-b58a-8870496c3427"), "/community/post");
  assert.equal(screenPath("#meet/3cafbe4d-3955-4e49-b58a-8870496c3427"), "/meet");
  assert.equal(screenPath("#room/3cafbe4d-3955-4e49-b58a-8870496c3427"), "/room");
  assert.equal(screenPath("#nope"), "/today");
  // Analytics waits for the privacy policy's effective date.
  assert.equal(new Date(analyticsStart).toISOString(), "2026-11-29T15:00:00.000Z");
});
