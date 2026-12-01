import type { AvatarTone } from "./characters";
export type CharacterAccessory = "wave" | "meal" | "book" | "walk" | "staff";
export type ParticipationPersona = {
  name: string;
  avatar: AvatarTone;
  nameMode: "nickname" | "name";
  mood: string;
  accessory?: CharacterAccessory;
};
export const emptyPersona = (): ParticipationPersona => ({
  name: "",
  avatar: "grape",
  nameMode: "nickname",
  mood: "",
  accessory: "wave",
});
/** The persona a new join form starts from: the last one used, else the account name. */
export function startingPersona(user: {
  lastPersona?: ParticipationPersona | null;
  displayName?: string | null;
}): ParticipationPersona {
  const last = user.lastPersona;
  // A persona that used the account name follows it when the name is changed later.
  if (last?.name && last.nameMode === "name" && user.displayName)
    return { ...last, name: user.displayName };
  if (last?.name) return last;
  const base = last || emptyPersona();
  return user.displayName ? { ...base, name: user.displayName, nameMode: "name" } : base;
}
export const moods = ["편하게 이야기할래요", "조용히 듣고 싶어요", "새로운 걸 해볼래요"];
export function normalizePersona(persona: ParticipationPersona): ParticipationPersona {
  return {
    name: persona.name.trim().slice(0, 12),
    avatar: ["grape", "apricot", "sage"].includes(persona.avatar) ? persona.avatar : "grape",
    nameMode: persona.nameMode === "name" ? "name" : "nickname",
    mood: moods.includes(persona.mood) ? persona.mood : "",
    accessory: ["wave", "meal", "book", "walk"].includes(persona.accessory || "")
      ? persona.accessory
      : "wave",
  };
}
export function conversationQuestions(activity: string, mood: string) {
  const common = [
    "옥천에서 같이 가보고 싶은 곳 하나만 꼽는다면?",
    "퇴근 후 한 시간이 생기면 뭘 하고 싶어요?",
    "요즘 나를 웃게 한 작은 일은?",
  ];
  const first = activity.includes("운동")
    ? "요즘 해보고 싶은 운동이나, 어릴 때 잘했던 운동은?"
    : activity.includes("게임")
      ? "같이 해보고 싶은 보드게임이나 어릴 때 좋아했던 놀이는?"
      : activity.includes("바퀴") || activity.includes("산책")
        ? "산책할 때 수다, 음악, 조용한 풍경 중 무엇이 좋아요?"
        : "오늘 같이 먹고 싶은 메뉴는?";
  return [
    ...(mood === "조용히 듣고 싶어요"
      ? ["말없이 골라도 좋아요. 오늘 기분을 음식으로 표현하면?"]
      : []),
    first,
    ...common,
  ];
}

export type ParticipationDraft = {
  eventId: string;
  expiresAt: number;
  persona: ParticipationPersona;
  activity: string;
  choice: "" | "passenger" | "driver" | "self";
  ride: {
    mode: "passenger" | "driver";
    destination: string;
    time: string;
    sameGender: boolean;
    seats: number;
  };
  gender: string;
  demo: boolean;
};
export const participationDraftKey = (account: string, eventId: string) =>
  `eoulleong-join-draft:${account}:${eventId}`;
export function parseParticipationDraft(
  raw: string | null,
  eventId: string,
  now = Date.now(),
): ParticipationDraft | null {
  try {
    const v = JSON.parse(raw || "null"),
      ttl = 30 * 60 * 1000;
    if (
      !v ||
      v.eventId !== eventId ||
      typeof v.expiresAt !== "number" ||
      v.expiresAt <= now ||
      v.expiresAt > now + ttl ||
      !v.persona ||
      typeof v.persona.name !== "string" ||
      !v.ride
    )
      return null;
    const areas = ["대전 동구", "대전 중구", "대전 서구", "대전 유성구", "대전 대덕구", "옥천읍"];
    return {
      eventId,
      expiresAt: v.expiresAt,
      persona: normalizePersona({
        name: v.persona.name,
        avatar: v.persona.avatar,
        nameMode: v.persona.nameMode,
        mood: v.persona.mood,
        accessory: v.persona.accessory,
      }),
      activity: [
        "같이 저녁 먹기",
        "보드게임 한 판",
        "동네 한 바퀴",
        "커피와 수다",
        "같이 운동하기",
      ].includes(v.activity)
        ? v.activity
        : "같이 저녁 먹기",
      choice: ["passenger", "driver", "self"].includes(v.choice) ? v.choice : "",
      ride: {
        mode: v.ride.mode === "driver" ? "driver" : "passenger",
        destination: areas.includes(v.ride.destination) ? v.ride.destination : "",
        time:
          typeof v.ride.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v.ride.time)
            ? v.ride.time
            : "",
        sameGender: v.ride.sameGender === true,
        seats: [1, 2, 3].includes(v.ride.seats) ? v.ride.seats : 2,
      },
      gender: ["여성", "남성"].includes(v.gender) ? v.gender : "",
      demo: v.demo === true,
    };
  } catch {
    return null;
  }
}
