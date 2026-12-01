import { useEffect, useState } from "react";
import { communityApi } from "../api/community-api";
import { feedbackKinds } from "./FeedbackPage";
import "./feedback.css";

type Item = {
  id: string;
  kind: string;
  body: string;
  contact: string;
  page: string;
  author: string | null;
  signedIn: boolean;
  createdAt: string;
};
const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** The latest 100 feedback messages, newest first; the share link sits on top. */
export default function AdminFeedback() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    communityApi<{ items: Item[] }>("admin.feedback")
      .then((r) => setItems(r.items))
      .catch((e) => setError(e instanceof Error ? e.message : "불러오지 못했어요."));
  }, []);
  return (
    <section className="panel admin-feedback">
      <div className="section-title">
        <h2>받은 의견 {items ? items.length : ""}</h2>
        <a className="text-link" href="/feedback">
          의견 링크 열기
        </a>
      </div>
      <p className="detail-muted">
        공유할 링크: eoulleong.kr/feedback (로그인 없이 보낼 수 있어요)
      </p>
      {error && <p className="form-error">{error}</p>}
      {!items ? (
        !error && <p className="detail-muted">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="detail-muted">아직 받은 의견이 없어요.</p>
      ) : (
        <ul>
          {items.map((f) => (
            <li key={f.id}>
              <span className="feedback-tag">
                {feedbackKinds.find((k) => k.id === f.kind)?.label || f.kind}
              </span>
              <p>{f.body}</p>
              <small>
                {when(f.createdAt)} · {f.signedIn ? f.author || "이름 입력 전" : "로그인 안 함"}
                {f.contact && ` · 연락처 ${f.contact}`}
                {f.page && ` · ${f.page}`}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
