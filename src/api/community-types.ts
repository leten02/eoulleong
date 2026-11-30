export type OrderOption = { name: string; price: number };
export type SharedOrder = {
  options?: OrderOption[];
  myItems?: number[];
  scheduleTbd?: boolean;
  myNote?: string;
  notes?: { name: string; quantity: number; note: string; items?: number[] }[] | null;
  persona?: ParticipationPersona | null;
  isHost?: boolean;
  kind: "split" | "visit";
  item: string;
  unit: string;
  unitPrice: number;
  minimum: number;
  maximum: number;
  deadline: string;
  supplier: string;
  confirmedAt: string | null;
  quantity: number;
  mine: number;
};
import type { Gathering } from "../meetings/planning";
import type { AvatarTone } from "../characters/characters";
import type { ParticipationPersona, CharacterAccessory } from "../characters/persona";
import type { PodongiLook } from "../characters/look";
export type MeetingFace = {
  name: string;
  avatar: string;
  accessory?: string;
  isHost: boolean;
  look?: PodongiLook | null;
};
export type OfficialProgram = {
  publisher: string;
  sourceUrl: string;
  applyUrl: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  eligibility: string;
  selection: string;
  cancellation: string;
  contact: string;
  checkedAt: string;
};
export type CompanionFace = {
  name: string;
  avatar: AvatarTone;
  accessory?: string;
  note: string;
};
/** People who plan to attend an official program together (not an application). */
export type ProgramCompanions = {
  count: number;
  me: { name: string; avatar: AvatarTone; note: string } | null;
  people: CompanionFace[];
  threadId: string | null;
};
export type CommunityEvent = Gathering & {
  companions?: ProgramCompanions;
  unread?: number;
  faces?: MeetingFace[];
  questionCount?: number;
  order?: SharedOrder | null;
  source: "member" | "external";
  external?: OfficialProgram;
  isExample?: boolean;
  description: string;
  count: number;
  hostAlias: string;
  status: "open" | "cancelled";
  startsAt: string;
  endsAt: string;
};
export type CommunityUser = {
  id: string;
  role: "member" | "admin";
  workplace: string;
  verification: "none" | "pending" | "verified" | "rejected";
  verificationNote: string;
  lastPersona: ParticipationPersona | null;
  /** 첫 로그인 때 받은 이름. 모임 참여 때 기본 이름으로 채운다. */
  displayName?: string | null;
  look?: PodongiLook | null;
  activityInterests: string[];
  grapes?: number;
  unread?: number;
  dropPoint?: DropPoint | null;
  gender?: "" | "여성" | "남성";
};
export type ReturnPlan = {
  mode: "self" | "driver" | "passenger";
  area: string;
  time: string;
  gender: string;
  sameGender: boolean;
  seats: number;
};
export type CommunityMember = {
  id: string;
  name: string;
  avatar: AvatarTone;
  accessory: CharacterAccessory;
  look?: PodongiLook | null;
  mood: string;
  intro: string;
  interests: string[];
  isMe: boolean;
  isHost: boolean;
  verified: boolean;
  returnMode: ReturnPlan["mode"];
  area: string;
  time: string;
};
export type CommunityMessage = {
  id: string;
  senderId: string;
  name: string;
  avatar: AvatarTone;
  accessory: CharacterAccessory;
  look?: PodongiLook | null;
  body: string;
  createdAt: string;
  isMine: boolean;
  canDelete: boolean;
};
export type CommunityNeighbor = {
  id: string;
  name: string;
  avatar: AvatarTone;
  accessory: CharacterAccessory;
  look?: PodongiLook | null;
  mode: "driver" | "passenger";
  area: string;
  time: string;
  verified: boolean;
  availableSeats: number;
};
export type CommunityProposal = {
  id: string;
  status: "pending" | "accepted";
  myRole: "driver" | "passenger";
  myAccepted: boolean;
  peerAccepted: boolean;
  peer: {
    id: string;
    name: string;
    avatar: AvatarTone;
    accessory: CharacterAccessory;
    look?: PodongiLook | null;
  };
  area: string;
  time: string;
  createdAt: string;
  peerDrop?: { lat: number; lng: number; kind: "public" | "home" } | null;
  departedAt?: string | null;
  arrivedAt?: string | null;
  grapes?: number | null;
};
export type MeetingFeeling = "happy" | "sad";
export type ParticipationRecord = {
  gatheringId: string;
  avatar: AvatarTone;
  name: string;
  feeling: MeetingFeeling | null;
  recordedAt: string | null;
};
export type CommunityBoot = {
  externalEvents?: (Omit<CommunityEvent, "count" | "source" | "external"> & {
    source: "external";
    external: OfficialProgram;
  })[];
  greetingEnabled?: boolean;
  coordinationEnabled?: boolean;
  boardEnabled?: boolean;
  ordersEnabled?: boolean;
  me: CommunityUser | null;
  events: CommunityEvent[];
  mine: CommunityEvent[];
  cancelledMine?: CommunityEvent[];
  participationRecords: ParticipationRecord[];
};
export type CommunityRoom = {
  event: CommunityEvent;
  isHost: boolean;
  me: {
    chatReadAt?: string | null;
    id: string;
    persona: ParticipationPersona;
    card: { intro: string; interests: string[]; visible: boolean };
    plan: ReturnPlan;
  };
  members: CommunityMember[];
  messages: CommunityMessage[];
  neighbors: CommunityNeighbor[];
  proposals: CommunityProposal[];
};
export type ReviewRequest = { id: string; name: string; workplace: string; status: string };

