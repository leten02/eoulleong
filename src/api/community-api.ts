import { trackOperation } from "../lib/analytics";
export class CommunityError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function communityApi<T>(
  op: string,
  data: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T> {
  const read = [
    "bootstrap",
    "snapshot",
    "admin.queue",
    "board.feed",
    "board.thread",
    "plan.get",
    "greeting.read",
    "question.list",
    "block.list",
    "admin.reports",
    "admin.stats",
    "admin.members",
    "admin.recent",
    "admin.trends",
    "admin.feedback",
    "notify.list",
  ].includes(op);
  const params = new URLSearchParams({
    op,
    ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
  });
  const controller = new AbortController(),
    abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 25000);
  try {
    const response = await fetch("/api/community" + (read ? "?" + params : ""), {
      method: read ? "GET" : "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: read ? undefined : { "Content-Type": "application/json" },
      body: read ? undefined : JSON.stringify({ op, data }),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({ error: "서버 응답을 확인하지 못했어요." }));
    if (!response.ok)
      throw new CommunityError(result.error || "요청을 처리하지 못했어요.", response.status);
    if (!("data" in result))
      throw new CommunityError("서버 응답을 확인하지 못했어요. 다시 시도해 주세요.", 503);
    if (!read) trackOperation(op);
    return result.data as T;
  } catch (error) {
    if (error instanceof CommunityError || signal?.aborted) throw error;
    throw new CommunityError("연결하지 못했어요. 입력한 내용은 유지됩니다. 다시 시도해 주세요.", 0);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
