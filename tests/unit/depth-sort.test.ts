import { describe, expect, it } from "vitest";
import { sortSceneEntities } from "@/engine/depth-sort";
import type { SceneEntity } from "@/engine/scene-types";

describe("Depth sorting", () => {
  it("orders passes, sortY, layerOrder, subOrder, and id deterministically", () => {
    const input: SceneEntity[] = [
      {
        id: "overhead_wire_awning",
        spriteId: "cafe_awning_open",
        category: "architecture",
        renderPass: "overhead",
        x: 100,
        y: 66,
        sortY: 1,
        layerOrder: 0,
      },
      {
        id: "cust_front",
        spriteId: "char_pedestrian_a",
        category: "character",
        renderPass: "ySorted",
        x: 120,
        y: 210,
        sortY: 210,
        layerOrder: 1,
      },
      {
        id: "table_top_coffee",
        spriteId: "iced_coffee",
        category: "prop",
        renderPass: "ySorted",
        x: 120,
        y: 145,
        sortY: 150,
        layerOrder: 0,
        subOrder: 2,
      },
      {
        id: "table_base",
        spriteId: "table_low",
        category: "prop",
        renderPass: "ySorted",
        x: 120,
        y: 150,
        sortY: 150,
        layerOrder: 0,
        subOrder: 0,
      },
      {
        id: "wall_main",
        spriteId: "townhouse_cafe",
        category: "architecture",
        renderPass: "architecture",
        x: 0,
        y: 128,
        sortY: 999,
        layerOrder: 0,
      },
    ];

    const sorted = sortSceneEntities(input);
    expect(sorted.map((e) => e.id)).toEqual([
      "wall_main",
      "table_base",
      "table_top_coffee",
      "cust_front",
      "overhead_wire_awning",
    ]);
  });
});
