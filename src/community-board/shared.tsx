import { Heart, MessageCircle, MoreHorizontal, Share2 } from "lucide-react";
import type { BoardPost, YouthPolicy } from "../community-types";
export const labels = {
  story: "동네 이야기",
  wish: "같이 주문하고 싶어요",
  policy: "청년 정책",
};
export const emptyPolicy: YouthPolicy = {
  eligibility: "",
  sourceUrl: "",
  applyUrl: "",
  deadline: "",
  contact: "",
};
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "다시 시도해 주세요.";
export function when(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}
function expired(policy: YouthPolicy) {
  return (
    !!policy.deadline &&
    policy.deadline <
      new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
  );
}
export function PolicyInfo({
  policy,
  compact = false,
}: {
  policy: YouthPolicy;
  compact?: boolean;
}) {
  return (
    <div className="board-policy-info">
      <span className={expired(policy) ? "policy-ended" : "policy-deadline"}>
        {policy.deadline
          ? (expired(policy) ? "신청 마감 · " : "신청 기한 · ") +
            policy.deadline
          : "신청 일정은 공식 공고에서 확인"}
      </span>
      <p>
        <strong>대상</strong> {policy.eligibility}
      </p>
      {!compact && (
        <>
          <a href={policy.sourceUrl} target="_blank" rel="noopener noreferrer">
            공식 공고 확인 ↗
          </a>
          {policy.applyUrl && (
            <a href={policy.applyUrl} target="_blank" rel="noopener noreferrer">
              신청 안내 바로가기 ↗
            </a>
          )}
          {policy.contact && (
            <p>
              <strong>문의</strong> {policy.contact}
            </p>
          )}
        </>
      )}
    </div>
  );
}
export function PostActions({
  post,
  busy,
  onLike,
  onOpen,
  onShare,
}: {
  post: BoardPost;
  busy: boolean;
  onLike: () => void;
  onOpen: () => void;
  onShare: () => void;
}) {
  return (
    <div className="board-post-actions">
      <button
        type="button"
        disabled={busy}
        aria-pressed={post.liked}
        aria-label={post.liked ? "좋아요 취소" : "좋아요"}
        onClick={onLike}
      >
        <Heart size={20} fill={post.liked ? "currentColor" : "none"} />
        <span>{post.likes || ""}</span>
      </button>
      <button
        type="button"
        aria-label={`답글 ${post.commentCount}개 보기`}
        onClick={onOpen}
      >
        <MessageCircle size={20} />
        <span>{post.commentCount || ""}</span>
      </button>
      <button type="button" aria-label="글 링크 공유" onClick={onShare}>
        <Share2 size={19} />
      </button>
    </div>
  );
}
export function Manage({
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return canEdit || canDelete ? (
    <details className="board-manage">
      <summary aria-label="글 관리">
        <MoreHorizontal size={20} />
      </summary>
      <div>
        {canEdit && <button onClick={onEdit}>수정</button>}
        {canDelete && <button onClick={onDelete}>삭제</button>}
      </div>
    </details>
  ) : null;
}
function shareLink(id: string) {
  return location.origin + location.pathname + "#community/" + id;
}
export async function copyPost(
  id: string,
  onFallback: (link: string) => void,
  onNotice: () => void,
) {
  const link = shareLink(id);
  try {
    await navigator.clipboard.writeText(link);
    onNotice();
  } catch {
    onFallback(link);
  }
}
