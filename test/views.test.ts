import assert from "node:assert/strict";
import { test } from "node:test";

import { loadChapters, loadMissions, loadRequirements } from "../src/data.ts";
import type { Progress, ProgressData } from "../src/progress.ts";
import { emptyProgress, markMission, setCount, whatsLeft } from "../src/progress.ts";
import {
  chapterList,
  homeSummary,
  missionList,
  requirementList,
} from "../src/tracker/views.ts";
import { Gta6DataError } from "../src/validate.ts";

const data: ProgressData = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
};

const NOW = "2026-11-30T12:00:00.000Z";

function withMissions(ids: readonly string[]): Progress {
  return ids.reduce((progress, id) => markMission(progress, id, NOW), emptyProgress(NOW));
}

function chapterMissions(number: number): string[] {
  return loadMissions(number).map((entry) => entry.id);
}

test("a chapter after an unfinished one is locked and left unnamed", () => {
  const rows = chapterList(emptyProgress(NOW), data);

  assert.equal(rows.length, 5);
  assert.equal(rows[0].locked, false);
  assert.equal(rows[0].title, "Just Like Paradise");
  assert.equal(rows[0].percent, 0);

  for (const row of rows.slice(1)) {
    assert.equal(row.locked, true);
    assert.equal(row.title, `Chapter ${String(row.number)}`);
    assert.match(row.accessibilityLabel, /locked/);
  }
});

test("spoilers unlock every chapter and name it", () => {
  const rows = chapterList(emptyProgress(NOW), data, { spoilers: true });

  assert.ok(rows.every((row) => !row.locked));
  assert.deepEqual(
    rows.map((row) => row.title),
    data.chapters.map((chapter) => chapter.title),
  );
});

test("finishing a chapter unlocks the next one and no further", () => {
  const rows = chapterList(withMissions(chapterMissions(1)), data);

  assert.equal(rows[0].done, 22);
  assert.equal(rows[0].percent, 100);
  assert.equal(rows[1].locked, false);
  assert.equal(rows[1].title, "Paradise Lost");
  assert.equal(rows[2].locked, true);
  assert.equal(rows[2].title, "Chapter 3");
});

test("a mission row reads its title when reached and its position when ahead", () => {
  const progress = withMissions(["ch1-prologue", "ch1-gone-fishing"]);
  const chapterOne = missionList(progress, data, "ch1");
  const fishing = chapterOne.find((row) => row.id === "ch1-gone-fishing");

  assert.equal(fishing?.checked, true);
  assert.equal(fishing?.accessibilityLabel, "Gone Fishing, completed");
  assert.equal(chapterOne[2].title, "Gear Up");
  assert.equal(chapterOne[3].title, "Chapter 1 mission 4");

  const ahead = missionList(progress, data, "ch3")[6];
  assert.equal(ahead.title, "Chapter 3 mission 7");
  assert.equal(ahead.accessibilityLabel, "Chapter 3 mission 7, not completed");

  const spoiled = missionList(progress, data, "ch3", { spoilers: true })[6];
  assert.equal(spoiled.accessibilityLabel, "Tyrone, not completed");
});

test("the optional missions of a chapter come last", () => {
  const rows = missionList(emptyProgress(NOW), data, "ch2", { spoilers: true });

  assert.equal(rows.length, 13);
  assert.deepEqual(
    rows.slice(11).map((row) => row.id),
    ["ch2-thrillbillies", "ch2-twist-wrist-smash-grab"],
  );
});

test("an unknown chapter id is refused", () => {
  assert.throws(
    () => missionList(emptyProgress(NOW), data, "ch9"),
    (error: unknown) =>
      error instanceof Gta6DataError && error.code === "unknown_chapter",
  );
});

test("the requirement fraction stays between 0 and 1", () => {
  assert.ok(requirementList(emptyProgress(NOW), data).every((row) => row.fraction === 0));

  let over = emptyProgress(NOW);
  for (const entry of data.requirements) {
    over = setCount(over, entry.id, entry.needed * 3, data, NOW);
  }

  for (const row of requirementList(over, data)) {
    assert.equal(row.fraction, 1);
    assert.equal(row.remaining, 0);
    assert.equal(row.met, true);
  }

  const half = setCount(emptyProgress(NOW), "card-sets", 6, data, NOW);
  const cards = requirementList(half, data).find((row) => row.id === "card-sets");

  assert.equal(cards?.fraction, 6 / 15);
  assert.equal(cards?.remaining, 9);
  assert.equal(cards?.accessibilityLabel, "Card sets, 6 of 15 sets, 9 to go");
});

test("every row carries a non-empty accessibility label", () => {
  const progress = setCount(
    withMissions([...chapterMissions(1), "ch2-whats-in-the-bag"]),
    "vaults",
    8,
    data,
    NOW,
  );
  const rows = [
    ...chapterList(progress, data),
    ...data.chapters.flatMap((chapter) => missionList(progress, data, chapter.id)),
    ...requirementList(progress, data),
  ];

  assert.ok(rows.length > 100);
  for (const row of rows) {
    assert.notEqual(row.accessibilityLabel.trim(), "");
  }
  assert.notEqual(homeSummary(progress, data).accessibilityLabel.trim(), "");
});

test("homeSummary names the mission whatsLeft() points at", () => {
  const cases: readonly string[][] = [
    [],
    ["ch1-prologue"],
    chapterMissions(1),
    [...chapterMissions(1), ...chapterMissions(2)],
  ];

  for (const ids of cases) {
    const progress = withMissions(ids);
    const left = whatsLeft(progress, data);
    const home = homeSummary(progress, data);

    assert.equal(home.nextMission?.id ?? null, left.nextMission?.id ?? null);
    assert.equal(home.nextMission?.title, left.nextMission?.title);
    assert.equal(home.nextMission?.checked, false);
  }
});

test("homeSummary reports the story percent and the requirements met", () => {
  const progress = setCount(withMissions(chapterMissions(1)), "vaults", 8, data, NOW);
  const home = homeSummary(progress, data);

  assert.equal(home.story.done, 22);
  assert.equal(home.story.total, 91);
  assert.equal(home.story.percent, 24);
  assert.equal(home.requirementsMet, 1);
  assert.equal(home.requirementsTotal, data.requirements.length);
  assert.equal(home.nextMission?.title, "What's in the Bag?");
});

test("the home summary is complete once every story mission is done", () => {
  const progress = withMissions(
    data.missions.filter((entry) => !entry.optional).map((entry) => entry.id),
  );
  const home = homeSummary(progress, data);

  assert.equal(home.nextMission, null);
  assert.equal(home.story.percent, 100);
  assert.match(home.accessibilityLabel, /Story complete/);
});
