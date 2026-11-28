import { useCallback, useEffect, useState } from "react";
import { communityApi } from "../api/community-api";
import type { BoardFeed, BoardPost } from "../api/community-types";

type FeedState = { posts: BoardPost[]; loading: boolean; error: string };
const initial: FeedState = { posts: [], loading: true, error: "" };

// A policy-feed failure must not hide local stories.
export default function useHomeFeed(enabled: boolean, userId?: string) {
  const [stories, setStories] = useState<FeedState>(initial);
  const [news, setNews] = useState<FeedState>(initial);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setStories((s) => ({ ...s, loading: true, error: "" }));
    setNews((s) => ({ ...s, loading: true, error: "" }));
    const read = (category: string) =>
      communityApi<BoardFeed>("board.feed", { category }, controller.signal);
    const message = "소식을 불러오지 못했어요. 다시 확인해 주세요.";
    void Promise.allSettled([read("story"), read("wish")]).then((results) => {
      if (controller.signal.aborted) return;
      const posts = results.flatMap((r) => (r.status === "fulfilled" ? r.value.posts : []));
      setStories({
        posts,
        loading: false,
        error: results.some((r) => r.status === "rejected") ? message : "",
      });
    });
    void read("policy")
      .then((result) => {
        if (!controller.signal.aborted) setNews({ posts: result.posts, loading: false, error: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setNews({ posts: [], loading: false, error: message });
      });
    const refresh = () => {
      if (!document.hidden) retry();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled, userId, revision, retry]);
  return { stories, news, retry };
}
