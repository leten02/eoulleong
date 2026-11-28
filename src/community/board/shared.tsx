import { trackEvent } from "../../lib/analytics";
import { gatheringImage } from "../../meetings/planning";
import { Heart, MessageCircle, MoreHorizontal, Share2 } from "lucide-react";
import type { BoardPost, YouthPolicy } from "../../api/community-types";
import { koreanToday } from "../../lib/time";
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
function expired(policy: YouthPolicy) {
  return !!policy.deadline && policy.deadline < koreanToday();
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
/** Name the source so people know where the link goes (온통청년, 옥천군, or another office). */
export function sourceLabel(url: string) {
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  if (host.endsWith("youthcenter.go.kr")) return "온통청년 원문 보기";
  if (host.endsWith("oc.go.kr")) return "옥천군 공식 안내";
  return "공식 안내";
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
          : "이용·신청 일정은 원문에서 확인"}
      </span>
      <p>
        <strong>대상</strong> {policy.eligibility}
      </p>
      {!compact && (
        <>
          <a href={policy.sourceUrl} target="_blank" rel="noopener noreferrer">
            {sourceLabel(policy.sourceUrl)} ↗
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
// utm_* lets the analytics tell a shared post apart from other visits (KakaoTalk often hides the referrer).
function shareLink(id: string) {
  return location.origin + "/p/" + id + "?utm_source=share&utm_medium=link&utm_campaign=post";
}
export async function copyPost(
  id: string,
  onFallback: (link: string) => void,
  onNotice: () => void,
  title = "",
) {
  const link = shareLink(id);
  trackEvent("share", { content_type: "post" });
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

// A post's photo and the meeting it reviews, shown under the text.
export function PostMedia({ post }: { post: BoardPost }) {
  if (!post.image && !post.recap && !post.program) return null;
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
      {post.program && (
        <a className="post-recap post-program" href={`/meet/${post.program.id}`}>
          <img
            src={gatheringImage({ activity: "같이 저녁 먹기" } as Parameters<
              typeof gatheringImage
            >[0])}
            alt=""
          />
          <span>
            <small>
              운영 {post.program.publisher}
              {post.program.companions > 0 && ` · 같이 가요 ${post.program.companions}명`}
            </small>
            <strong>{post.program.title}</strong>
            <em>
              {post.program.date.slice(5).replace("-", "월 ")}일 {post.program.start} ·{" "}
              {post.program.place}
            </em>
          </span>
        </a>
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
