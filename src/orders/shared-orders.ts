import type { SharedOrder } from "../api/community-types";
export type OrderState = "cancelled" | "confirmed" | "expired" | "full" | "ready" | "collecting";
export function orderState(order: SharedOrder, cancelled = false, now = Date.now()): OrderState {
  if (cancelled) return "cancelled";
  if (order.confirmedAt) return "confirmed";
  if (!order.scheduleTbd && Date.parse(order.deadline) <= now) return "expired";
  if (order.quantity >= order.maximum) return "full";
  return order.quantity >= order.minimum ? "ready" : "collecting";
}
export const orderLabels: Record<OrderState, string> = {
  cancelled: "모집 취소",
  confirmed: "진행 확정",
  expired: "모집 마감",
  full: "수량 마감 · 진행 확인 전",
  ready: "최소 수량 모임 · 진행 확인 전",
  collecting: "함께 모으는 중",
};
export const money = (amount: number) => amount.toLocaleString("ko-KR") + "원";
export const orderTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
export const orderTemplates = [
  {
    id: "split",
    kind: "split" as const,
    title: "혼자 먹기엔 많았던 메뉴",
    item: "메뉴와 1인분 구성을 적어 주세요",
    unit: "인분",
    image: "/generated/cute-dinner.png",
    label: "반쪽 주문",
    description: "필요한 만큼 나눠 주문해요.",
  },
  {
    id: "visit",
    kind: "visit" as const,
    title: "우리 동네로 오는 서비스",
    item: "서비스 1회에 포함되는 내용을 적어 주세요",
    unit: "건",
    image: "/generated/cute-walk.png",
    label: "찾아오는 서비스",
    description: "주문이 모이면 한곳에서 함께 받아요.",
  },
];
export type OrderTemplateId = "split" | "visit";
export function orderTemplate(id?: string | null) {
  return orderTemplates.find((t) => t.id === id) || orderTemplates[0];
}

// '선착 N상자 · N자리 남음' for orders that close when the maximum fills.
export function seatsLeft(order: { maximum: number; quantity: number }) {
  return Math.max(0, order.maximum - order.quantity);
}

// Menus: an order with 2+ options is priced per menu; otherwise one item at unitPrice.
export const hasMenu = (order: SharedOrder) => (order.options?.length || 0) >= 2;
export function itemsTotal(order: SharedOrder, items: number[]) {
  return hasMenu(order)
    ? order.options!.reduce((sum, o, i) => sum + o.price * (items[i] || 0), 0)
    : 0;
}
export function itemsText(order: SharedOrder, items?: number[]) {
  return hasMenu(order) && items?.length
    ? order
        .options!.map((o, i) => (items[i] ? `${o.name} ${items[i]}` : ""))
        .filter(Boolean)
        .join(" · ")
    : "";
}
export function priceLabel(order: SharedOrder) {
  if (!hasMenu(order)) return money(order.unitPrice);
  const prices = order.options!.map((o) => o.price);
  return `${money(Math.min(...prices))}~`;
}
