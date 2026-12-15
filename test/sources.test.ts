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

test("loadSourceGroups carries the four dataset kinds, each entry sourced once", () => {
  const groups = loadSourceGroups();

  assert.deepEqual(
    groups.map((group) => group.kind),
    ["chapter", "mission", "requirement", "cheat"],
  );

  for (const group of groups) {
    const ids = group.entries.map((entry) => entry.id);

    assert.ok(ids.length > 0, `${group.kind} has no entries`);
    assert.equal(new Set(ids).size, ids.length, `${group.kind} repeats an id`);
    assert.ok(
      group.entries.every((entry) => entry.sources.length > 0),
      `${group.kind} has an entry without a source`,
    );
  }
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

test("a url cited by two kinds reports both kinds, sorted", () => {
  const url = "https://shared.test/list";
  const groups: SourceGroup[] = [
    {
      kind: "mission",
      entries: [{ id: "ch1-one", sources: [{ url, checkedOn: "2026-02-02" }] }],
    },
    {
      kind: "chapter",
      entries: [{ id: "ch1", sources: [{ url, checkedOn: "2026-02-01" }] }],
    },
  ];

  const report = sourceReport(groups, { today: "2026-02-02" });

  assert.equal(report.sources.length, 1);
  assert.deepEqual(report.sources[0].kinds, ["chapter", "mission"]);
  assert.equal(report.sources[0].entries, 2);
  assert.equal(report.sources[0].checkedOn, "2026-02-01");
  assert.deepEqual(report.hosts, ["shared.test"]);
  assert.equal(report.entries, 2);
});

test("sources are ordered by how many entries they carry, ties by url", () => {
  const groups: SourceGroup[] = [
    {
      kind: "mission",
      entries: [
        {
          id: "a",
          sources: [
            { url: "https://b.test/second", checkedOn: "2026-02-01" },
            { url: "https://a.test/third", checkedOn: "2026-02-01" },
          ],
        },
        {
          id: "b",
          sources: [
            { url: "https://c.test/first", checkedOn: "2026-02-01" },
            { url: "https://b.test/second", checkedOn: "2026-02-01" },
          ],
        },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-02-01" });

  assert.deepEqual(
    report.sources.map((use) => use.url),
    ["https://b.test/second", "https://a.test/third", "https://c.test/first"],
  );
  assert.deepEqual(
    report.sources.map((use) => use.entries),
    [2, 1, 1],
  );
  assert.deepEqual(report.singleSourced, []);
});

test("an entry without a source is still counted, and is single-sourced", () => {
  const groups: SourceGroup[] = [
    { kind: "requirement", entries: [{ id: "unsourced", sources: [] }] },
  ];

  assert.deepEqual(sourceReport(groups, { today: "2026-03-01" }), {
    sources: [],
    hosts: [],
    entries: 1,
    singleSourced: [{ kind: "requirement", id: "unsourced" }],
    oldestCheckedOn: null,
    newestCheckedOn: null,
    stale: [],
  });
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

test("a window of zero days leaves only a check made today fresh", () => {
  const groups: SourceGroup[] = [
    {
      kind: "cheat",
      entries: [
        {
          id: "today",
          sources: [{ url: "https://today.test/a", checkedOn: "2026-03-01" }],
        },
        {
          id: "yesterday",
          sources: [{ url: "https://yesterday.test/a", checkedOn: "2026-02-28" }],
        },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-03-01", staleAfterDays: 0 });

  assert.deepEqual(
    report.stale.map((use) => use.url),
    ["https://yesterday.test/a"],
  );
  assert.equal(report.stale[0].ageInDays, 1);
});

test("a check dated after today is zero days old, never negative", () => {
  const groups: SourceGroup[] = [
    {
      kind: "cheat",
      entries: [
        { id: "ahead", sources: [{ url: "https://ahead.test/a", checkedOn: "2026-03-10" }] },
      ],
    },
  ];

  const report = sourceReport(groups, { today: "2026-03-01", staleAfterDays: 0 });

  assert.equal(report.sources[0].ageInDays, 0);
  assert.equal(report.sources[0].stale, false);
  assert.deepEqual(report.stale, []);
});

test("today defaults to the clock", () => {
  const checkedOn = new Date().toISOString().slice(0, 10);
  const report = sourceReport([
    {
      kind: "requirement",
      entries: [
        { id: "fresh", sources: [{ url: "https://fresh.test/a", checkedOn }] },
        {
          id: "ancient",
          sources: [{ url: "https://ancient.test/a", checkedOn: "2000-01-01" }],
        },
      ],
    },
  ]);

  assert.equal(
    report.sources.find((use) => use.url === "https://fresh.test/a")?.stale,
    false,
  );
  assert.equal(
    report.sources.find((use) => use.url === "https://ancient.test/a")?.stale,
    true,
  );
});

test("a source url that is not a url is refused rather than guessed at", () => {
  const groups: SourceGroup[] = [
    {
      kind: "chapter",
      entries: [{ id: "ch1", sources: [{ url: "example.com/list", checkedOn: "2026-02-01" }] }],
    },
  ];

  assert.throws(() => sourceReport(groups, { today: "2026-02-01" }), TypeError);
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
