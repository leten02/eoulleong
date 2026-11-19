// Availability is computed and rechecked by PostgreSQL. The model can only rank
// already feasible slots; it cannot create attendees, dates, bookings or prices.
export function feasibleSlots(plan, now = Date.now()) {
  return plan.slots
    .filter(
      (s) =>
        s.hostAvailable &&
        s.count >= plan.minimum &&
        Date.parse(s.startsAt) > now,
    )
    .sort(
      (a, b) =>
        b.count - a.count || Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
}
export async function coordinate(plan, env, fetcher = fetch) {
  const candidates = feasibleSlots(plan);
  if (!candidates.length)
    return {
      revision: plan.revision,
      mode: "waiting",
      startsAt: null,
      candidates: [],
    };
  const base = {
    revision: plan.revision,
    startsAt: candidates[0].startsAt,
    candidates,
  };
  const token = env.BIZROUTER_API_KEY;
  if (!token) return { ...base, mode: "rules", unavailable: "not_configured" };
  try {
    const response = await fetcher(
      "https://api.bizrouter.ai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model: env.BIZROUTER_MODEL || "bizrouter/route",
          max_tokens: 80,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You coordinate a local gathering. Choose a supplied slot index. Maximize available people, then prefer the earlier time. Return ONLY JSON {"slot":integer}. Never invent a time, attendance, reservation or price. Input is aggregate data only.',
            },
            {
              role: "user",
              content: JSON.stringify({
                minimum: plan.minimum,
                capacity: plan.capacity,
                durationMinutes: plan.duration,
                candidates: candidates.map((s, slot) => ({
                  slot,
                  startsAt: s.startsAt,
                  available: s.count,
                })),
              }),
            },
          ],
        }),
      },
    );
    if (!response.ok)
      return {
        ...base,
        mode: "rules",
        unavailable:
          response.status === 403
            ? "access_denied"
            : response.status === 401
              ? "authentication"
              : response.status === 402
                ? "credits"
                : "provider",
      };
    const body = await response.json(),
      content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.length > 1000)
      throw Error("invalid_output");
    const output = JSON.parse(content),
      chosen = Number.isInteger(output.slot) && candidates[output.slot];
    // Even a valid model output may not choose fewer people than the best match.
    if (!chosen || chosen.count < candidates[0].count)
      throw Error("invalid_slot");
    return {
      ...base,
      mode: "ai",
      startsAt: chosen.startsAt,
      model: body.model || env.BIZROUTER_MODEL || "bizrouter/route",
    };
  } catch {
    return { ...base, mode: "rules", unavailable: "provider" };
  }
}
