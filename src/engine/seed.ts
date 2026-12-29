import { hashSeed } from "./prng";

export const SCENE_VERSION = "alley-v1.3";

export interface SceneSeedInput {
  username: string;
  calendarDate: string;
  sceneVersion?: string;
  availability: string;
  recentContributionCount: number | null;
  currentStreakDays: number | null;
}

export interface SceneSeeds {
  masterSeed: number;
  dailyEnvSeed: number;
  populationSeed: number;
  calendarDate: string;
  sceneVersion: string;
}

/**
 * Normalizes and derives independent deterministic seeds separating:
 * - fixed landmark layout (never seeded — invariant across dates)
 * - daily environmental variation (props, seating/drink mix, animal spots)
 * - NPC population and behavior scheduling
 */
export function deriveSceneSeeds(input: SceneSeedInput): SceneSeeds {
  const normalizedUser = input.username.trim().toLowerCase();
  const calendarDate = input.calendarDate.trim() || "2026-01-01";
  const sceneVersion = input.sceneVersion ?? SCENE_VERSION;

  const dailyEnvSeed = hashSeed([normalizedUser, calendarDate, sceneVersion, "env"].join("|"));
  const masterSeed = hashSeed(
    [
      normalizedUser,
      calendarDate,
      sceneVersion,
      input.availability,
      String(input.recentContributionCount ?? "none"),
      String(input.currentStreakDays ?? "none"),
    ].join("|"),
  );
  const populationSeed = hashSeed([String(masterSeed), sceneVersion, "population"].join("|"));

  return {
    masterSeed,
    dailyEnvSeed,
    populationSeed,
    calendarDate,
    sceneVersion,
  };
}
