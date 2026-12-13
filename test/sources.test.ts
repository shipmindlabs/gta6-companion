import assert from "node:assert/strict";
import { test } from "node:test";

import type { SourceGroup } from "../src/sources.ts";
import { loadSourceGroups, sourceReport } from "../src/sources.ts";

const TODAY = "2026-12-13";

test("the shipped dataset cites five hosts, every one checked on 2026-11-22", () => {
  const report = sourceReport(loadSourceGroups(), { today: TODAY });

  assert.deepEqual(report.hosts, [
    "g2a.com",
    "gtaside.com",
    "pcguide.com",
    "pushsquare.com",
    "redbull.com",
  ]);
  assert.equal(report.oldestCheckedOn, "2026-11-22");
  assert.equal(report.newestCheckedOn, "2026-11-22");

  for (const use of report.sources) {
    assert.ok(use.url.startsWith("https://"));
    assert.ok(use.entries > 0);
    assert.equal(use.ageInDays, 21);
    assert.equal(use.stale, false);
  }
});

test("every entry of every group is counted once", () => {
  const groups = loadSourceGroups();
  const report = sourceReport(groups, { today: TODAY });
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);

  assert.equal(report.entries, total);
  assert.equal(groups.find((group) => group.kind === "mission")?.entries.length, 93);
});

test("the chapter list rests on one host, the requirements and cheats do not", () => {
  const report = sourceReport(loadSourceGroups(), { today: TODAY });
  const chapters = report.singleSourced
    .filter((ref) => ref.kind === "chapter")
    .map((ref) => ref.id)
    .sort();

  assert.deepEqual(chapters, ["ch1", "ch2", "ch3", "ch4", "ch5"]);
  assert.equal(
    report.singleSourced.some((ref) => ref.kind === "requirement"),
    false,
  );
  assert.equal(
    report.singleSourced.some((ref) => ref.kind === "cheat"),
    false,
  );
});

test("www is not a host of its own", () => {
  const groups: SourceGroup[] = [
    {
      kind: "mission",
      entries: [
        {
          id: "ch1-one",
          sources: [
            { url: "https://www.example.com/list", checkedOn: "2026-01-02" },
            { url: "https://example.com/other", checkedOn: "2026-01-03" },
          ],
        },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-01-03" });

  assert.deepEqual(report.hosts, ["example.com"]);
  assert.deepEqual(report.singleSourced, [{ kind: "mission", id: "ch1-one" }]);
});

test("a url cited twice keeps the earlier check and counts both entries", () => {
  const url = "https://example.com/list";
  const groups: SourceGroup[] = [
    {
      kind: "requirement",
      entries: [
        { id: "a", sources: [{ url, checkedOn: "2026-02-01" }] },
        {
          id: "b",
          sources: [
            { url, checkedOn: "2026-01-01" },
            { url: "https://other.test/x", checkedOn: "2026-02-01" },
          ],
        },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-02-01" });

  assert.equal(report.sources.length, 2);
  assert.equal(report.sources[0].url, url);
  assert.equal(report.sources[0].entries, 2);
  assert.equal(report.sources[0].checkedOn, "2026-01-01");
  assert.equal(report.sources[0].ageInDays, 31);
  assert.deepEqual(report.sources[0].kinds, ["requirement"]);
  assert.deepEqual(report.singleSourced, [{ kind: "requirement", id: "a" }]);
});

test("staleness is measured against today and the given window", () => {
  const groups: SourceGroup[] = [
    {
      kind: "cheat",
      entries: [
        {
          id: "fresh",
          sources: [{ url: "https://fresh.test/a", checkedOn: "2026-02-01" }],
        },
        { id: "old", sources: [{ url: "https://old.test/a", checkedOn: "2025-02-01" }] },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-03-01", staleAfterDays: 30 });

  assert.deepEqual(
    report.stale.map((use) => use.url),
    ["https://old.test/a"],
  );
  assert.equal(report.stale[0].ageInDays, 393);
  assert.equal(
    report.sources.every((use) => use.kinds.includes("cheat")),
    true,
  );
});

test("an empty dataset reports nothing rather than throwing", () => {
  assert.deepEqual(sourceReport([]), {
    sources: [],
    hosts: [],
    entries: 0,
    singleSourced: [],
    oldestCheckedOn: null,
    newestCheckedOn: null,
    stale: [],
  });
});
