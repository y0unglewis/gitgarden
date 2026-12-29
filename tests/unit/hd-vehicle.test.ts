import { describe, expect, it } from "vitest";
import { HD_ROAD_LANES } from "@/hd/hd-scene";
import { vehicleLamps } from "@/hd/hd-vehicle";

describe("HD vehicle lamps", () => {
  for (const spriteId of ["hd_rider_scooter", "hd_rider_delivery"]) {
    for (const lane of Object.values(HD_ROAD_LANES)) {
      it(`${spriteId} dir ${lane.dir}: headlight leads, tail light trails`, () => {
        const l = vehicleLamps({ spriteId, x: 500, y: 700, flipX: lane.flipX })!;
        expect(l.forward).toBe(lane.dir);
        expect((l.head.x - 500) * lane.dir).toBeGreaterThan(0);
        expect((l.tail.x - 500) * lane.dir).toBeLessThan(0);
      });
    }
  }
  it("bus art faces west", () => {
    expect(vehicleLamps({ spriteId: "hd_city_bus_open", x: 0, y: 0 })!.forward).toBe(-1);
  });
});
