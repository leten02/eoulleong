// Vercel git builds: production applies new migrations before building, so a failed migration stops the deploy.
import { execFileSync } from "node:child_process";
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
if (process.env.VERCEL_ENV === "production" || process.env.VERCEL_GIT_COMMIT_REF === "main") {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL is missing for the production build.");
  run("node", ["scripts/migrate-community.mjs"]);
}
run("pnpm", ["build:vercel"]);
