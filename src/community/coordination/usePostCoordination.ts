import { useCallback, useEffect, useRef, useState } from "react";
import { communityApi } from "../../api/community-api";
import type { PostCoordination } from "../../api/community-types";
export default function usePostCoordination(postId: string, enabled: boolean, userId?: string) {
  const [plan, setPlan] = useState<PostCoordination | null>(null),
    [loading, setLoading] = useState(enabled),
    [busy, setBusy] = useState(false),
    [readError, setReadError] = useState(""),
    [writeError, setWriteError] = useState("");
  const flight = useRef<AbortController | null>(null),
    version = useRef(0),
    writing = useRef(false);
  const load = useCallback(async () => {
    if (!enabled || writing.current || (flight.current && !flight.current.signal.aborted)) return;
    flight.current?.abort();
    const controller = new AbortController();
    flight.current = controller;
    const n = ++version.current;
    try {
      const result = await communityApi<{ plan: PostCoordination | null }>(
        "plan.get",
        { postId },
        controller.signal,
      );
      if (n === version.current) {
        setPlan(result.plan);
        setReadError("");
      }
    } catch (e) {
      if (!controller.signal.aborted && n === version.current)
        setReadError(e instanceof Error ? e.message : "모집을 불러오지 못했어요.");
    } finally {
      if (flight.current === controller) flight.current = null;
      if (n === version.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload the plan when the person logs in or out.
  }, [postId, enabled, userId]);
  useEffect(() => {
    setPlan(null);
    setLoading(enabled);
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => {
      clearInterval(timer);
      flight.current?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request-counter ref, not a DOM node: bumping the live value cancels late replies.
      version.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load already changes with enabled.
  }, [load]);
  async function mutate(op: string, data: Record<string, unknown> = {}) {
    if (writing.current) return false;
    writing.current = true;
    setBusy(true);
    setWriteError("");
    flight.current?.abort();
    const n = ++version.current;
    try {
      const result = await communityApi<{ plan: PostCoordination }>(op, {
        ...data,
        postId,
      });
      if (n === version.current) setPlan(result.plan);
      return true;
    } catch (e) {
      if (n === version.current)
        setWriteError(e instanceof Error ? e.message : "저장하지 못했어요.");
      return false;
    } finally {
      writing.current = false;
      if (n === version.current) setBusy(false);
    }
  }
  return { plan, loading, busy, error: writeError || readError, load, mutate };
}
