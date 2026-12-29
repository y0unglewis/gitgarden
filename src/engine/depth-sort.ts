import type { RenderPass, SceneEntity } from "./scene-types";

const PASS_ORDER: Record<RenderPass, number> = {
  architecture: 0,
  ySorted: 1,
  overhead: 2,
};

/**
 * Deterministic depth sorter:
 * 1. Render pass (`architecture` -> `ySorted` -> `overhead`)
 * 2. Ground anchor `sortY` ascending (further back drawn first)
 * 3. `layerOrder` (`props` before `characters` at equal Y)
 * 4. `subOrder` (e.g. tabletop iced coffee / phin after table)
 * 5. Lexicographical `id` tie-breaker for total determinism
 */
export function sortSceneEntities(entities: readonly SceneEntity[]): SceneEntity[] {
  return [...entities].sort((a, b) => {
    const passDiff = PASS_ORDER[a.renderPass] - PASS_ORDER[b.renderPass];
    if (passDiff !== 0) return passDiff;

    const yDiff = a.sortY - b.sortY;
    if (yDiff !== 0) return yDiff;

    const layerDiff = a.layerOrder - b.layerOrder;
    if (layerDiff !== 0) return layerDiff;

    const subDiff = (a.subOrder ?? 0) - (b.subOrder ?? 0);
    if (subDiff !== 0) return subDiff;

    return a.id.localeCompare(b.id);
  });
}
