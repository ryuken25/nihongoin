export interface Point {
  x: number;
  y: number;
}

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export function isPointInside(point: Point, rect: RectLike): boolean {
  return (
    point.x >= rect.left
    && point.x <= rect.right
    && point.y >= rect.top
    && point.y <= rect.bottom
  );
}

export function insertionIndexForPoint(
  point: Point,
  rects: readonly RectLike[],
): number {
  for (let index = 0; index < rects.length; index += 1) {
    const rect = rects[index]!;
    if (point.y < rect.top) return index;
    if (point.y <= rect.bottom) {
      if (point.x < rect.left + rect.width / 2) return index;
      if (point.x <= rect.right && point.y <= rect.bottom) continue;
    }
  }
  return rects.length;
}

export function insertAt<T>(items: readonly T[], item: T, index: number): T[] {
  const target = Math.min(Math.max(Math.trunc(index), 0), items.length);
  return [...items.slice(0, target), item, ...items.slice(target)];
}

export function reorderItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (fromIndex < 0 || fromIndex >= items.length) return [...items];
  const target = Math.min(Math.max(Math.trunc(toIndex), 0), items.length - 1);
  if (target === fromIndex) return [...items];
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(target, 0, moved as T);
  return next;
}

export function moveItem<T>(
  items: readonly T[],
  index: number,
  delta: number,
): { items: T[]; index: number; changed: boolean } {
  if (index < 0 || index >= items.length) {
    return { items: [...items], index, changed: false };
  }
  const target = Math.min(Math.max(index + delta, 0), items.length - 1);
  if (target === index) {
    return { items: [...items], index, changed: false };
  }
  return {
    items: reorderItem(items, index, target),
    index: target,
    changed: true,
  };
}

export function orderAnnouncement(
  label: string,
  index: number,
  total: number,
): string {
  return `${label} pindah ke posisi ${index + 1} dari ${total}.`;
}
