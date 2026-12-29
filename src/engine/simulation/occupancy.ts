import type { TrafficAgent } from "./types";

export function isSlotAvailable(
  reserved: Readonly<Record<string, string>>,
  slotId: string,
  requesterId?: string,
): boolean {
  const owner = reserved[slotId];
  return owner === undefined || owner === requesterId;
}

export function reserveSlot(
  reserved: Record<string, string>,
  slotId: string,
  agentId: string,
): boolean {
  if (!isSlotAvailable(reserved, slotId, agentId)) {
    return false;
  }
  reserved[slotId] = agentId;
  return true;
}

export function releaseSlot(
  reserved: Record<string, string>,
  slotId: string | null,
  agentId: string,
): void {
  if (!slotId) return;
  if (reserved[slotId] === agentId) {
    delete reserved[slotId];
  }
}

export function hasLaneClearance(
  traffic: readonly TrafficAgent[],
  lane: "west" | "east",
  x: number,
  minGapPx = 140,
): boolean {
  for (const vehicle of traffic) {
    if (vehicle.lane !== lane) continue;
    if (Math.abs(vehicle.x - x) < minGapPx) {
      return false;
    }
  }
  return true;
}
