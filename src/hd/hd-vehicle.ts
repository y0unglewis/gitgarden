/** Lamp offsets from the sprite anchor, in the art's native (unmirrored) space. */
const RIGS: Record<string, { native: 1 | -1; head: [number, number]; tail: [number, number] }> = {
  hd_rider_scooter: { native: 1, head: [25, -56], tail: [-41, -30] },
  hd_rider_delivery: { native: 1, head: [29, -47], tail: [-41, -35] },
  hd_city_bus_closed: { native: -1, head: [-98, -20], tail: [97, -20] },
  hd_city_bus_open: { native: -1, head: [-98, -20], tail: [97, -20] },
};

export function vehicleLamps(e: { spriteId: string; x: number; y: number; flipX?: boolean }) {
  const rig = RIGS[e.spriteId];
  if (!rig) return null;
  const mirror = e.flipX ? -1 : 1;
  const at = ([dx, dy]: [number, number]) => ({ x: Math.round(e.x + dx * mirror), y: Math.round(e.y + dy) });
  return { forward: (rig.native * mirror) as 1 | -1, head: at(rig.head), tail: at(rig.tail) };
}
