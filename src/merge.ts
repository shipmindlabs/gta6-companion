import type { Progress, ProgressData } from "./progress.ts";
import { Gta6DataError } from "./validate.ts";

export type MergeResult = {
  progress: Progress;
  // ids this build has no entry for, kept so a file from a newer dataset survives
  unknown: {
    missions: string[];
    counts: string[];
  };
};

const VERSION = 1;

function checkVersion(progress: Progress): void {
  if (progress.version > VERSION) {
    throw new Gta6DataError(
      `progress version ${String(progress.version)} is newer than this build, which understands version ${String(VERSION)}`,
      "unsupported_version",
    );
  }
}

function unionKeys(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): string[] {
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
}

function mergeMissions(
  left: Record<string, string>,
  right: Record<string, string>,
): Record<string, string> {
  const missions: Record<string, string> = {};

  for (const id of unionKeys(left, right)) {
    const first = left[id];
    const second = right[id];

    if (first === undefined) {
      missions[id] = second;
    } else if (second === undefined) {
      missions[id] = first;
    } else {
      missions[id] = first <= second ? first : second;
    }
  }

  return missions;
}

function mergeCounts(
  left: Record<string, number>,
  right: Record<string, number>,
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const id of unionKeys(left, right)) {
    counts[id] = Math.max(left[id] ?? 0, right[id] ?? 0);
  }

  return counts;
}

function unknownIn(ids: readonly string[], known: ReadonlySet<string> | null): string[] {
  return known === null ? [] : ids.filter((id) => !known.has(id));
}

export function mergeProgress(
  a: Progress,
  b: Progress,
  data?: ProgressData,
): MergeResult {
  checkVersion(a);
  checkVersion(b);

  const missions = mergeMissions(a.missions, b.missions);
  const counts = mergeCounts(a.counts, b.counts);
  const knownMissions =
    data === undefined ? null : new Set(data.missions.map((entry) => entry.id));
  const knownRequirements =
    data === undefined ? null : new Set(data.requirements.map((entry) => entry.id));

  return {
    progress: {
      version: 1,
      updatedAt: a.updatedAt >= b.updatedAt ? a.updatedAt : b.updatedAt,
      missions,
      counts,
    },
    unknown: {
      missions: unknownIn(Object.keys(missions), knownMissions),
      counts: unknownIn(Object.keys(counts), knownRequirements),
    },
  };
}
