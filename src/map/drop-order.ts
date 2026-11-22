// Nearest-first drop order from the meeting place (same rule as the server's dropOrder).
export function dropOrder<T extends { lat: number; lng: number }>(
  from: { lat: number; lng: number },
  stops: T[],
): T[] {
  const left = [...stops],
    order: T[] = [];
  let here: { lat: number; lng: number } = from;
  const d = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180));
  while (left.length) {
    left.sort((a, b) => d(here, a) - d(here, b));
    const next = left.shift()!;
    here = next;
    order.push(next);
  }
  return order;
}
