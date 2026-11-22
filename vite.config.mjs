import weather from "./server/weather.mjs";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { createCommunityHandler } from "./server/community.mjs";
import { createHandler } from "./server/kakao.mjs";

// Local dev: serve /api/* from the same server functions that run on Vercel.
function localApi(mode) {
  return {
    name: "local-kakao-api",
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(mode, process.cwd(), "") },
        handler = createHandler(env),
        community = createCommunityHandler(env);
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        const path = req.url.split("?")[0];
        const target =
          path === "/api/weather" ? weather : path === "/api/community" ? community : handler;
        target(req, res).catch(() => {
          res.statusCode = 500;
          res.end();
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => ({ plugins: [tailwindcss(), localApi(mode)] }));
