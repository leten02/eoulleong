import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const bundle = await build({
  entryPoints: ["src/ui/modal-history.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { createModalHistory } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
function browser() {
  const events = new EventTarget(),
    frames = [],
    entries = [{ screen: "home" }];
  let index = 0,
    backs = 0;
  const b = {
    open: true,
    history: {
      get state() {
        return entries[index];
      },
      pushState(state) {
        entries.splice(++index);
        entries[index] = state;
      },
      replaceState(state) {
        entries[index] = state;
      },
      back() {
        backs++;
      }, // Actual navigation arrives later, like a browser's popstate.
    },
    location: { href: "https://eoulleong.kr/" },
    document: { querySelector: () => (b.open ? {} : null) },
    requestAnimationFrame: (fn) => frames.push(fn),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    frame() {
      frames.splice(0).forEach((fn) => fn());
    },
    pop() {
      index--;
      events.dispatchEvent(new Event("popstate"));
    },
    get backs() {
      return backs;
    },
    get length() {
      return entries.length;
    },
  };
  return b;
}
test("a previous close finishing late does not dismiss a newly opened sheet", async () => {
  const b = browser(),
    track = createModalHistory(b);
  const release = track(() => assert.fail("disposed sheet received Back"));
  b.open = false;
  release();
  b.frame();
  assert.equal(b.backs, 1);
  b.open = true;
  let closed = 0;
  track(() => closed++);
  b.pop();
  await Promise.resolve();
  assert.equal(closed, 0);
  assert.equal(b.history.state.screen, "home");
  assert.ok(b.history.state.eoulleongOverlay);
  b.pop();
  assert.equal(closed, 1);
});
test("replacing a visible sheet retains one overlay entry", () => {
  const b = browser(),
    track = createModalHistory(b);
  const release = track(() => assert.fail("old sheet remained subscribed"));
  release();
  let closed = 0;
  track(() => closed++);
  b.frame();
  assert.equal(b.backs, 0);
  assert.equal(b.length, 2);
  b.pop();
  assert.equal(closed, 1);
  assert.deepEqual(b.history.state, { screen: "home" });
});
test("a sheet closed while waiting cannot install stale history or listeners", async () => {
  const b = browser(),
    track = createModalHistory(b);
  const release = track(() => assert.fail("disposed sheet"));
  b.open = false;
  release();
  b.frame();
  b.open = true;
  const cancel = track(() => assert.fail("cancelled pending sheet"));
  cancel();
  let closed = 0;
  track(() => closed++);
  b.pop();
  await Promise.resolve();
  b.frame();
  assert.equal(b.length, 2);
  assert.equal(b.backs, 1);
  b.pop();
  assert.equal(closed, 1);
});
test("browser Back closes the sheet without scheduling a second navigation", () => {
  const b = browser(),
    track = createModalHistory(b);
  let closed = 0;
  const release = track(() => closed++);
  b.pop();
  assert.equal(closed, 1);
  b.open = false;
  release();
  b.frame();
  assert.equal(b.backs, 0);
  assert.deepEqual(b.history.state, { screen: "home" });
});
