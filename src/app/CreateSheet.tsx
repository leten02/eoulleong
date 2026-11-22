import { useState } from "react";
import { Plus } from "lucide-react";
import Modal from "../ui/Modal";
import { GrapeArt, BasketArt } from "../ui/Illustrations";

// One place to start something together: a floating "+ 만들기" with two illustrated choices (stories are written in 커뮤니티).
export default function CreateSheet({
  onMeet,
  onOrder,
}: {
  onMeet: () => void;
  onOrder: () => void;
}) {
  const [open, setOpen] = useState(false);
  const pick = (action: () => void) => () => {
    setOpen(false);
    requestAnimationFrame(action);
  };
  const choices = [
    {
      Art: GrapeArt,
      title: "모임 열기",
      body: "밥 한 끼, 보드게임, 산책. 포동이랑 정해요",
      action: onMeet,
    },
    {
      Art: BasketArt,
      title: "함께 주문 열기",
      body: "혼자 시키기엔 많은 걸 나눠 받아요",
      action: onOrder,
    },
  ];
  return (
    <>
      <button type="button" className="create-fab" onClick={() => setOpen(true)}>
        <Plus size={22} />
        만들기
      </button>
      {open && (
        <Modal title="무엇을 만들까요?" onClose={() => setOpen(false)}>
          <div className="create-choices">
            {choices.map(({ Art, title, body, action }) => (
              <button key={title} type="button" onClick={pick(action)}>
                <span className="create-art">
                  <Art size={44} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{body}</small>
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
