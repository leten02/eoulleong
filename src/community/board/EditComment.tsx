import { useState } from "react";
import { Check } from "lucide-react";
import Modal from "../../ui/Modal";
import { communityApi } from "../../api/community-api";
import type { BoardComment } from "../../api/community-types";
import { errorText } from "./shared";
export default function EditComment({
  comment,
  postId,
  onClose,
  onSaved,
}: {
  comment: BoardComment;
  postId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [body, setBody] = useState(comment.body),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal
      title="답글 수정"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        className="profile-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await communityApi("board.comment.update", {
              postId,
              commentId: comment.id,
              body,
            });
            onSaved();
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          답글
          <textarea
            required
            maxLength={500}
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button className="btn primary full" disabled={busy || !body.trim()}>
          수정 저장
          <Check size={17} />
        </button>
      </form>
    </Modal>
  );
}
