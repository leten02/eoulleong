// One place decides which chat API the server calls. OpenAI wins when its key is set.
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const BIZROUTER_URL = "https://api.bizrouter.ai/v1/chat/completions";

export function chatProvider(env, bizrouterModel) {
  if (env.OPENAI_API_KEY)
    return {
      name: "openai",
      url: OPENAI_URL,
      key: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL || "gpt-5-mini",
      effort: env.OPENAI_REASONING_EFFORT || "minimal",
    };
  if (env.BIZROUTER_API_KEY)
    return {
      name: "bizrouter",
      url: BIZROUTER_URL,
      key: env.BIZROUTER_API_KEY,
      model: env.BIZROUTER_MODEL || bizrouterModel,
    };
  return null;
}

// OpenAI reasoning models count hidden reasoning in the completion budget, so give them room.
export function chatRequest(provider, maxTokens, body) {
  return {
    method: "POST",
    headers: {
      Authorization: "Bearer " + provider.key,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(provider.name === "openai" ? 20000 : 12000),
    body: JSON.stringify({
      model: provider.model,
      // Short replies don't need long hidden reasoning; without this a reply took ~40s and often hit the timeout.
      ...(provider.name === "openai"
        ? { max_completion_tokens: Math.max(maxTokens, 2000), reasoning_effort: provider.effort }
        : { max_tokens: maxTokens }),
      response_format: { type: "json_object" },
      ...body,
    }),
  };
}
