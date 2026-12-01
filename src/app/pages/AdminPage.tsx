import { AdminReports } from "../../safety/Safety";
import AdminStats from "./AdminStats";
import { AdminContent, AdminMembers } from "./AdminTools";
import AdminTrends from "./AdminTrends";
import AdminFeedback from "../../feedback/AdminFeedback";
import "./admin-tools.css";
import { useApp } from "../useAppState";
import { Empty, ReviewCard } from "../AppParts";
export default function AdminPage() {
  const { page, busy, queue, me, refreshQueue, go, perform } = useApp();
  return (
    <>
      {page === "admin" &&
        (me?.role === "admin" ? (
          <>
            <AdminTrends />
            <AdminFeedback />
            <AdminStats />
            <AdminReports />
            <AdminContent onOpenPost={(id) => go("community", id)} />
            <AdminMembers />
            <section className="panel live-review">
              <div className="section-title">
                <h1>참여자 확인</h1>
                <button className="text-link" onClick={() => void refreshQueue()}>
                  새로 확인
                </button>
              </div>
              <p>실제로 확인한 내용과 방법을 기록해 주세요. 처리 내용은 기록으로 남아요.</p>
              {queue.length ? (
                queue.map((request) => (
                  <ReviewCard
                    key={request.id}
                    request={request}
                    busy={busy}
                    onReview={async (decision, note) => {
                      const ok = await perform("verification.review", {
                        userId: request.id,
                        decision,
                        note,
                      });
                      if (ok) void refreshQueue();
                    }}
                  />
                ))
              ) : (
                <p>검토를 기다리는 요청이 없어요.</p>
              )}
            </section>
          </>
        ) : (
          <Empty
            title="운영자만 볼 수 있는 화면이에요"
            body="참여한 모임은 내 어울렁에서 확인해 주세요."
            action="내 어울렁 보기"
            onClick={() => go("evening")}
          />
        ))}
    </>
  );
}
