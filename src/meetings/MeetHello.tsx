import { useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import Modal from "../ui/Modal";
import { FriendAvatar } from "../characters/FriendAvatar";
import { type Gathering } from "./planning";
import type { ParticipationPersona } from "../characters/persona";
import type { AvatarTone } from "../characters/characters";
import type { PodongiLook } from "../characters/look";
import { dateText } from "../lib/time";

export default function MeetHello({
  persona,
  nickname,
  event,
  look,
  tone = "grape",
}: {
  persona?: ParticipationPersona;
  nickname: string;
  event: Gathering;
  tone?: AvatarTone;
  look?: PodongiLook | null;
}) {
  const [open, setOpen] = useState(false);
  const name = persona?.name || nickname;
  return (
    <>
      <button className="hello-launcher" onClick={() => setOpen(true)}>
        <FriendAvatar tone={persona?.avatar || tone} accessory={persona?.accessory} look={look} />
        <span>
          <strong>현장에서 인사하기</strong>
          <small>{name}</small>
        </span>
        <ArrowUpRight size={20} />
      </button>
      {open && (
        <Modal title="현장에서 인사하기" variant="greeting" onClose={() => setOpen(false)}>
          <section className="meeting-hello" aria-label={`${name}의 인사 화면`}>
            <div className="hello-name">
              <p>안녕하세요,</p>
              <h3>
                {name}
                <span>입니다.</span>
              </h3>
            </div>
            <div className="hello-character">
              <FriendAvatar
                tone={persona?.avatar || tone}
                accessory={persona?.accessory}
                look={look}
                className="character-arrive"
              />
            </div>
            <div className="hello-meeting">
              <strong>{event.title}</strong>
              <span>
                {"order" in event &&
                (event as { order?: { scheduleTbd?: boolean } | null }).order?.scheduleTbd
                  ? "날짜 미정"
                  : `${dateText(event.date)} · ${event.start}`}
              </span>
              <span>
                <MapPin size={16} />
                {event.meetingPoint}
              </span>
            </div>
          </section>
        </Modal>
      )}
    </>
  );
}
