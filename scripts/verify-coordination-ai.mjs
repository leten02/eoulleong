// Synthetic aggregates only. Run after adding a server-only OpenAI or BizRouter key.
import { coordinate } from "../server/coordination-ai.mjs";
if (!process.env.OPENAI_API_KEY && !process.env.BIZROUTER_API_KEY) {
  console.log(
    "AI key is not configured. Add OPENAI_API_KEY (or BIZROUTER_API_KEY) to the local environment.",
  );
  process.exitCode = 1;
} else {
  const startsAt = new Date(Date.now() + 2 * 86400000).toISOString();
  const result = await coordinate(
    {
      revision: 1,
      minimum: 2,
      capacity: 6,
      duration: 60,
      slots: [
        { startsAt, count: 3, hostAvailable: true },
        {
          startsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
          count: 2,
          hostAvailable: true,
        },
      ],
    },
    process.env,
  );
  console.log({
    mode: result.mode,
    model: result.model,
    startsAt: result.startsAt,
    unavailable: result.unavailable,
  });
  if (result.mode !== "ai") process.exitCode = 1;
}
