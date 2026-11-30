import assert from "node:assert/strict";
import { test } from "node:test";

import { loadChapters, loadMissions, loadRequirements } from "../src/data.ts";
import { mergeProgress } from "../src/merge.ts";
import type { Progress, ProgressData } from "../src/progress.ts";
import { emptyProgress } from "../src/progress.ts";
import { Gta6DataError } from "../src/validate.ts";

const data: ProgressData = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
};

const DATES: readonly string[] = [
  "2026-11-18T09:00:00.000Z",
  "2026-11-20T21:30:00.000Z",
  "2026-11-22T13:05:00.000Z",
  "2026-11-24T18:20:00.000Z",
  "2026-11-26T07:45:00.000Z",
];

// ids a newer dataset may carry and this build knows nothing about
const NEWER_MISSIONS: readonly string[] = ["ch6-afterparty", "ch6-new-horizons"];
const NEWER_REQUIREMENTS: readonly string[] = ["golden-skulls", "street-races"];

function seeded(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function generate(next: () => number): Progress {
  const missions: Record<string, string> = {};
  const counts: Record<string, number> = {};

  for (const id of [...data.missions.map((entry) => entry.id), ...NEWER_MISSIONS]) {
    if (next() < 0.2) {
      missions[id] = DATES[Math.floor(next() * DATES.length)];
    }
  }

  for (const id of [
    ...data.requirements.map((entry) => entry.id),
    ...NEWER_REQUIREMENTS,
  ]) {
    if (next() < 0.4) {
      counts[id] = Math.floor(next() * 30);
    }
  }

  return {
    version: 1,
    updatedAt: DATES[Math.floor(next() * DATES.length)],
    missions,
    counts,
  };
}

function merged(a: Progress, b: Progress): Progress {
  return mergeProgress(a, b, data).progress;
}

test("the merge is commutative, associative and idempotent", () => {
  const next = seeded(20261130);

  for (let round = 0; round < 40; round += 1) {
    const a = generate(next);
    const b = generate(next);
    const c = generate(next);
    const ab = merged(a, b);

    assert.deepEqual(merged(b, a), ab);
    assert.equal(JSON.stringify(merged(b, a)), JSON.stringify(ab));
    assert.deepEqual(merged(merged(a, b), c), merged(a, merged(b, c)));
    assert.deepEqual(merged(a, a), {
      version: 1,
      updatedAt: a.updatedAt,
      missions: a.missions,
      counts: a.counts,
    });
    assert.deepEqual(merged(ab, ab), ab);
    assert.deepEqual(merged(ab, b), ab);
  }
});

test("a mission done on both devices keeps the earlier timestamp", () => {
  const phone: Progress = {
    version: 1,
    updatedAt: "2026-11-24T18:20:00.000Z",
    missions: {
      "ch1-prologue": "2026-11-24T18:00:00.000Z",
      "ch1-gear-up": "2026-11-24T18:10:00.000Z",
    },
    counts: {},
  };
  const laptop: Progress = {
    version: 1,
    updatedAt: "2026-11-23T10:00:00.000Z",
    missions: {
      "ch1-prologue": "2026-11-22T09:00:00.000Z",
      "ch1-gone-fishing": "2026-11-23T10:00:00.000Z",
    },
    counts: {},
  };

  const result = merged(phone, laptop);

  assert.deepEqual(Object.keys(result.missions), [
    "ch1-gear-up",
    "ch1-gone-fishing",
    "ch1-prologue",
  ]);
  assert.equal(result.missions["ch1-prologue"], "2026-11-22T09:00:00.000Z");
  assert.equal(result.updatedAt, "2026-11-24T18:20:00.000Z");
});

test("the higher count wins and updatedAt is the later one", () => {
  const phone: Progress = {
    version: 1,
    updatedAt: "2026-11-24T18:20:00.000Z",
    missions: {},
    counts: { vaults: 8, "card-sets": 3 },
  };
  const laptop: Progress = {
    version: 1,
    updatedAt: "2026-11-26T07:45:00.000Z",
    missions: {},
    counts: { vaults: 2, "cocaine-flamingos": 0 },
  };

  const result = merged(phone, laptop);

  assert.deepEqual(result.counts, {
    "card-sets": 3,
    "cocaine-flamingos": 0,
    vaults: 8,
  });
  assert.equal(result.updatedAt, "2026-11-26T07:45:00.000Z");
});

test("an id this build does not know is kept and reported", () => {
  const newer: Progress = {
    version: 1,
    updatedAt: "2026-11-26T07:45:00.000Z",
    missions: { "ch6-afterparty": "2026-11-26T07:00:00.000Z" },
    counts: { "golden-skulls": 4 },
  };

  const result = mergeProgress(emptyProgress("2026-11-25T00:00:00.000Z"), newer, data);

  assert.equal(result.progress.missions["ch6-afterparty"], "2026-11-26T07:00:00.000Z");
  assert.equal(result.progress.counts["golden-skulls"], 4);
  assert.deepEqual(result.unknown, {
    missions: ["ch6-afterparty"],
    counts: ["golden-skulls"],
  });

  const withoutData = mergeProgress(emptyProgress("2026-11-25T00:00:00.000Z"), newer);
  assert.deepEqual(withoutData.unknown, { missions: [], counts: [] });
  assert.deepEqual(withoutData.progress.missions, newer.missions);
});

test("a version this build does not understand is refused", () => {
  const future = {
    version: 2,
    updatedAt: "2026-11-26T07:45:00.000Z",
    missions: {},
    counts: {},
  } as unknown as Progress;
  const here = emptyProgress("2026-11-25T00:00:00.000Z");

  for (const pair of [
    [future, here],
    [here, future],
  ] as const) {
    assert.throws(
      () => mergeProgress(pair[0], pair[1], data),
      (error: unknown) =>
        error instanceof Gta6DataError && error.code === "unsupported_version",
    );
  }
});
