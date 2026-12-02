import type { ReturnItem } from "@/core/types";

export const MAX_BATCH = 200;
const DAY_MS = 86_400_000;

/** Storage and disposal warning for a waiting return (guide §15b). */
export function storageNotice(item: Pick<ReturnItem, "storageFeesFrom" | "disposeAt">, now = Date.now()) {
  if (item.disposeAt && new Date(item.disposeAt).getTime() - now <= 7 * DAY_MS) return { kind: "dispose" as const, date: item.disposeAt };
  if (!item.storageFeesFrom) return { kind: "free" as const, date: null };
  return new Date(item.storageFeesFrom).getTime() > now
    ? { kind: "free" as const, date: item.storageFeesFrom }
    : { kind: "charging" as const, date: item.storageFeesFrom };
}

export function groupByNode(items: ReturnItem[]) {
  const groups = new Map<string, { node: ReturnItem["node"]; items: ReturnItem[] }>();
  for (const item of items) {
    const group = groups.get(item.node.id) ?? { node: item.node, items: [] };
    group.items.push(item);
    groups.set(item.node.id, group);
  }
  return [...groups.values()];
}
