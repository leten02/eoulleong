import type { BoardPost } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import { HomeFeedState } from "./HomeNeighborhood";

export default function HomeStories({
  posts,
  loading,
  error,
  onRetry,
  onPost,
  onMore,
}: {
  posts: BoardPost[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onPost: (id: string) => void;
  onMore: () => void;
}) {
  return (
    <section className="home-stories" aria-labelledby="home-stories-title">
      <div className="home-block-heading">
        <h2 id="home-stories-title">동네 이야기와 모임 후기</h2>
        <button type="button" className="text-link" onClick={onMore}>
          커뮤니티 글 보기 ↗
        </button>
      </div>
      <HomeFeedState
        loading={loading && !posts.length}
        error={error}
        empty={!posts.length}
        onRetry={onRetry}
      />
      <div className="home-story-list">
        {posts.map((post) => (
          <button
            key={post.id}
            type="button"
            className="home-story"
            onClick={() => onPost(post.id)}
          >
            <span className="home-story-avatar" aria-hidden="true">
              <FriendAvatar tone={post.author.avatar} look={post.author.look} />
            </span>
            <span className="home-story-copy">
              <small>
                {post.author.name} ·{" "}
                {post.recap ? "모임 후기" : post.category === "wish" ? "같이 주문" : "동네 이야기"}
              </small>
              <strong>{post.title || post.body.split("\n")[0]}</strong>
              {!!post.title && <span>{post.body}</span>}
              <em>{post.commentCount > 0 ? `답글 ${post.commentCount}개` : "이야기 나누기"} →</em>
            </span>
            {post.image && (
              <img
                className="home-story-photo"
                src={post.image.url}
                alt="게시글 사진"
                loading="lazy"
              />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
