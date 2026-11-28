import { Heart, MessageCircle, ArrowUpRight } from "lucide-react";
import type { BoardPost } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import { relativeTime } from "../lib/time";

export function HomeFeedState({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  onRetry: () => void;
}) {
  if (error)
    return (
      <div className="home-feed-state" role="alert">
        <p>{error}</p>
        <button type="button" className="text-link" onClick={onRetry}>
          다시 불러오기
        </button>
      </div>
    );
  if (loading)
    return (
      <p className="home-feed-state" role="status">
        동네 소식을 불러오고 있어요…
      </p>
    );
  return empty ? <p className="home-feed-state">아직 올라온 소식이 없어요.</p> : null;
}

export default function HomeNeighborhood({
  stories,
  news,
  loadingStories,
  loadingNews,
  storiesError,
  newsError,
  onRetry,
  onPost,
  onWrite,
}: {
  stories: BoardPost[];
  news: BoardPost[];
  loadingStories: boolean;
  loadingNews: boolean;
  storiesError: string;
  newsError: string;
  onRetry: () => void;
  onPost: (id: string) => void;
  onWrite: () => void;
}) {
  return (
    <div className="home-neighborhood">
      <section aria-labelledby="home-stories-title">
        <div className="home-section-heading">
          <div>
            <p className="home-kicker">궁금한 것도, 같이 하고 싶은 것도</p>
            <h2 id="home-stories-title">동네에서는 이런 이야기</h2>
          </div>
          <button type="button" className="text-link" onClick={onWrite}>
            ＋ 글쓰기
          </button>
        </div>
        <HomeFeedState
          loading={loadingStories && !stories.length}
          error={storiesError}
          empty={!stories.length}
          onRetry={onRetry}
        />
        <div className="home-story-list">
          {stories.map((post) => (
            <article key={post.id} className="home-story">
              <span className="home-story-avatar">
                <FriendAvatar tone={post.author.avatar} look={post.author.look} />
              </span>
              <div>
                <div className="home-story-meta">
                  <strong>{post.author.name}</strong>
                  <time dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
                  <small>
                    {post.recap
                      ? "모임 후기"
                      : post.proposal
                        ? "모임 제안"
                        : post.category === "wish"
                          ? "함께 주문"
                          : "동네 이야기"}
                  </small>
                </div>
                <button type="button" className="home-story-open" onClick={() => onPost(post.id)}>
                  {post.title && <strong>{post.title}</strong>}
                  <span>{post.body}</span>
                  {post.recap && <small>함께한 모임 · {post.recap.title}</small>}
                </button>
                <button
                  type="button"
                  className="home-story-stats"
                  onClick={() => onPost(post.id)}
                  aria-label={`좋아요 ${post.likes}개, 답글 ${post.commentCount}개 · 글 보기`}
                >
                  <Heart size={15} />
                  {post.likes}
                  <MessageCircle size={15} />
                  {post.commentCount}
                </button>
              </div>
            </article>
          ))}
        </div>
        <a className="home-more text-link" href="/community">
          동네 이야기 더 보기 ↗
        </a>
      </section>
      <section aria-labelledby="home-news-title">
        <div className="home-section-heading">
          <div>
            <p className="home-kicker">대상과 신청 조건은 공식 안내에서</p>
            <h2 id="home-news-title">놓치기 아쉬운 옥천 소식</h2>
          </div>
        </div>
        <HomeFeedState
          loading={loadingNews && !news.length}
          error={newsError}
          empty={!news.length}
          onRetry={onRetry}
        />
        <div className="home-news-list">
          {news.map((post) => (
            <article key={post.id} className="home-news-card rounded-card">
              <button type="button" className="home-news-open" onClick={() => onPost(post.id)}>
                <span className="home-news-art">
                  <FriendAvatar tone="grape" accessory="staff" />
                </span>
                <span>
                  <small>
                    {post.policy?.deadline
                      ? `${post.policy.deadline}까지 신청`
                      : "운영팀이 전하는 정책·공간 안내"}
                  </small>
                  <strong>{post.title}</strong>
                  <span>{post.policy?.eligibility}</span>
                  <em>대상·공식 원문 확인 ↗</em>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </article>
          ))}
        </div>
        <a className="home-more text-link" href="/community?view=policy">
          청년 정책 모두 보기 ↗
        </a>
      </section>
    </div>
  );
}
