import PostEditor from "../../community/board/PostEditor";
import OrderDetails from "../../orders/OrderGuidedDetails";
import ReserveOrderForm from "../../orders/OrderReserveFlow";
import OrderProposalChat from "../../orders/OrderProposalChat";
import { type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import MeetingReflection from "../../meetings/MeetingReflection";
import DisabledHint from "../../ui/DisabledHint";
import Modal from "../../ui/Modal";
import { KakaoAccount } from "../../api/Kakao";
import { FriendAvatar } from "../../characters/FriendAvatar";
import { LiveParticipation, EditReturnPlan } from "../../meetings/MeetingForms";
import ProposalChat from "../../community/greetings/ProposalChat";
import MeetingGuidedDetails from "../../meetings/MeetingGuidedDetails";
import OfficialProgramDetails from "../../meetings/OfficialProgramDetails";
import OfficialProgramActions from "../../meetings/OfficialProgramActions";
import { NotificationInbox } from "../../notifications/Notifications";
import { ReportSheet, MemberActions, BlockedList } from "../../safety/Safety";
import DropPointForm from "../../meetings/DropPointForm";
import type { ParticipationRecord } from "../../api/community-types";
import { useApp } from "../useAppState";
import { EditPersona } from "../AppParts";
export default function AppModals() {
  const {
    selected,
    boot,
    setBoot,
    error,
    busy,
    setNotice,
    modal,
    setModal,
    detail,
    orderKind,
    recapEvent,
    reflectionEvent,
    showInbox,
    setShowInbox,
    setReadAll,
    reportTarget,
    setReportTarget,
    memberAction,
    setMemberAction,
    showBlocked,
    setShowBlocked,
    workplace,
    setWorkplace,
    me,
    refreshRoom,
    go,
    openRoom,
    begin,
    beforeLogin,
    perform,
    join,
    detailEntry,
    roomData,
    config,
  } = useApp();
  return (
    <>
      {showInbox && (
        <NotificationInbox onClose={() => setShowInbox(false)} onRead={() => setReadAll(true)} />
      )}
      {reportTarget && (
        <ReportSheet
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onDone={(message) => {
            setReportTarget(null);
            setNotice(message);
          }}
        />
      )}
      {memberAction && (
        <MemberActions
          member={memberAction}
          onClose={() => setMemberAction(null)}
          onDone={(message) => {
            setMemberAction(null);
            setNotice(message);
            if (selected) void refreshRoom(selected, true);
          }}
        />
      )}
      {showBlocked && (
        <BlockedList
          onClose={() => {
            setShowBlocked(false);
            if (selected) void refreshRoom(selected, true);
          }}
        />
      )}
      {modal === "recap" && me && recapEvent && (
        <PostEditor
          key={recapEvent.id}
          user={me}
          category="story"
          initial={null}
          recap={recapEvent}
          onClose={() => setModal(null)}
          onSaved={(id) => {
            try {
              sessionStorage.setItem("eoulleong-community-view-v2", "feed");
            } catch {}
            go("community", id);
          }}
        />
      )}
      {modal === "reflection" &&
        reflectionEvent &&
        boot?.participationRecords?.find((r) => r.gatheringId === reflectionEvent.id) && (
          <Modal
            title="이번 어울렁, 어땠어요?"
            onClose={() => {
              if (!busy) setModal(null);
            }}
          >
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <MeetingReflection
              key={reflectionEvent.id}
              event={reflectionEvent}
              record={boot.participationRecords.find((r) => r.gatheringId === reflectionEvent.id)!}
              busy={busy}
              onSave={async (feeling) => {
                const result = await perform<{ participationRecord: ParticipationRecord }>(
                  "reflection.set",
                  { gatheringId: reflectionEvent.id, feeling },
                );
                if (result) {
                  setBoot((previous) =>
                    previous
                      ? {
                          ...previous,
                          participationRecords: previous.participationRecords.map((r) =>
                            r.gatheringId === reflectionEvent.id ? result.participationRecord : r,
                          ),
                        }
                      : previous,
                  );
                  setModal(null);
                  setNotice(feeling ? "그날의 느낌을 저장했어요." : "기록을 지웠어요.");
                }
              }}
            />
          </Modal>
        )}
      {modal === "orderCreate" && me && (
        <Modal
          variant="guided"
          title="함께 주문 열기"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {boot?.ordersEnabled ? (
            <OrderProposalChat
              kind={orderKind}
              user={me}
              busy={busy}
              mapsKey={config.mapsKey}
              onSubmit={async (data) => {
                const result = await perform<{ id: string }>("order.create", data);
                if (!result) return false;
                openRoom(result.id);
                setNotice("제안을 열었어요. 내 주문은 수량 신청에서 따로 추가해요.");
                return true;
              }}
            />
          ) : (
            <p>주문 신청 기능을 준비하고 있어요. 아직 제안을 저장할 수 없어요.</p>
          )}
        </Modal>
      )}
      {modal === "orderDetails" && detail?.order && (
        <Modal
          variant="guided"
          className="meeting-sheet order-sheet"
          title="함께 주문"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <OrderDetails
            event={detail}
            busy={busy}
            enabled={!!boot?.ordersEnabled}
            isHost={!!detail.order.isHost}
            onReserve={() => begin("join", detail)}
            onRoom={() => openRoom(detail.id)}
            onWithdraw={async () => {
              const result = await perform("order.withdraw", { gatheringId: detail.id });
              if (result) {
                setModal(null);
                setNotice("내 수량 신청을 취소했어요.");
              }
            }}
            onConfirm={async () => {
              const result = await perform("order.confirm", {
                gatheringId: detail.id,
                supplierAgreed: true,
              });
              if (result) {
                setModal(null);
                setNotice("진행을 확정했어요. 대화에 이용 안내를 남겨 주세요.");
              }
            }}
          />
        </Modal>
      )}
      {modal === "drop" && me && (
        <Modal
          variant="guided"
          title="내릴 곳"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          <div className="guided-body">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <DropPointForm
              mapsKey={config.mapsKey}
              value={me.dropPoint}
              busy={busy}
              onSave={async (data) => {
                const ok = await perform("drop.set", { ...data, consent: true });
                if (ok) {
                  setModal(null);
                  setNotice("내릴 곳을 저장했어요. 운전자에게는 지도 핀으로만 보여요.");
                }
                return !!ok;
              }}
              onClear={async () => {
                const ok = await perform("drop.clear", {});
                if (ok) {
                  setModal(null);
                  setNotice("저장한 내릴 곳을 지웠어요.");
                }
                return !!ok;
              }}
            />
          </div>
        </Modal>
      )}
      {modal === "orderReserve" && detail?.order && me && (
        <Modal
          variant="guided"
          className="meeting-sheet order-reserve-sheet"
          title="수량 신청"
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <ReserveOrderForm
            event={detail}
            user={me}
            busy={busy}
            onSubmit={async (quantity, persona, note, items) => {
              const result = await perform<{ id: string }>("order.reserve", {
                gatheringId: detail.id,
                quantity,
                items,
                note,
                persona,
                plan: { mode: "self", area: "", time: "", gender: "", sameGender: false, seats: 0 },
              });
              if (!result) return false;
              openRoom(result.id);
              setNotice("수량을 신청했어요. 진행 상태는 대기실에서 확인해요.");
              return true;
            }}
          />
        </Modal>
      )}
      {modal === "login" && (
        <Modal title="참여할 때, 카카오로 간단히" onClose={() => setModal(null)}>
          <div className="participation-login-art">
            <FriendAvatar />
          </div>
          <p className="participation-login-copy">모임 참여와 대화가 내 계정에 저장돼요.</p>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <KakaoAccount config={config} user={null} onBeforeLogin={beforeLogin} />
        </Modal>
      )}
      {modal === "officialDetails" && detail?.external && (
        <Modal
          className="meeting-sheet official-sheet"
          title="공식 모집"
          onClose={() => setModal(null)}
          footer={<OfficialProgramActions event={detail} />}
        >
          <OfficialProgramDetails event={detail} />
        </Modal>
      )}
      {modal === "details" && detail && (
        <Modal
          variant="guided"
          className="meeting-sheet"
          title="모임 살펴보기"
          onClose={() => setModal(null)}
        >
          <MeetingGuidedDetails
            event={detail}
            mapsKey={config.mapsKey}
            entry={detailEntry}
            onJoin={() => begin("join", detail)}
            user={me || null}
          />
        </Modal>
      )}
      {modal === "join" && detail && me && (
        <Modal
          variant="guided"
          className="meeting-sheet meeting-join-sheet"
          title="참여하기"
          onBack={() => {
            if (!busy) setModal("details");
          }}
          onClose={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <LiveParticipation event={detail} user={me} busy={busy} onSubmit={join} />
        </Modal>
      )}
      {modal === "create" && me && boot?.greetingEnabled && (
        <ProposalChat
          user={me}
          onClose={() => setModal(null)}
          onSaved={(id) => go("community", id)}
        />
      )}
      {modal === "persona" && roomData && (
        <Modal title="이번 어울렁의 나" onClose={() => setModal(null)}>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <EditPersona
            room={roomData}
            busy={busy}
            onSave={async (persona, card) => {
              const ok = await perform("persona.update", { gatheringId: selected, persona, card });
              if (ok) setModal(null);
              return !!ok;
            }}
          />
        </Modal>
      )}
      {modal === "plan" && roomData && (
        <Modal title="돌아가는 길" onClose={() => setModal(null)}>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <EditReturnPlan
            knownGender={me?.gender || ""}
            event={roomData.event}
            initial={roomData.me.plan}
            busy={busy}
            onSave={async (plan) => {
              const ok = await perform("plan.update", { gatheringId: selected, plan });
              if (ok) {
                setModal(null);
                setNotice("귀가 조건을 저장했어요. 기존 제안과 수락은 다시 확인해요.");
              }
              return !!ok;
            }}
          />
        </Modal>
      )}
      {modal === "verify" && me && (
        <Modal title="운영자 확인 요청" onClose={() => setModal(null)}>
          <form
            className="profile-form"
            onSubmit={async (e: FormEvent) => {
              e.preventDefault();
              const ok = await perform("verification.request", { workplace });
              if (ok) {
                setModal(null);
                setNotice("확인 요청을 보냈어요. 운영자의 검토를 기다려 주세요.");
              }
            }}
          >
            <p>
              함께 귀가하기 전 운영자가 참여 정보를 확인해요. 근무처는 다른 참여자에게 보이지
              않아요.
            </p>
            <label>
              근무처
              <input
                name="workplace"
                required
                minLength={2}
                maxLength={80}
                placeholder="예: 옥천군청, ○○병원"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
              />
            </label>
            {error && (
              <p className="form-error" tabIndex={-1} role="alert">
                {error}
              </p>
            )}
            <DisabledHint
              reason={!busy && workplace.trim().length < 2 && "근무처를 두 글자 이상 적어 주세요."}
            />
            <button className="btn primary full" disabled={busy || workplace.trim().length < 2}>
              확인 요청하기
              <ShieldCheck size={16} />
            </button>
          </form>
        </Modal>
      )}
      {(modal === "leave" || modal === "cancelEvent") && roomData && (
        <Modal
          title={modal === "cancelEvent" ? "어울렁을 취소할까요?" : "이번 참여를 취소할까요?"}
          onClose={() => setModal(null)}
        >
          <p className="modal-description">
            {modal === "cancelEvent"
              ? "모든 참여자에게 취소가 반영되고 귀가 제안도 취소돼요."
              : "내 귀가 제안과 연결도 함께 취소돼요."}
          </p>
          {error && (
            <p className="form-error" tabIndex={-1} role="alert">
              {error}
            </p>
          )}
          <div className="button-row">
            <button className="btn outlined" onClick={() => setModal(null)}>
              유지하기
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={async () => {
                if (
                  await perform(modal === "cancelEvent" ? "event.cancel" : "event.leave", {
                    gatheringId: roomData.event.id,
                  })
                ) {
                  go("today");
                  setNotice("취소했어요.");
                }
              }}
            >
              취소하기
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
