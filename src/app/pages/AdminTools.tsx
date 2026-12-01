import { useEffect, useState } from "react";
import { communityApi } from "../../api/community-api";
import { relativeTime } from "../../lib/time";

type Member = {
  id: string;
  displayName: string | null;
  granted: boolean;
  isMe: boolean;
  admin?: boolean;
  lastSeen: string;
  createdAt?: string;
};
const joined = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(iso));
const message = (e: unknown) => (e instanceof Error ? e.message : "처리하지 못했어요.");

/** Admins: who has admin rights, and granting or revoking them for someone found by name. */
export function AdminMembers() {
  const [admins, setAdmins] = useState<Member[]>([]),
    [results, setResults] = useState<Member[]>([]),
    [query, setQuery] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const load = (q = query) =>
    communityApi<{ admins: Member[]; results: Member[] }>("admin.members", { query: q })
      .then((r) => {
        setAdmins(r.admins);
        setResults(r.results);
      })
      .catch((e) => setError(message(e)));
  useEffect(() => {
    void load("");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first load only; search runs on submit.
  }, []);
  async function setRole(m: Member, admin: boolean) {
    const who = m.displayName || "이 사용자";
    if (
      !confirm(
        admin ? `${who}님에게 관리자 권한을 줄까요?` : `${who}님의 관리자 권한을 회수할까요?`,
      )
    )
      return;
    setBusy(m.id);
    setError("");
    try {
      await communityApi("admin.role", { userId: m.id, admin });
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  }
  const row = (m: Member, isAdmin: boolean) => (
    <li key={m.id} className="admin-member">
      <span>
        <strong>{m.displayName || "이름 입력 전"}</strong>
        {m.isMe && <small>나</small>}
        {isAdmin && !m.granted && <small>기본 운영자</small>}
        <time dateTime={m.lastSeen}>
          {m.createdAt ? `${joined(m.createdAt)} 가입 · ` : ""}
          {relativeTime(m.lastSeen)} 접속
        </time>
      </span>
      {!m.isMe &&
        (isAdmin ? (
          m.granted && (
            <button
              className="text-link"
              disabled={busy === m.id}
              onClick={() => setRole(m, false)}
            >
              권한 회수
            </button>
          )
        ) : (
          <button className="btn primary" disabled={busy === m.id} onClick={() => setRole(m, true)}>
            관리자로 지정
          </button>
        ))}
    </li>
  );
  return (
    <section className="panel admin-tools">
      <div className="section-title">
        <h2>관리자 권한</h2>
      </div>
      <ul className="admin-member-list">{admins.map((m) => row(m, true))}</ul>
      <form
        className="admin-search"
        onSubmit={(e) => {
          e.preventDefault();
          void load(query);
        }}
      >
        <input
          aria-label="이름으로 찾기"
          placeholder="이름으로 찾기 (첫 로그인 때 받은 이름)"
          value={query}
          maxLength={12}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn primary">찾기</button>
      </form>
      {query && results.length === 0 && <p className="detail-muted">찾는 이름이 없어요.</p>}
      <ul className="admin-member-list">
        {results.filter((m) => !m.admin).map((m) => row(m, false))}
      </ul>
      {error && <p className="form-error">{error}</p>}
    </section>
  );
}

type RecentPost = {
  id: string;
  title: string;
  body: string;
  author: string;
  category: string;
  official: boolean;
  pinned: boolean;
  createdAt: string;
};
type RecentComment = {
  id: string;
  postId: string;
  postTitle: string;
  body: string;
  author: string;
  createdAt: string;
};

/** Recent posts and replies in one place: pin a 운영팀 notice, or remove what breaks the rules. */
export function AdminContent({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const [posts, setPosts] = useState<RecentPost[]>([]),
    [comments, setComments] = useState<RecentComment[]>([]),
    [tab, setTab] = useState<"posts" | "comments">("posts"),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const load = () =>
    communityApi<{ posts: RecentPost[]; comments: RecentComment[] }>("admin.recent", {})
      .then((r) => {
        setPosts(r.posts);
        setComments(r.comments);
      })
      .catch((e) => setError(message(e)));
  useEffect(() => {
    void load();
  }, []);
  async function run(id: string, op: string, data: Record<string, unknown>, ask?: string) {
    if (ask && !confirm(ask)) return;
    setBusy(id);
    setError("");
    try {
      await communityApi(op, data);
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="panel admin-tools">
      <div className="section-title">
        <h2>글·댓글 관리</h2>
        <button className="text-link" onClick={() => void load()}>
          새로 확인
        </button>
      </div>
      <div className="admin-tabs" role="group" aria-label="보기">
        <button aria-pressed={tab === "posts"} onClick={() => setTab("posts")}>
          최근 글 {posts.length}
        </button>
        <button aria-pressed={tab === "comments"} onClick={() => setTab("comments")}>
          최근 댓글 {comments.length}
        </button>
      </div>
      {tab === "posts" ? (
        <ul className="admin-content-list">
          {posts.map((p) => (
            <li key={p.id}>
              <button className="admin-content-open" onClick={() => onOpenPost(p.id)}>
                <span>
                  {p.official && <em className="board-badge official">운영팀</em>}
                  {p.pinned && <em className="board-badge pinned">고정</em>}
                  <strong>{p.title || p.body}</strong>
                </span>
                <small>
                  {p.author} · {relativeTime(p.createdAt)}
                </small>
              </button>
              <div className="admin-content-actions">
                <button
                  className="text-link"
                  disabled={busy === p.id}
                  onClick={() => run(p.id, "admin.post.pin", { postId: p.id, pinned: !p.pinned })}
                >
                  {p.pinned ? "고정 해제" : "맨 위 고정"}
                </button>
                <button
                  className="text-link danger"
                  disabled={busy === p.id}
                  onClick={() =>
                    run(
                      p.id,
                      "board.delete",
                      { postId: p.id },
                      "이 글을 삭제할까요? 되돌릴 수 없어요.",
                    )
                  }
                >
                  삭제
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="admin-content-list">
          {comments.map((c) => (
            <li key={c.id}>
              <button className="admin-content-open" onClick={() => onOpenPost(c.postId)}>
                <span>
                  <strong>{c.body}</strong>
                </span>
                <small>
                  {c.author} · {relativeTime(c.createdAt)} · {c.postTitle || "글"}에 단 댓글
                </small>
              </button>
              <div className="admin-content-actions">
                <button
                  className="text-link danger"
                  disabled={busy === c.id}
                  onClick={() =>
                    run(
                      c.id,
                      "board.comment.delete",
                      { postId: c.postId, commentId: c.id },
                      "이 댓글을 삭제할까요? 되돌릴 수 없어요.",
                    )
                  }
                >
                  삭제
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="detail-muted">삭제와 권한 변경은 관리 기록으로 남아요.</p>
      {error && <p className="form-error">{error}</p>}
    </section>
  );
}
