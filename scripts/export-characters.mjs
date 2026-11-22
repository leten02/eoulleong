// Export the existing avatar artwork with its exact browser CSS colors.
// No redraw: the original transparent PNG and current filters are preserved.
import { spawnSync } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
const browser = join(homedir(), ".codex/skills/gstack/browse/dist/browse");
await mkdir("public/characters", { recursive: true });
for (const [tone, filter] of [
  ["eoulleong", "none"],
  ["apricot", "hue-rotate(100deg) saturate(.65) brightness(1.45)"],
  ["sage", "hue-rotate(195deg) saturate(.46) brightness(1.2)"],
]) {
  const expression = `new Promise(resolve=>{const image=new Image();image.onload=()=>{const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const ctx=canvas.getContext('2d');ctx.filter=${JSON.stringify(filter)};ctx.drawImage(image,0,0);resolve({png:canvas.toDataURL('image/png').split(',')[1]})};image.src='/generated/cute-mascot.png'})`;
  const result = spawnSync(browser, ["js", expression], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status) throw Error(result.stdout || result.stderr);
  const { png } = JSON.parse(result.stdout);
  await writeFile(`public/characters/${tone}.png`, Buffer.from(png, "base64"));
  console.log(`Exported existing ${tone} character`);
}
