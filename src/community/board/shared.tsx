import { gatheringImage } from "../../meetings/planning";
import { Heart, MessageCircle, MoreHorizontal, Share2 } from "lucide-react";
import type { BoardPost, YouthPolicy } from "../../api/community-types";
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
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "다시 시도해 주세요.");
// Recent posts read as "방금 · 5분 전 · 3시간 전 · 어제"; older ones show the date (with the year only if it differs).
export function when(value: string, now = Date.now()) {
  const t = Date.parse(value),
    diff = Math.max(0, now - t),
    minute = 60000;
  if (diff < minute) return "방금";
  if (diff < 60 * minute) return `${Math.floor(diff / minute)}분 전`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))}시간 전`;
  if (diff < 48 * 60 * minute) return "어제";
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat("ko-KR", {
    ...(sameYear ? {} : { year: "numeric" }),
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  }).format(new Date(t));
}
function expired(policy: YouthPolicy) {
  return (
    !!policy.deadline &&
    policy.deadline < new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
  );
}
// Okcheon County press photos under KOGL type 4 (credit, non-commercial, no changes):
// resized only, shown uncropped, and credited to the original release.
const policyCovers = {
  "youth-center": {
    alt: "옥천 청년센터 '청년이랑' 개소식에 모인 사람들",
    release: "쉼과 도전이 공존하는 청년공간, ‘청년이랑’ 문을 열다",
    no: 175336,
    width: 960,
    height: 720,
  },
  jobs: {
    alt: "옥천군 일자리센터 구인·구직 만남의 날 상담 모습",
    release: "옥천군 일자리센터, 제7회 구인·구직 만남의 날 개최",
    no: 175679,
    width: 960,
    height: 720,
  },
  rent: {
    alt: "옥천군청 청사",
    release: "옥천군, 청년 전세 대출금 이자지원·청년 월세 지원사업 본격 시행",
    no: 148024,
    width: 960,
    height: 539,
  },
};
const releaseUrl = (no: number) =>
  `https://www.oc.go.kr/www/selectBbsNttView.do?key=252&bbsNo=44&nttNo=${no}`;
export function PolicyInfo({
  policy,
  compact = false,
}: {
  policy: YouthPolicy;
  compact?: boolean;
}) {
  return (
    <div className="board-policy-info">
      {policy.cover && Object.hasOwn(policyCovers, policy.cover) && (
        <figure className="board-policy-cover">
          <img
            src={`/policy/${policy.cover}.jpg`}
            alt={policyCovers[policy.cover].alt}
            width={policyCovers[policy.cover].width}
            height={policyCovers[policy.cover].height}
            loading="lazy"
          />
          <figcaption>
            <span>사진: 옥천군청 보도자료 · 공공누리 제4유형</span>
            <a
              href={releaseUrl(policyCovers[policy.cover].no)}
              target="_blank"
              rel="noopener noreferrer"
            >
              「{policyCovers[policy.cover].release}」
            </a>
          </figcaption>
        </figure>
      )}
      <span className={expired(policy) ? "policy-ended" : "policy-deadline"}>
        {policy.deadline
          ? (expired(policy) ? "신청 마감 · " : "신청 기한 · ") + policy.deadline
          : "이용·신청 일정은 공식 안내에서 확인"}
      </span>
      <p>
        <strong>대상</strong> {policy.eligibility}
      </p>
      {!compact && (
        <>
          <a href={policy.sourceUrl} target="_blank" rel="noopener noreferrer">
            옥천군 공식 안내 ↗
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
      <button type="button" aria-label={`답글 ${post.commentCount}개 보기`} onClick={onOpen}>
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
  onReport,
}: {
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReport?: () => void;
}) {
  const report = !canEdit && onReport;
  return canEdit || canDelete || report ? (
    <details className="board-manage">
      <summary aria-label="글 관리">
        <MoreHorizontal size={20} />
      </summary>
      <div>
        {canEdit && <button onClick={onEdit}>수정</button>}
        {canDelete && <button onClick={onDelete}>삭제</button>}
        {report && (
          <button
            onClick={(e) => {
              (e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute(
                "open",
              );
              onReport!();
            }}
          >
            신고
          </button>
        )}
      </div>
    </details>
  ) : null;
}
// /p/<id> carries a link preview for messengers and then opens the post in the app.
function shareLink(id: string) {
  return location.origin + "/p/" + id;
}
export async function copyPost(
  id: string,
  onFallback: (link: string) => void,
  onNotice: () => void,
  title = "",
) {
  const link = shareLink(id);
  // Phones get the system share sheet (KakaoTalk, messages); computers copy the link.
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: title || "어울렁더울렁", url: link });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    onNotice();
  } catch {
    onFallback(link);
  }
}

// Policy dates always show the full date with the year.
export function fullDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}

// A post's photo and the meeting it reviews, shown under the text.
export function PostMedia({ post }: { post: BoardPost }) {
  if (!post.image && !post.recap) return null;
  return (
    <div className="post-media">
      {post.image && (
        <img
          className="post-photo"
          src={post.image.url}
          alt=""
          loading="lazy"
          width={post.image.width || undefined}
          height={post.image.height || undefined}
        />
      )}
      {post.recap && (
        <span className="post-recap">
          <img
            src={gatheringImage({ activity: post.recap.activity } as Parameters<
              typeof gatheringImage
            >[0])}
            alt=""
          />
          <span>
            <small>함께한 모임 · {post.recap.count}명</small>
            <strong>{post.recap.title}</strong>
            <em>
              {post.recap.date.slice(5).replace("-", "월 ")}일 · {post.recap.place}
            </em>
          </span>
        </span>
      )}
    </div>
  );
}
