import ProposalChat from "./greetings/ProposalChat";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, MessageCircle, Plus, RefreshCw, X } from "lucide-react";
import { FriendAvatar } from "./FriendAvatar";
import Modal from "./Modal";
import { communityApi } from "./community-api";
import type {
  CoordinationAccess,
  BoardFeed,
  BoardPost,
  CommunityUser,
  PostCategory,
} from "./community-types";
import PostEditor from "./community-board/PostEditor";
import BoardThreadView from "./community-board/BoardThreadView";
import {
  labels,
  errorText,
  when,
  PolicyInfo,
  PostActions,
  Manage,
  copyPost,
} from "./community-board/shared";
import "./community-board.css";
type BoardProps = {
  coordination: CoordinationAccess;
  user: CommunityUser | null;
  enabled: boolean;
  policyOnly: boolean;
  postId: string | null;
  onLogin: () => void;
  onOpen: (id: string | null) => void;
};
export default function CommunityBoard({
  coordination,
  user,
  enabled,
  policyOnly,
  postId,
  onLogin,
  onOpen,
}: BoardProps) {
  const [filter, setFilter] = useState<"all" | "story" | "wish">("all"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState("");
  const [proposal, setProposal] = useState(false);
  const category = policyOnly ? "policy" : filter;
  const [feed, setFeed] = useState<BoardFeed>({ posts: [], nextCursor: null }),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [compose, setCompose] = useState<PostCategory | null>(null),
    [editing, setEditing] = useState<BoardPost | null>(null),
    [deleting, setDeleting] = useState<BoardPost | null>(null),
    [link, setLink] = useState("");
  const cursor = useRef<string | null>(null),
    flight = useRef<AbortController | null>(null),
    sequence = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const load = useCallback(
    async (append = false) => {
      if (!enabled) return;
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
                ...result.posts.filter(
                  (p) => !previous.posts.some((old) => old.id === p.id),
                ),
              ]
            : result.posts,
        }));
      } catch (e) {
        if (!controller.signal.aborted) setError(errorText(e));
      } finally {
        if (n === sequence.current) setLoading(false);
      }
    },
    [enabled, category, search, user?.id],
  );
  useEffect(() => {
    setFeed({ posts: [], nextCursor: null });
    cursor.current = null;
    void load();
    return () => {
      flight.current?.abort();
      sequence.current++;
    };
  }, [load]);
  useEffect(() => {
    if (!user || !enabled) return;
    try {
      const pending = JSON.parse(
        sessionStorage.getItem("eoulleong-board-compose") || "null",
      );
      if (
        pending?.expiresAt > Date.now() &&
        ["story", "wish", "policy"].includes(pending.category)
      ) {
        sessionStorage.removeItem("eoulleong-board-compose");
        if (pending.category !== "policy" || user.role === "admin")
          setCompose(pending.category);
      }
    } catch {}
  }, [user?.id, enabled]);
  useEffect(() => {
    if (!user || !coordination.greetingEnabled) return;
    try {
      const expiresAt = Number(
        sessionStorage.getItem("eoulleong-proposal-intent"),
      );
      sessionStorage.removeItem("eoulleong-proposal-intent");
      if (expiresAt > Date.now()) setProposal(true);
    } catch {}
  }, [user?.id, coordination.greetingEnabled]);

  function openProposal() {
    if (user) {
      setProposal(true);
      return;
    }
    try {
      sessionStorage.setItem(
        "eoulleong-proposal-intent",
        String(Date.now() + 600000),
      );
    } catch {}
    onLogin();
  }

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
        backLabel={policyOnly ? "정책 목록" : "이야기 목록"}
        onLogin={onLogin}
        onBack={() => {
          onOpen(null);
          void load();
        }}
        onChanged={() => void load()}
      />
    );
  return (
    <section
      className="community-board"
      aria-label={policyOnly ? "옥천 청년 정책" : "동네 이야기 피드"}
    >
      {policyOnly ? (
        <div className="board-policy-heading">
          <div>
            <h2>옥천 청년에게 필요한 소식</h2>
            <p>운영자가 정리해요. 신청 조건은 공식 공고에서 확인해 주세요.</p>
          </div>
          {user?.role === "admin" && (
            <button
              className="btn primary"
              disabled={!enabled}
              onClick={() => begin("policy")}
            >
              <Plus size={17} />
              정책 등록
            </button>
          )}
        </div>
      ) : (
        <button
          className="board-composer-prompt"
          disabled={!enabled}
          onClick={() => begin(filter === "wish" ? "wish" : "story")}
        >
          <FriendAvatar tone={user?.lastPersona?.avatar || "grape"} />
          <span>옥천에서 어떤 이야기를 나눌까요?</span>
          <Plus size={21} />
        </button>
      )}
      {!policyOnly && coordination.greetingEnabled && (
        <button
          className="text-link board-proposal-entry"
          onClick={openProposal}
        >
          <Plus size={17} />
          포동이와 약속 제안
        </button>
      )}
      {!policyOnly && proposal && user && (
        <ProposalChat
          user={user}
          onClose={() => setProposal(false)}
          onSaved={(id) => {
            setProposal(false);
            onOpen(id);
            void load();
          }}
        />
      )}
      <div className="board-tools">
        {!policyOnly && (
          <div className="board-filters" aria-label="글 종류">
            {(["all", "story", "wish"] as const).map((value, i) => (
              <button
                key={value}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {["전체", "동네 이야기", "같이 주문"][i]}
              </button>
            ))}
          </div>
        )}
        <button
          className="icon-btn"
          disabled={loading || !enabled}
          aria-label="새 글 확인"
          onClick={() => void load()}
        >
          <RefreshCw size={19} />
        </button>
      </div>
      <label className="board-search">
        <span className="sr-only">{policyOnly ? "정책 검색" : "글 검색"}</span>
        <input
          type="search"
          value={query}
          maxLength={80}
          placeholder={
            policyOnly ? "궁금한 정책을 찾아요" : "궁금한 이야기를 찾아요"
          }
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
      ) : loading && !feed.posts.length ? (
        <p className="board-empty" role="status">
          글을 불러오고 있어요…
        </p>
      ) : !feed.posts.length && !error ? (
        <div className="board-empty">
          <MessageCircle size={26} />
          <h3>
            {search
              ? "찾는 글이 없어요"
              : policyOnly
                ? "등록된 정책이 아직 없어요"
                : "첫 이야기를 들려주세요"}
          </h3>
          {!policyOnly && (
            <button
              className="text-link"
              onClick={() => begin(filter === "wish" ? "wish" : "story")}
            >
              글 쓰기
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      ) : null}
      <div className="board-feed">
        {feed.posts.map((post) => (
          <article key={post.id} className="board-post">
            <div className="board-author-column">
              <FriendAvatar tone={post.author.avatar} />
              <span aria-hidden="true" />
            </div>
            <div className="board-post-main">
              <header>
                <strong>{post.author.name}</strong>
                <time dateTime={post.createdAt}>{when(post.createdAt)}</time>
                <Manage
                  canEdit={post.canEdit}
                  canDelete={post.canDelete}
                  onEdit={() => setEditing(post)}
                  onDelete={() => setDeleting(post)}
                />
              </header>
              <span className={"board-category category-" + post.category}>
                {labels[post.category]}
              </span>
              <button
                className="board-post-content"
                onClick={() => onOpen(post.id)}
                aria-label={post.title || post.body.slice(0, 60)}
              >
                {post.title && <h3>{post.title}</h3>}
                <p className="board-body is-preview">{post.body}</p>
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
                {post.body.length > 240 && (
                  <span className="board-more">더 보기</span>
                )}
              </button>
              {post.policy && <PolicyInfo policy={post.policy} compact />}
              <PostActions
                post={post}
                busy={busy}
                onLike={() => void like(post)}
                onOpen={() => onOpen(post.id)}
                onShare={() =>
                  void copyPost(post.id, setLink, () =>
                    setNotice("글 링크를 복사했어요."),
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
        </Modal>
      )}
    </section>
  );
}
