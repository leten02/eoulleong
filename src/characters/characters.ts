export type AvatarTone = "grape" | "apricot" | "sage";
import type { CharacterAccessory } from "./persona";

export const characters: readonly { tone: AvatarTone; label: string; image: string }[] = [
  { tone: "grape", label: "포동이", image: "/characters/eoulleong.png" },
  { tone: "apricot", label: "살구빛 포동이", image: "/characters/apricot.png" },
  { tone: "sage", label: "연두빛 포동이", image: "/characters/sage.png" },
];
export function characterImage(tone: AvatarTone = "grape") {
  return characters.find((c) => c.tone === tone)?.image || characters[0].image;
}
export const accessoryOptions: readonly { id: CharacterAccessory; label: string }[] = [
  { id: "wave", label: "가볍게 인사" },
  { id: "meal", label: "밥 한 끼" },
  { id: "book", label: "책 한 권" },
  { id: "walk", label: "산책 가방" },
];
