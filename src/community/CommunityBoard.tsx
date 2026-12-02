import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import { GrapeArt, BasketArt, ChatArt } from "../ui/Illustrations";
import { askReport } from "../safety/Safety";
import ThreadComposer from "./ThreadComposer";
import Modal from "../ui/Modal";
import { communityApi } from "../api/community-api";
import type {
  CommunityEvent,
  CoordinationAccess,
  BoardFeed,
  BoardPost,
  CommunityUser,
  PostCategory,
} from "../api/community-types";
import PostEditor from "./board/PostEditor";
import BoardThreadView from "./board/BoardThreadView";
import {
  labels,
  errorText,
  PolicyInfo,
  PostActions,
  Manage,
  copyPost,
  PostMedia,
} from "./board/shared";
import PostPoll from "./board/PostPoll";
import TeongEmpty from "../ui/TeongEmpty";
import "./community-board.css";
import OkcheonPlaces from "./guide/OkcheonPlaces";
import OkcheonSupport from "./guide/OkcheonSupport";
import { relativeTime } from "../lib/time";
type BoardProps = {
  coordination: CoordinationAccess;
  user: CommunityUser | null;
  enabled: boolean;
  postId: string | null;
  onLogin: () => void;
  onProposal: () => void;
  onOpen: (id: string | null) => void;
  meetings?: CommunityEvent[];
};
export default function CommunityBoard({
  coordination,
  user,
  enabled,
  postId,
  onLogin,
  onProposal,
  onOpen,
  meetings = [],
}: BoardProps) {
  const [recapFor, setRecapFor] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "proposal" | "story" | "places" | "wish" | "policy">(
      () => {
        const view = new URLSearchParams(location.search).get("view");
        return view === "policy" || view === "places" ? view : "all";
      },
    ),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState("");
  const policyOnly = filter === "policy";
  // 동네 공간 is a fixed guide, not a feed: no request, composer or search.
  const placesView = filter === "places";
  // One feed with chips: 모임 제안 are story posts that carry a proposal.
  const category = filter === "proposal" || placesView ? "story" : filter;
  const [feed, setFeed] = useState<BoardFeed>({ posts: [], nextCursor: null }),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [compose, setCompose] = useState<PostCategory | null>(null),
    [editing, setEditing] = useState<BoardPost | null>(null),
    [deleting, setDeleting] = useState<BoardPost | null>(null),
    [link, setLink] = useState("");
  // Short confirmations fade on their own so "올렸어요." doesn't linger after later actions.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const cursor = useRef<string | null>(null),
    flight = useRef<AbortController | null>(null),
    sequence = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const load = useCallback(
    async (append = false) => {
      if (!enabled || placesView) return;
      flight.current?.abort();
      const controller = new AbortController();
      flight.current = controller;
      const n = ++sequence.current;
      setLoading(true);
      setError("");
      try {
        const result = await communityApi<BoardFeed>(
          "board.feed",
          {
            category,
            query: search,
            ...(append && cursor.current ? { cursor: cursor.current } : {}),
          },
          controller.signal,
        );
        if (n !== sequence.current) return;
        cursor.current = result.nextCursor;
        setFeed((previous) => ({
          ...result,
          posts: append
            ? [
                ...previous.posts,
                ...result.posts.filter((p) => !previous.posts.some((old) => old.id === p.id)),
              ]
            : result.posts,
        }));
      } catch (e) {
        if (!controller.signal.aborted) setError(errorText(e));
      } finally {
        if (n === sequence.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload the feed when the person logs in or out (liked/canEdit change).
    [enabled, placesView, category, search, user?.id],
  );
  useEffect(() => {
    setFeed({ posts: [], nextCursor: null });
    cursor.current = null;
    void load();
    return () => {
      flight.current?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request-counter ref, not a DOM node: bumping the live value cancels late replies.
      sequence.current++;
    };
  }, [load]);
  // New posts show up when the person comes back to the app, without a manual refresh button.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [load]);
  useEffect(() => {
    if (!user || !enabled) return;
    try {
      const pending = JSON.parse(sessionStorage.getItem("eoulleong-board-compose") || "null");
      if (
        pending?.expiresAt > Date.now() &&
        ["story", "wish", "policy"].includes(pending.category)
      ) {
        sessionStorage.removeItem("eoulleong-board-compose");
        if (pending.category !== "policy" || user.role === "admin") setCompose(pending.category);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resume a pending compose once per login, not on every user object refresh.
  }, [user?.id, enabled]);
  // Pinned 운영팀 notices sit on top of the unfiltered feed; the same post is not repeated below.
  const pinned = filter === "all" && !search ? feed.pinned || [] : [];
  const visible = [
    ...pinned,
    ...(filter === "proposal"
      ? feed.posts.filter((p) => p.proposal)
      : filter === "story"
        ? feed.posts.filter((p) => !p.proposal)
        : feed.posts
    ).filter((p) => !pinned.some((top) => top.id === p.id)),
  ];
  // Chips that filter on the client keep pulling pages until something shows.
  useEffect(() => {
    if (
      (filter === "proposal" || filter === "story") &&
      visible.length < 5 &&
      feed.nextCursor &&
      !loading
    )
      void load(true);
  }, [filter, visible.length, feed.nextCursor, loading, load]);
  // 내 어울렁 "후기 남기기" lands here with that meeting already attached to the composer.
  useEffect(() => {
    const open = (e: Event) => {
      const detail = (e as CustomEvent).detail as { recap?: string } | undefined;
      if (detail?.recap) setRecapFor(detail.recap);
    };
    window.addEventListener("eoulleong:compose", open);
    return () => window.removeEventListener("eoulleong:compose", open);
  });
  function begin(category: PostCategory) {
    if (!user) {
      try {
        sessionStorage.setItem(
          "eoulleong-board-compose",
          JSON.stringify({ category, expiresAt: Date.now() + 600000 }),
        );
      } catch {}
      onLogin();
      return;
    }
    setError("");
    setCompose(category);
  }
  const composeFromHome = useRef(new URLSearchParams(location.search).get("compose") === "story");
  useEffect(() => {
    if (!enabled || !composeFromHome.current) return;
    composeFromHome.current = false;
    const url = new URL(location.href);
    url.searchParams.delete("compose");
    history.replaceState(history.state, "", url.pathname + url.search);
    begin("story");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- consume this explicit route intent once after the board is available; begin also preserves it across login.
  }, [enabled]);
  async function like(post: BoardPost) {
    if (!user) {
      onLogin();
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await communityApi<BoardPost>("board.like", {
        postId: post.id,
        liked: !post.liked,
      });
      setFeed((previous) => ({
        ...previous,
        posts: previous.posts.map((p) => (p.id === post.id ? updated : p)),
      }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  if (postId)
    return (
      <BoardThreadView
        coordination={coordination}
        key={postId + ":" + (user?.id || "guest")}
        postId={postId}
        user={user}
        enabled={enabled}
        onLogin={onLogin}
        onBack={() => {
          onOpen(null);
          void load();
        }}
        onChanged={() => void load()}
      />
    );
  return (
    <section className="community-board" aria-label="커뮤니티 피드">
      <div className="board-tools">
        <div className="board-filters" aria-label="글 종류">
          {(["all", "proposal", "story", "places", "wish", "policy"] as const).map((value, i) => (
            <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {["전체", "모임 소식", "동네 이야기", "동네 공간", "함께 주문", "청년 정책"][i]}
            </button>
          ))}
        </div>
      </div>
      {placesView ? (
        <OkcheonPlaces />
      ) : (
        <>
          {!policyOnly && (
            <ThreadComposer
              user={user}
              enabled={enabled}
              meetings={meetings}
              initialRecap={recapFor}
              onLogin={onLogin}
              onNeedProfile={(c) => begin(c)}
              onPosted={() => {
                setRecapFor(null);
                setNotice("올렸어요.");
                void load();
              }}
            />
          )}
          {policyOnly && <OkcheonSupport />}
          {policyOnly && user?.role === "admin" && (
            <button
              className="btn outlined board-policy-add"
              disabled={!enabled}
              onClick={() => begin("policy")}
            >
              <Plus size={17} />
              정책 등록
            </button>
          )}
          <label className="board-search">
            <span className="sr-only">글 검색</span>
            <input
              type="search"
              value={query}
              maxLength={80}
              placeholder={policyOnly ? "궁금한 정책을 찾아요" : "글 찾기"}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="검색 지우기" onClick={() => setQuery("")}>
                <X size={18} />
              </button>
            )}
          </label>
          {error && (
            <div className="board-error" role="alert">
              <p>{error}</p>
              <button className="text-link" onClick={() => void load()}>
                다시 불러오기
              </button>
            </div>
          )}
          {notice && (
            <p role="status" className="board-notice">
              {notice}
            </p>
          )}
          {!enabled ? (
            <p className="board-empty">글 공간을 준비하고 있어요.</p>
          ) : loading && !visible.length ? (
            <p className="board-empty" role="status">
              글을 불러오고 있어요…
            </p>
          ) : !visible.length && !error ? (
            <TeongEmpty
              word={search ? "흠…" : "텅"}
              line={
                search
                  ? "찾는 글이 없어요"
                  : policyOnly
                    ? "등록된 정책이 아직 없어요"
                    : filter === "proposal"
                      ? "아직 모임 제안이 없어요"
                      : filter === "wish"
                        ? "같이 주문하고 싶은 걸 남겨 봐요"
                        : "아직 올라온 이야기가 없어요"
              }
              prop={search ? undefined : <ChatArt size={42} />}
              action={
                search || policyOnly
                  ? undefined
                  : filter === "proposal"
                    ? "모임 제안하기"
                    : "첫 글 쓰기"
              }
              onAction={() =>
                filter === "proposal" ? onProposal() : begin(filter === "wish" ? "wish" : "story")
              }
            />
          ) : null}
          <div className="board-feed">
            {visible.map((post) => (
              <article key={post.id} className="board-post">
                <div className="board-author-column">
                  <FriendAvatar
                    tone={post.author.avatar}
                    accessory={post.category === "policy" || post.official ? "staff" : undefined}
                    look={post.author.look}
                  />
                  <span aria-hidden="true" />
                </div>
                <div className="board-post-main">
                  <header>
                    <strong>{post.author.name}</strong>
                    {post.official && <span className="board-badge official">운영팀</span>}
                    {post.pinned && <span className="board-badge pinned">고정</span>}
                    <time dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
                    <Manage
                      canEdit={post.canEdit}
                      canDelete={post.canDelete}
                      onEdit={() => setEditing(post)}
                      onDelete={() => setDeleting(post)}
                      onReport={
                        user
                          ? () =>
                              askReport({
                                kind: "post",
                                targetId: post.id,
                                name: `${post.author.name}: ${post.body.slice(0, 40)}`,
                              })
                          : undefined
                      }
                    />
                  </header>
                  <span className={"board-category category-" + post.category}>
                    {post.proposal ? (
                      <GrapeArt size={16} />
                    ) : post.category === "wish" ? (
                      <BasketArt size={16} />
                    ) : null}
                    {post.proposal
                      ? "모임 제안"
                      : post.program
                        ? "같이 가요"
                        : post.recap
                          ? "모임 후기"
                          : post.poll
                            ? "밸런스 게임"
                            : labels[post.category]}
                  </span>
                  <button
                    className="board-post-content"
                    onClick={() => onOpen(post.id)}
                    aria-label={post.title || post.body.slice(0, 60)}
                  >
                    {post.title && <h3>{post.title}</h3>}
                    <p className="board-body is-preview">{post.body}</p>
                    <PostMedia post={post} />
                    {post.proposal && (
                      <span className="board-proposal-status">
                        {post.proposal.activity} ·{" "}
                        {post.proposal.status === "open"
                          ? "시간 조율 중"
                          : post.proposal.status === "confirmed"
                            ? "약속 확정"
                            : "조율 종료"}
                      </span>
                    )}
                    {post.body.length > 240 && <span className="board-more">더 보기</span>}
                  </button>
                  {post.poll && (
                    <PostPoll
                      postId={post.id}
                      poll={post.poll}
                      signedIn={!!user}
                      onLogin={onLogin}
                      onChange={(poll) =>
                        setFeed((previous) => ({
                          ...previous,
                          posts: previous.posts.map((p) => (p.id === post.id ? { ...p, poll } : p)),
                        }))
                      }
                    />
                  )}
                  {post.policy && <PolicyInfo policy={post.policy} compact />}
                  <PostActions
                    post={post}
                    busy={busy}
                    onLike={() => void like(post)}
                    onOpen={() => onOpen(post.id)}
                    onShare={() =>
                      void copyPost(
                        post.id,
                        setLink,
                        () => setNotice("글 링크를 복사했어요."),
                        post.title || post.body.split("\n")[0],
                      )
                    }
                  />
                </div>
              </article>
            ))}
          </div>
          {feed.nextCursor && (
            <button
              className="btn outlined full board-load-more"
              disabled={loading}
              onClick={() => void load(true)}
            >
              {loading ? "불러오는 중…" : "이전 글 더 보기"}
            </button>
          )}
        </>
      )}
      {(compose || editing) && user && (
        <PostEditor
          user={user}
          category={editing?.category || compose!}
          initial={editing}
          onClose={() => {
            setCompose(null);
            setEditing(null);
          }}
          onSaved={(id) => {
            setCompose(null);
            setEditing(null);
            onOpen(id);
            void load();
          }}
        />
      )}
      {deleting && (
        <Modal
          title="글을 삭제할까요?"
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          <p>글과 답글이 커뮤니티에서 보이지 않게 돼요.</p>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <div className="button-row">
            <button className="btn outlined" onClick={() => setDeleting(null)}>
              유지하기
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await communityApi("board.delete", { postId: deleting.id });
                  setDeleting(null);
                  setNotice("글을 지웠어요.");
                  await load();
                } catch (e) {
                  setError(errorText(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              삭제하기
            </button>
          </div>
        </Modal>
      )}
      {link && (
        <Modal title="글 링크" onClose={() => setLink("")}>
          <label className="board-share-link">
            복사해서 공유해 주세요
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <button
            type="button"
            className="btn primary full"
            onClick={() =>
              void navigator.clipboard
                .writeText(link)
                .then(() => {
                  setLink("");
                  setNotice("글 링크를 복사했어요.");
                })
                .catch(() => undefined)
            }
          >
            링크 복사
          </button>
        </Modal>
      )}
    </section>
  );
}
