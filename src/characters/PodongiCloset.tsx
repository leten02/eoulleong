import { useState, type ReactElement } from "react";
import { Check, Dices, RotateCcw } from "lucide-react";
import Modal from "../ui/Modal";
import { CharacterPrompt } from "../ui/GuidedSheet";
import { characters, type AvatarTone } from "./characters";
import PodongiFigure from "./PodongiFigure";
import {
  lookOptions,
  normalizeLook,
  plainLook,
  randomLook,
  type LookPart,
  type PodongiLook,
} from "./look";

type Tab = "tone" | LookPart;
const tabs: { id: Tab; label: string }[] = [
  { id: "tone", label: "색" },
  { id: "face", label: "표정" },
  { id: "hat", label: "모자" },
  { id: "glasses", label: "안경" },
  { id: "top", label: "옷" },
  { id: "neck", label: "소품" },
  { id: "shoes", label: "신발" },
];
const prompts: Record<Tab, string> = {
  tone: "오늘은 무슨 색 포동이?",
  face: "어떤 표정 지을까?",
  hat: "머리에 뭐 쓸까?",
  glasses: "안경 하나 써 볼까?",
  top: "뭐 입고 나갈까?",
  neck: "목에 하나 둘러 볼까?",
  shoes: "신발도 골라 줘!",
};

// 포동이 꾸미기: the character on a stage, a row of category chips, and a grid of tiles that each show
// Podongi already wearing that choice. One button at the bottom saves it to the account.
export default function PodongiCloset({
  tone: initialTone,
  look: initialLook,
  onSave,
  onClose,
}: {
  tone: AvatarTone;
  look?: PodongiLook | null;
  onSave: (tone: AvatarTone, look: PodongiLook) => Promise<boolean>;
  onClose: () => void;
}) {
  const [tone, setTone] = useState(initialTone),
    [look, setLook] = useState(() => normalizeLook(initialLook)),
    [tab, setTab] = useState<Tab>("face"),
    [busy, setBusy] = useState(false);
  const label = tabs.find((t) => t.id === tab)!.label;
  const tile = (
    selected: boolean,
    key: string,
    name: string,
    figure: ReactElement,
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
      <span className="block size-[76px] [&_img]:size-full [&_svg]:size-full">{figure}</span>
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
          const ok = await onSave(tone, look);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <div className="guided-body">
          <CharacterPrompt text={prompts[tab]} />
          <div className="relative mt-3 grid place-items-center rounded-card bg-[#efe9f6] py-4">
            <PodongiFigure tone={tone} look={look} className="size-[200px]" />
            <div className="absolute top-3 right-3 flex gap-2">
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full bg-white text-ink shadow-sm"
                aria-label="처음 모습으로"
                onClick={() => setLook(plainLook)}
              >
                <RotateCcw size={18} />
              </button>
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full bg-white text-ink shadow-sm"
                aria-label="아무거나 입혀 보기"
                onClick={() => setLook(randomLook())}
              >
                <Dices size={19} />
              </button>
            </div>
          </div>
          <div
            className="-mx-6 mt-4 flex gap-2 overflow-x-auto px-6 pb-1"
            role="tablist"
            aria-label="꾸미기 종류"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`h-10 flex-none rounded-full px-4 text-[15px] font-semibold ${
                  tab === t.id ? "bg-ink text-white" : "bg-white text-[#5b5f68]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div
            className="mt-3 grid grid-cols-3 gap-2 min-[560px]:grid-cols-4"
            role="tabpanel"
            aria-label={label}
          >
            {tab === "tone"
              ? characters.map((c) =>
                  tile(
                    tone === c.tone,
                    c.tone,
                    c.label.replace(" 포동이", "").replace("포동이", "보라빛"),
                    <PodongiFigure tone={c.tone} look={look} />,
                    () => setTone(c.tone),
                  ),
                )
              : lookOptions[tab].map((o) =>
                  tile(
                    look[tab] === o.id,
                    o.id || "none",
                    o.label,
                    <PodongiFigure tone={tone} look={{ ...look, [tab]: o.id }} />,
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
