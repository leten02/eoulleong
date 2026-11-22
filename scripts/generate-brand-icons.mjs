import { readFile, writeFile, mkdtemp, realpath } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const browser =
  process.env.GSTACK_BROWSE || join(homedir(), ".codex/skills/gstack/browse/dist/browse");
function run(...args) {
  const result = spawnSync(browser, args, { encoding: "utf8" });
  if (result.status) throw Error(result.stdout || result.stderr);
}
const svg = await readFile("public/brand-mark.svg", "utf8");
const dir = await realpath(await mkdtemp("/tmp/eoulleong-brand-"));
const file = join(dir, "icon.html");
await writeFile(
  file,
  `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:white}#icon{width:100vw;height:100vh;background:white}svg{display:block;width:100%;height:100%;padding:14%;box-sizing:border-box}</style><div id="icon">${svg}</div>`,
);
run("newtab", pathToFileURL(file).href);
for (const [size, name] of [
  [512, "icon-512.png"],
  [192, "icon-192.png"],
  [180, "apple-touch-icon.png"],
]) {
  run("viewport", `${size}x${size}`);
  run("screenshot", "--selector", "#icon", resolve("public", name));
  console.log(`${name}: ${size}×${size}`);
}