export type PostCategory = "story" | "wish" | "policy";
export type YouthPolicy = {
  cover?: "youth-center" | "jobs" | "rent";
  eligibility: string;
  sourceUrl: string;
  applyUrl: string;
  deadline: string;
  contact: string;
};
// 포동이의 밸런스 게임: counts are public; mine is the index I picked (null before voting or when signed out).
export type PostPoll = {
  options: { label: string; count: number }[];
  total: number;
  mine: number | null;
  meeting: {
    id: string;
    title: string;
    activity: string;
    startsAt: string;
    place: string;
    count: number;
    capacity: number;
  } | null;
};
export type BoardAuthor = { name: string; avatar: AvatarTone; look?: PodongiLook | null };
export type BoardPost = {
  image?: { url: string; width: number | null; height: number | null } | null;
  recap?: {
    id: string;
    title: string;
    activity: string;
    date: string;
    place: string;
    count: number;
  } | null;
  /** Set on 포동이's "같이 가요" thread for an official program. */
  program?: {
    id: string;
    title: string;
    publisher: string;
    date: string;
    start: string;
    place: string;
    companions: number;
  } | null;
  id: string;
  proposal?: { activity: string; status: "open" | "confirmed" | "cancelled" };
  category: PostCategory;
  title: string;
  body: string;
  author: BoardAuthor;
  createdAt: string;
  updatedAt: string;
  policy: YouthPolicy | null;
  canEdit: boolean;
  canDelete: boolean;
  likes: number;
  liked: boolean;
  commentCount: number;
  poll?: PostPoll;
  /** Written by an admin as a 운영팀 notice. */
  official?: boolean;
  /** Pinned above the community feed by an admin. */
  pinned?: boolean;
};
export type BoardComment = {
  id: string;
  body: string;
  author: BoardAuthor;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canDelete: boolean;
};
export type BoardFeed = { posts: BoardPost[]; nextCursor: string | null; pinned?: BoardPost[] };
export type BoardThread = { post: BoardPost; comments: BoardComment[]; nextCursor: string | null };

export type CoordinationSlot = { startsAt: string; count: number; hostAvailable: boolean };
export type CoordinationRecommendation = {
  revision: number;
  mode: "ai" | "rules" | "waiting";
  startsAt: string | null;
  candidates: CoordinationSlot[];
  unavailable?: string;
};
export type PostCoordination = {
  postId: string;
  title: string;
  activity: string;
  minimum: number;
  capacity: number;
  duration: number;
  revision: number;
  status: "open" | "confirmed" | "cancelled";
  isHost: boolean;
  mine: string[];
  responses: number;
  slots: CoordinationSlot[];
  recommendation: CoordinationRecommendation | null;
  meeting: CommunityEvent | null;
  joined: boolean;
};

export type CoordinationAccess = {
  enabled: boolean;
  greetingEnabled: boolean;
  mapsKey: string;
  onMeeting: (event: CommunityEvent, joined: boolean) => void;
  onAttended: () => void;
};

export type DropPoint = {
  kind: "public" | "home";
  name: string;
  address: string;
  lat: number;
  lng: number;
};
