import PostCoordinationPanel from "../coordination/PostCoordinationPanel";
import { useCallback, useEffect, useRef, useState } from "react";
import { FriendAvatar } from "../../characters/FriendAvatar";
import Modal from "../../ui/Modal";
import { communityApi } from "../../api/community-api";
import type {
  CoordinationAccess,
  BoardComment,
  BoardPost,
  BoardThread,
  CommunityUser,
} from "../../api/community-types";
import PostEditor from "./PostEditor";
import ReplyComposer from "./ReplyComposer";
import EditComment from "./EditComment";
import { labels, errorText, PostMedia, PolicyInfo, PostActions, Manage, copyPost } from "./shared";
import PostPoll from "./PostPoll";
import { fullDate, relativeTime } from "../../lib/time";
export default function BoardThreadView({
  coordination,
  postId,
  user,
  enabled,
  onLogin,
  onBack,
  onChanged,
}: {
  coordination: CoordinationAccess;
  postId: string;
  user: CommunityUser | null;
  enabled: boolean;
  onLogin: () => void;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [thread, setThread] = useState<BoardThread | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [link, setLink] = useState("");
  const [editing, setEditing] = useState<BoardPost | null>(null),
    [editComment, setEditComment] = useState<BoardComment | null>(null),
    [deleting, setDeleting] = useState<"post" | BoardComment | null>(null);
  const cursor = useRef<string | null>(null),
    moreLoaded = useRef(false),
    pendingFlight = useRef(false),
    flight = useRef<AbortController | null>(null),
    version = useRef(0);
  const load = useCallback(
    async (append = false) => {
      if (!enabled) return;
      flight.current?.abort();
      const controller = new AbortController();
      flight.current = controller;
      const n = ++version.current;
      pendingFlight.current = true;
      setLoading(true);
      setError("");
      try {
        const result = await communityApi<BoardThread>(
          "board.thread",
          {
            postId,
            ...(append && cursor.current ? { cursor: cursor.current } : {}),
          },
          controller.signal,
        );
        if (n !== version.current) return;
        cursor.current = result.nextCursor;
        if (append) moreLoaded.current = true;
        setThread((previous) => ({
          ...result,
          comments:
            append && previous
              ? [
                  ...previous.comments,
                  ...result.comments.filter(
                    (c) => !previous.comments.some((old) => old.id === c.id),
                  ),
                ]
              : result.comments,
        }));
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(errorText(e));
          if (e instanceof Error && e.message.includes("삭제")) setThread(null);
        }
      } finally {
        if (n === version.current) {
          pendingFlight.current = false;
          setLoading(false);
        }
      }
    },
    [postId, enabled],
  );
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!document.hidden && !moreLoaded.current && !pendingFlight.current) void load();
    }, 10000);
    return () => {
      clearInterval(timer);
      flight.current?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request-counter ref, not a DOM node: bumping the live value cancels late replies.
      version.current++;
    };
  }, [load]);
  async function like() {
    if (!user) {
      onLogin();
      return;
    }
    if (!thread || busy) return;
    setBusy(true);
    try {
      const post = await communityApi<BoardPost>("board.like", {
        postId,
        liked: !thread.post.liked,
      });
      setThread((current) => (current ? { ...current, post } : current));
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const post = thread?.post;
  return (
    <section className="board-thread">
      {error && (
        <div className="board-error" role="alert">
          <p>{error}</p>
          <button className="text-link" onClick={() => void load()}>
            다시 확인
          </button>
        </div>
      )}
      {!enabled ? (
        <p className="board-empty">글 공간을 준비하고 있어요.</p>
      ) : !thread ? (
        !error && <p role="status">글을 불러오고 있어요…</p>
      ) : (
        <>
          <article className="board-post is-thread">
            <div className="board-author-column">
              <FriendAvatar
                tone={post!.author.avatar}
                accessory={post!.category === "policy" ? "staff" : undefined}
                look={post!.author.look}
              />
            </div>
            <div className="board-post-main">
              <header>
                <strong>{post!.author.name}</strong>
                {post!.official && <span className="board-badge official">운영팀</span>}
                {post!.pinned && <span className="board-badge pinned">고정</span>}
                <time dateTime={post!.createdAt}>{relativeTime(post!.createdAt)}</time>
                <Manage
                  canEdit={post!.canEdit}
                  canDelete={post!.canDelete}
                  onEdit={() => setEditing(post!)}
                  onDelete={() => setDeleting("post")}
                />
              </header>
              <span className={"board-category category-" + post!.category}>
                {post!.proposal
                  ? "모임 제안"
                  : post!.program
                    ? "같이 가요"
                    : post!.recap
                      ? "모임 후기"
                      : post!.poll
                        ? "밸런스 게임"
                        : labels[post!.category]}
              </span>
              {post!.title && <h2>{post!.title}</h2>}
              <p className="board-body">{post!.body}</p>
              <PostMedia post={post!} />
              {post!.poll && (
                <PostPoll
                  postId={post!.id}
                  poll={post!.poll}
                  signedIn={!!user}
                  onLogin={onLogin}
                  onChange={(poll) =>
                    setThread((current) =>
                      current ? { ...current, post: { ...current.post, poll } } : current,
                    )
                  }
                />
              )}
              {post!.policy && (
                <>
                  <PolicyInfo policy={post!.policy} />
                  <p className="board-editor-note">
                    {post!.author?.name === "포동이"
                      ? "포동이가 정리한 정책"
                      : "운영자가 정리한 정책"}{" "}
                    · 최종 수정 {fullDate(post!.updatedAt)}
                  </p>
                </>
              )}
              {post!.category === "wish" && (
                <p className="board-editor-note">
                  같이 주문하고 싶은 이야기예요. 실제 주문 수량으로 집계되지 않아요.
                </p>
              )}
              <PostActions
                post={post!}
                busy={busy}
                onLike={() => void like()}
                onOpen={() => document.getElementById("board-reply")?.focus()}
                onShare={() =>
                  void copyPost(
                    postId,
                    setLink,
                    () => setNotice("글 링크를 복사했어요."),
                    post!.title || post!.body.split("\n")[0],
                  )
                }
              />
            </div>
          </article>
          <PostCoordinationPanel
            post={post!}
            user={user}
            enabled={coordination.enabled}
            greetingEnabled={coordination.greetingEnabled}
            mapsKey={coordination.mapsKey}
            onMeeting={coordination.onMeeting}
            onAttended={coordination.onAttended}
            onLogin={onLogin}
          />
          <div className="board-replies-heading">
            <h3>{post!.commentCount ? `답글 ${post!.commentCount}` : "첫 답글을 남겨 주세요"}</h3>
            <span>{moreLoaded.current ? "새 답글은 새로고침해 주세요" : "10초마다 새로 확인"}</span>
          </div>
          {notice && (
            <p className="board-notice" role="status">
              {notice}
            </p>
          )}
          <div className="board-replies">
            {thread.comments.map((comment) => (
              <article className="board-post is-reply" key={comment.id}>
                <div className="board-author-column">
                  <FriendAvatar tone={comment.author.avatar} look={comment.author.look} />
                </div>
                <div className="board-post-main">
                  <header>
                    <strong>{comment.author.name}</strong>
                    <time dateTime={comment.createdAt}>{relativeTime(comment.createdAt)}</time>
                    <Manage
                      canEdit={comment.canEdit}
                      canDelete={comment.canDelete}
                      onEdit={() => setEditComment(comment)}
                      onDelete={() => setDeleting(comment)}
                    />
                  </header>
                  <p className="board-body">{comment.body}</p>
                </div>
              </article>
            ))}
          </div>
          {thread.nextCursor && (
            <button
              className="text-link board-load-more"
              disabled={loading}
              onClick={() => void load(true)}
            >
              답글 더 보기
            </button>
          )}
          <ReplyComposer
            key={postId + ":" + (user?.id || "guest")}
            postId={postId}
            user={user}
            author={
              post?.canEdit && post.category !== "policy"
                ? post.author
                : user?.lastPersona
                  ? {
                      name: user.lastPersona.name,
                      avatar: user.lastPersona.avatar,
                      look: user.look,
                    }
                  : null
            }
            onLogin={onLogin}
            onSaved={() => {
              moreLoaded.current = false;
              void load();
              onChanged();
            }}
          />
        </>
      )}
      {editing && user && (
        <PostEditor
          user={user}
          category={editing.category}
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
            onChanged();
          }}
        />
      )}
      {editComment && (
        <EditComment
          comment={editComment}
          postId={postId}
          onClose={() => setEditComment(null)}
          onSaved={() => {
            setEditComment(null);
            void load();
            onChanged();
          }}
        />
      )}
      {deleting && (
        <Modal
          title={deleting === "post" ? "글을 삭제할까요?" : "답글을 삭제할까요?"}
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          <p>
            {deleting === "post"
              ? "글과 답글이 커뮤니티에서 보이지 않게 돼요."
              : "이 답글이 글에서 보이지 않게 돼요."}
          </p>
          {error && (
            <p className="form-error" role="alert">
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
                  await communityApi(
                    deleting === "post" ? "board.delete" : "board.comment.delete",
                    {
                      postId,
                      ...(deleting === "post" ? {} : { commentId: deleting.id }),
                    },
                  );
                  if (deleting === "post") onBack();
                  else {
                    setDeleting(null);
                    void load();
                    onChanged();
                  }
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
