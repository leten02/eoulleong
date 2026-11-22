// Local provisioning helper: credentials remain in the OS credential store.
import { spawnSync } from "node:child_process";
export function managementToken() {
  const r = spawnSync(
    "security",
    ["find-generic-password", "-s", "Supabase CLI", "-a", "supabase", "-w"],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw Error("Supabase CLI login required");
  const raw = r.stdout.trim();
  return raw.startsWith("go-keyring-base64:")
    ? Buffer.from(raw.split(":")[1], "base64").toString()
    : raw;
}
export async function management(path, body) {
  const r = await fetch("https://api.supabase.com/v1" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + managementToken(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw Error("Supabase management " + r.status + ": " + JSON.stringify(data));
  return data;
}
