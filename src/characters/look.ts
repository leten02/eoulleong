import type { AvatarTone } from "./characters";
// 포동이 꾸미기: what a person dresses their Podongi in. Stored once per account (users.look) and
// drawn wherever that person's character shows up. Ids must match server/community-validation.mjs.

export type LookFace = "smile" | "bright" | "wink" | "surprise" | "excited" | "sleepy" | "shy";
export type LookHat = "" | "beanie" | "straw" | "cap" | "crown" | "ribbon" | "flower";
export type LookGlasses = "" | "round" | "sunglasses" | "heart";
export type LookTop = "" | "stripe" | "knit" | "hoodie" | "overalls";
export type LookNeck = "" | "scarf" | "bowtie" | "lei";
export type LookShoes = "" | "sneakers" | "boots" | "loafers";

type LookParts = {
  face: LookFace;
  hat: LookHat;
  glasses: LookGlasses;
  top: LookTop;
  neck: LookNeck;
  shoes: LookShoes;
};
// The server adds the account color ('tone') when it sends someone's look, so every place shows
// the same Podongi.
export type PodongiLook = LookParts & { tone?: AvatarTone };
export type LookPart = keyof LookParts;

export const plainLook: LookParts = {
  face: "smile",
  hat: "",
  glasses: "",
  top: "",
  neck: "",
  shoes: "",
};

export const lookOptions: { [K in LookPart]: readonly { id: LookParts[K]; label: string }[] } = {
  face: [
    { id: "smile", label: "방긋" },
    { id: "bright", label: "반짝" },
    { id: "wink", label: "찡긋" },
    { id: "surprise", label: "깜짝" },
    { id: "excited", label: "신나" },
    { id: "sleepy", label: "나른" },
    { id: "shy", label: "수줍" },
  ],
  hat: [
    { id: "", label: "없음" },
    { id: "beanie", label: "털모자" },
    { id: "straw", label: "밀짚모자" },
    { id: "cap", label: "야구모자" },
    { id: "crown", label: "왕관" },
    { id: "ribbon", label: "리본" },
    { id: "flower", label: "꽃 한 송이" },
  ],
  glasses: [
    { id: "", label: "없음" },
    { id: "round", label: "동그란 안경" },
    { id: "sunglasses", label: "선글라스" },
    { id: "heart", label: "하트 안경" },
  ],
  top: [
    { id: "", label: "없음" },
    { id: "stripe", label: "줄무늬 티" },
    { id: "knit", label: "니트" },
    { id: "hoodie", label: "후드티" },
    { id: "overalls", label: "멜빵바지" },
  ],
  neck: [
    { id: "", label: "없음" },
    { id: "scarf", label: "목도리" },
    { id: "bowtie", label: "나비넥타이" },
    { id: "lei", label: "꽃목걸이" },
  ],
  shoes: [
    { id: "", label: "없음" },
    { id: "sneakers", label: "운동화" },
    { id: "boots", label: "장화" },
    { id: "loafers", label: "구두" },
  ],
};

const has = <K extends LookPart>(part: K, value: unknown): value is LookParts[K] =>
  lookOptions[part].some((o) => o.id === value);

// Anything unknown (old clients, hand-edited data) falls back to the plain look, part by part.
export function normalizeLook(value: unknown): LookParts {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const pick = <K extends LookPart>(part: K): LookParts[K] =>
    has(part, v[part]) ? (v[part] as LookParts[K]) : plainLook[part];
  return {
    face: pick("face"),
    hat: pick("hat"),
    glasses: pick("glasses"),
    top: pick("top"),
    neck: pick("neck"),
    shoes: pick("shoes"),
  };
}

export const isPlainLook = (look?: PodongiLook | null) =>
  !look || (Object.keys(plainLook) as LookPart[]).every((k) => look[k] === plainLook[k]);
export type { LookParts };

export function randomLook(random = Math.random): LookParts {
  const pick = <K extends LookPart>(part: K) => {
    const list = lookOptions[part];
    return list[Math.floor(random() * list.length)].id as LookParts[K];
  };
  return {
    face: pick("face"),
    hat: pick("hat"),
    glasses: pick("glasses"),
    top: pick("top"),
    neck: pick("neck"),
    shoes: pick("shoes"),
  };
}
