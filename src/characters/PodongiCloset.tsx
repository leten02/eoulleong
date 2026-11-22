import { useState, type ReactElement } from "react";
import { Check, Dices, RotateCcw } from "lucide-react";
import Modal from "../ui/Modal";
import { accessoryOptions, characters, type AvatarTone } from "./characters";
import { FriendAvatar } from "./FriendAvatar";
import type { CharacterAccessory } from "./persona";
import {
  lookOptions,
  normalizeLook,
  plainLook,
  randomLook,
  type LookPart,
  type PodongiLook,
} from "./look";

type Tab = "tone" | LookPart | "hand";
const tabs: { id: Tab; label: string }[] = [
  { id: "tone", label: "색" },
  { id: "face", label: "표정" },
  { id: "hat", label: "모자" },
  { id: "glasses", label: "안경" },
  { id: "top", label: "옷" },
  { id: "neck", label: "목" },
  { id: "hand", label: "손" },
  { id: "shoes", label: "신발" },
];
const prompts: Record<Tab, string> = {
  tone: "오늘은 무슨 색 포동이?",
  face: "어떤 표정 지을까?",
  hat: "머리에 뭐 쓸까?",
  glasses: "안경 하나 써 볼까?",
  top: "뭐 입고 나갈까?",
  neck: "목에 하나 둘러 볼까?",
  hand: "손에 뭐 들고 갈까?",
  shoes: "신발도 골라 줘!",
};
const handLabels: Record<CharacterAccessory, string> = {
  wave: "빈손",
  meal: "밥 한 끼",
  book: "책 한 권",
  walk: "산책 가방",
  staff: "운영팀",
};

// 포동이 꾸미기: the character stays on a stage at the top while the tiles below scroll; each tile shows
// Podongi already wearing that choice. One button at the bottom saves it to the account.
export default function PodongiCloset({
  tone: initialTone,
  look: initialLook,
  accessory: initialAccessory = "wave",
  onSave,
  onClose,
}: {
  tone: AvatarTone;
  look?: PodongiLook | null;
  accessory?: CharacterAccessory;
  onSave: (tone: AvatarTone, look: PodongiLook, accessory: CharacterAccessory) => Promise<boolean>;
  onClose: () => void;
}) {
  const [tone, setTone] = useState(initialTone),
    [look, setLook] = useState(() => normalizeLook(initialLook)),
    [hand, setHand] = useState<CharacterAccessory>(
      initialAccessory === "staff" ? "wave" : initialAccessory,
    ),
    [tab, setTab] = useState<Tab>("face"),
    [busy, setBusy] = useState(false);
  const label = tabs.find((t) => t.id === tab)!.label;
  const figure = (t: AvatarTone, l: PodongiLook, a: CharacterAccessory = hand) => (
    <FriendAvatar tone={t} look={{ ...l, tone: t }} accessory={a} />
  );
  const tile = (
    selected: boolean,
    key: string,
    name: string,
    art: ReactElement,
    pick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      aria-pressed={selected}
      onClick={pick}
      className={`closet-tile relative flex flex-col items-center gap-1 rounded-[18px] border-2 bg-white px-1 pt-2 pb-2.5 ${
        selected ? "border-primary" : "border-transparent"
      }`}
    >
      <span className="block size-[76px] [&>.friend-avatar]:size-full">{art}</span>
      <span className="text-[13px] font-semibold text-ink">{name}</span>
      {selected && (
        <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-white">
          <Check size={13} strokeWidth={3} />
        </span>
      )}
    </button>
  );
  return (
    <Modal title="포동이 꾸미기" variant="guided" onClose={onClose}>
      <form
        className="guided-flow podongi-closet"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await onSave(tone, look, hand);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <div className="guided-body px-0! pt-0!">
          {/* The stage stays put while the tiles scroll, so every pick shows right away. */}
          <div className="sticky top-0 z-10 bg-[#f5f6f5] px-6 pt-1 pb-3">
            <div className="relative grid place-items-center rounded-card bg-[#efe9f6] pt-12 pb-3">
              <p className="absolute top-3 left-3 m-0 rounded-full bg-white px-3.5 py-1.5 font-hand text-[17px] text-ink shadow-sm">
                {prompts[tab]}
              </p>
              <span className="block size-[150px] min-[560px]:size-[190px] [&>.friend-avatar]:size-full">
                {figure(tone, look)}
              </span>
              <div className="absolute top-2.5 right-2.5 flex gap-2">
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-full bg-white text-ink shadow-sm"
                  aria-label="처음 모습으로"
                  onClick={() => {
                    setLook(plainLook);
                    setHand("wave");
                  }}
                >
                  <RotateCcw size={17} />
                </button>
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-full bg-white text-ink shadow-sm"
                  aria-label="아무거나 입혀 보기"
                  onClick={() => setLook(randomLook())}
                >
                  <Dices size={18} />
                </button>
              </div>
            </div>
            <div
              className="mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="꾸미기 종류"
            >
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={(e) => {
                    setTab(t.id);
                    // Bring a chip that sits past the edge (손, 신발) fully into view.
                    e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
                  }}
                  className={`h-10 flex-none rounded-full px-4 text-[15px] font-semibold ${
                    tab === t.id ? "bg-ink text-white" : "bg-white text-[#5b5f68]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div
            className="grid grid-cols-3 gap-2 px-6 min-[560px]:grid-cols-4"
            role="tabpanel"
            aria-label={label}
          >
            {tab === "tone"
              ? characters.map((c) =>
                  tile(
                    tone === c.tone,
                    c.tone,
                    { grape: "보라빛", apricot: "살구빛", sage: "연두빛" }[c.tone],
                    figure(c.tone, look),
                    () => setTone(c.tone),
                  ),
                )
              : tab === "hand"
                ? accessoryOptions.map((o) =>
                    tile(hand === o.id, o.id, handLabels[o.id], figure(tone, look, o.id), () =>
                      setHand(o.id),
                    ),
                  )
                : lookOptions[tab].map((o) =>
                    tile(
                      look[tab] === o.id,
                      o.id || "none",
                      o.label,
                      figure(tone, { ...look, [tab]: o.id }),
                      () => setLook({ ...look, [tab]: o.id }),
                    ),
                  )}
          </div>
        </div>
        <footer className="guided-actions">
          <button className="btn primary" disabled={busy}>
            {busy ? "저장하고 있어요…" : "이 모습으로 할래요"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
