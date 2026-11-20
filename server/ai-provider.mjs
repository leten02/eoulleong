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
      ...(provider.name === "openai"
        ? { max_completion_tokens: Math.max(maxTokens, 2000) }
        : { max_tokens: maxTokens }),
      response_format: { type: "json_object" },
      ...body,
    }),
  };
}
