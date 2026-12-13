import assert from "node:assert/strict";
import { test } from "node:test";

import type { Chapter, Cheat, Mission, Requirement } from "../src/schema.ts";
import type { DatasetFile } from "../src/validate.ts";
import { Gta6DataError, validateDataset, validateFiles } from "../src/validate.ts";

function chapter(overrides: Partial<Chapter> = {}): Chapter {
  return {
    id: "vice-city-arrival",
    number: 1,
    title: "Vice City Arrival",
    mandatoryMissions: 7,
    sources: [{ url: "https://example.com/gta6/chapters", checkedOn: "2026-11-22" }],
    ...overrides,
  };
}

function mission(overrides: Partial<Mission> = {}): Mission {
  return {
    id: "first-contact",
    chapterId: "vice-city-arrival",
    order: 1,
    title: "First Contact",
    optional: false,
    sources: [{ url: "https://example.com/gta6/missions", checkedOn: "2026-11-22" }],
    ...overrides,
  };
}

function requirement(overrides: Partial<Requirement> = {}): Requirement {
  return {
    id: "meditation-spots",
    category: "collectibles",
    title: "Meditation spots",
    needed: 15,
    total: 18,
    unit: "spots",
    strict: false,
    sources: [{ url: "https://example.com/gta6/completion", checkedOn: "2026-11-22" }],
    ...overrides,
  };
}

function cheat(overrides: Partial<Cheat> = {}): Cheat {
  return {
    id: "cash-250000",
    name: "$250,000",
    unlock: "story-complete",
    input: null,
    inputStatus: "unverified",
    sources: [{ url: "https://example.com/gta6/cheats", checkedOn: "2026-11-22" }],
    ...overrides,
  };
}

test("a valid chapter has no problems", () => {
  assert.deepEqual(validateDataset("chapter", [chapter()]), []);
});

test("an empty dataset has no problems, whatever the kind", () => {
  assert.deepEqual(validateDataset("chapter", []), []);
  assert.deepEqual(validateDataset("mission", []), []);
  assert.deepEqual(validateDataset("requirement", []), []);
  assert.deepEqual(validateDataset("cheat", []), []);
});

test("an entry without a source is refused", () => {
  const problems = validateDataset("chapter", [chapter({ sources: [] })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "missing_source");
  assert.equal(problems[0].entryId, "vice-city-arrival");
});

test("an http source is refused", () => {
  const problems = validateDataset("chapter", [
    chapter({ sources: [{ url: "http://example.com/gta6/chapters", checkedOn: "2026-11-22" }] }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "insecure_source_url");
  assert.equal(problems[0].field, "sources[0].url");
});

test("any other scheme is refused the same way as http", () => {
  const problems = validateDataset("chapter", [
    chapter({ sources: [{ url: "ftp://example.com/gta6.txt", checkedOn: "2026-11-22" }] }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "insecure_source_url");
});

test("a source that is not a url at all is refused", () => {
  const problems = validateDataset("chapter", [
    chapter({ sources: [{ url: "example.com/gta6/chapters", checkedOn: "2026-11-22" }] }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_source_url");
  assert.equal(problems[0].field, "sources[0].url");
});

test("a blank source url or checkedOn is an empty field, not a bad url", () => {
  const problems = validateDataset("chapter", [
    chapter({ sources: [{ url: "   ", checkedOn: "" }] }),
  ]);

  assert.deepEqual(
    problems.map((entry) => entry.field),
    ["sources[0].url", "sources[0].checkedOn"],
  );
  assert.ok(problems.every((entry) => entry.code === "empty_field"));
});

test("the problem names which source of the list is broken", () => {
  const problems = validateDataset("chapter", [
    chapter({
      sources: [
        { url: "https://example.com/gta6/chapters", checkedOn: "2026-11-22" },
        { url: "http://example.org/gta6/chapters", checkedOn: "2026-11-23" },
      ],
    }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].field, "sources[1].url");
});

test("2026-02-30 is refused as checkedOn", () => {
  const problems = validateDataset("chapter", [
    chapter({ sources: [{ url: "https://example.com/gta6/chapters", checkedOn: "2026-02-30" }] }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_checked_on");
  assert.match(problems[0].message, /2026-02-30/);
});

test("a leap day is a date in a leap year only", () => {
  const leap = validateDataset("chapter", [
    chapter({ sources: [{ url: "https://example.com/gta6/chapters", checkedOn: "2024-02-29" }] }),
  ]);
  assert.deepEqual(leap, []);

  const common = validateDataset("chapter", [
    chapter({ sources: [{ url: "https://example.com/gta6/chapters", checkedOn: "2026-02-29" }] }),
  ]);
  assert.equal(common.length, 1);
  assert.equal(common[0].code, "invalid_checked_on");
});

test("checkedOn takes a padded calendar date and nothing else", () => {
  const refused = ["2026-11-2", "2026-13-01", "2026-00-10", "2026-11-22T00:00:00Z", "22.11.2026"];

  for (const checkedOn of refused) {
    const problems = validateDataset("chapter", [
      chapter({ sources: [{ url: "https://example.com/gta6/chapters", checkedOn }] }),
    ]);
    assert.equal(problems.length, 1, checkedOn);
    assert.equal(problems[0].code, "invalid_checked_on", checkedOn);
  }
});

test("a duplicate id is named in the problem list", () => {
  const problems = validateDataset("chapter", [
    chapter(),
    chapter({ number: 2, title: "Still Chapter One" }),
  ]);

  const duplicates = problems.filter((entry) => entry.code === "duplicate_id");
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].entryId, "vice-city-arrival");
  assert.equal(duplicates[0].index, 1);
  assert.match(duplicates[0].message, /vice-city-arrival/);
});

test("an id used three times is reported once per repeat", () => {
  const problems = validateDataset("chapter", [chapter(), chapter(), chapter()]);

  assert.ok(problems.every((entry) => entry.code === "duplicate_id"));
  assert.deepEqual(
    problems.map((entry) => entry.index),
    [1, 2],
  );
});

test("an id that is not kebab-case is refused", () => {
  const problems = validateDataset("chapter", [chapter({ id: "Vice City Arrival" })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_id");
});

test("an empty id is reported on the id field with no entry id", () => {
  const problems = validateDataset("chapter", [chapter({ id: "" })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "empty_field");
  assert.equal(problems[0].field, "id");
  assert.equal(problems[0].entryId, "");
  assert.equal(problems[0].index, 0);
});

test("an empty title is refused", () => {
  const problems = validateDataset("chapter", [chapter({ title: "  " })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "empty_field");
  assert.equal(problems[0].field, "title");
});

test("a chapter numbers from one and may hold no mandatory mission", () => {
  const zero = validateDataset("chapter", [chapter({ number: 0 })]);
  assert.equal(zero.length, 1);
  assert.equal(zero[0].code, "invalid_number");
  assert.equal(zero[0].field, "number");

  const fraction = validateDataset("chapter", [chapter({ number: 1.5 })]);
  assert.equal(fraction.length, 1);
  assert.equal(fraction[0].field, "number");

  assert.deepEqual(validateDataset("chapter", [chapter({ mandatoryMissions: 0 })]), []);
});

test("a mission must reference an existing chapter", () => {
  const known = ["vice-city-arrival"];

  assert.deepEqual(validateDataset("mission", [mission()], known), []);

  const problems = validateDataset("mission", [mission({ chapterId: "leonida-keys" })], known);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "unknown_chapter");
  assert.match(problems[0].message, /leonida-keys/);
});

test("a mission checked without a chapter list has no chapter to match", () => {
  const problems = validateDataset("mission", [mission()]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "unknown_chapter");
});

test("a blank chapterId is an empty field, not an unknown chapter", () => {
  const problems = validateDataset("mission", [mission({ chapterId: "   " })], [
    "vice-city-arrival",
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "empty_field");
  assert.equal(problems[0].field, "chapterId");
});

test("a mission order starts at one", () => {
  const problems = validateDataset("mission", [mission({ order: 0 })], ["vice-city-arrival"]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_number");
  assert.equal(problems[0].field, "order");
});

test("a valid requirement has no problems", () => {
  assert.deepEqual(validateDataset("requirement", [requirement()]), []);
});

test("a requirement that needs more than the total is refused", () => {
  const problems = validateDataset("requirement", [requirement({ needed: 20, total: 18 })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "needed_over_total");
  assert.equal(problems[0].field, "needed");
  assert.equal(problems[0].entryId, "meditation-spots");
});

test("a negative count is refused", () => {
  const problems = validateDataset("requirement", [requirement({ needed: -1 })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_number");
  assert.equal(problems[0].field, "needed");

  const negativeTotal = validateDataset("requirement", [requirement({ total: -18 })]);
  assert.ok(negativeTotal.some((entry) => entry.code === "invalid_number" && entry.field === "total"));
});

test("a fractional count is refused", () => {
  const problems = validateDataset("requirement", [requirement({ needed: 1.5, total: null })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_number");
  assert.equal(problems[0].field, "needed");
});

test("a requirement without a reported total is accepted", () => {
  assert.deepEqual(
    validateDataset("requirement", [
      requirement({ id: "waink-location-scans", needed: 100, total: null, unit: "scans" }),
    ]),
    [],
  );
});

test("strict must say whether needed equals total", () => {
  const missing = validateDataset("requirement", [requirement({ needed: 18, total: 18 })]);
  assert.equal(missing.length, 1);
  assert.equal(missing[0].code, "inconsistent_strict");
  assert.equal(missing[0].field, "strict");

  const claimed = validateDataset("requirement", [requirement({ strict: true })]);
  assert.equal(claimed.length, 1);
  assert.equal(claimed[0].code, "inconsistent_strict");

  assert.deepEqual(
    validateDataset("requirement", [requirement({ needed: 18, total: 18, strict: true })]),
    [],
  );
});

test("a requirement with no reported total is never strict", () => {
  const problems = validateDataset("requirement", [requirement({ total: null, strict: true })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "inconsistent_strict");
  assert.match(problems[0].message, /total is null/);
});

test("needed and total of zero is strict", () => {
  assert.deepEqual(
    validateDataset("requirement", [requirement({ needed: 0, total: 0, strict: true })]),
    [],
  );

  const problems = validateDataset("requirement", [
    requirement({ needed: 0, total: 0, strict: false }),
  ]);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "inconsistent_strict");
});

test("an empty requirement category or unit is refused", () => {
  const problems = validateDataset("requirement", [requirement({ category: " ", unit: "" })]);

  assert.deepEqual(
    problems.map((entry) => entry.field).sort(),
    ["category", "unit"],
  );
  assert.ok(problems.every((entry) => entry.code === "empty_field"));
});

test("an unverified cheat with no input has no problems", () => {
  assert.deepEqual(validateDataset("cheat", [cheat()]), []);
});

test("a cheat input is a non-empty string or null", () => {
  const problems = validateDataset("cheat", [cheat({ input: "   " })]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "empty_field");
  assert.equal(problems[0].field, "input");
});

test("an unknown inputStatus is the only problem reported for a cheat", () => {
  const problems = validateDataset("cheat", [
    { ...cheat(), inputStatus: "pending" } as unknown as Cheat,
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "invalid_input_status");
  assert.equal(problems[0].field, "inputStatus");
});

test("an empty cheat name or unlock is refused", () => {
  const problems = validateDataset("cheat", [cheat({ name: " ", unlock: "" })]);

  assert.deepEqual(
    problems.map((entry) => entry.field),
    ["name", "unlock"],
  );
  assert.ok(problems.every((entry) => entry.code === "empty_field"));
});

test("a confirmed cheat needs an input and two hostnames", () => {
  assert.deepEqual(
    validateDataset("cheat", [
      cheat({
        input: "Up, Up, Down, Down",
        inputStatus: "confirmed",
        sources: [
          { url: "https://example.com/gta6/cheats", checkedOn: "2026-11-22" },
          { url: "https://example.org/gta6/cheats", checkedOn: "2026-11-23" },
        ],
      }),
    ]),
    [],
  );

  const bare = validateDataset("cheat", [cheat({ inputStatus: "confirmed" })]);
  assert.deepEqual(
    bare.map((entry) => entry.code),
    ["confirmed_without_input", "confirmed_without_two_sources"],
  );
});

test("two sources on one hostname are not two independent sources", () => {
  const problems = validateDataset("cheat", [
    cheat({
      input: "Up, Up, Down, Down",
      inputStatus: "confirmed",
      sources: [
        { url: "https://example.com/gta6/cheats", checkedOn: "2026-11-22" },
        { url: "https://example.com/gta6/cheat-codes", checkedOn: "2026-11-23" },
      ],
    }),
  ]);

  assert.equal(problems.length, 1);
  assert.equal(problems[0].code, "confirmed_without_two_sources");
  assert.equal(problems[0].field, "sources");
});

test("a source with no hostname cannot be the second source of a cheat", () => {
  const problems = validateDataset("cheat", [
    cheat({
      input: "Up, Up, Down, Down",
      inputStatus: "confirmed",
      sources: [
        { url: "https://example.com/gta6/cheats", checkedOn: "2026-11-22" },
        { url: "example.org/gta6/cheats", checkedOn: "2026-11-23" },
      ],
    }),
  ]);

  assert.deepEqual(
    problems.map((entry) => entry.code),
    ["invalid_source_url", "confirmed_without_two_sources"],
  );
});

test("an unknown dataset kind throws Gta6DataError with a code", () => {
  assert.throws(
    () => validateDataset("vehicle" as "chapter", []),
    (error: unknown) => error instanceof Gta6DataError && error.code === "unknown_kind",
  );
});

test("validateFiles over nothing finds nothing", () => {
  assert.deepEqual(validateFiles([]), []);
});

test("validateFiles pools the chapter ids of every chapter file", () => {
  const files: DatasetFile[] = [
    {
      file: "data/missions/chapter-2.json",
      kind: "mission",
      entries: [mission({ id: "second-contact", chapterId: "leonida-keys", order: 1 })],
    },
    {
      file: "data/chapters.json",
      kind: "chapter",
      entries: [
        chapter(),
        chapter({ id: "leonida-keys", number: 2, title: "Leonida Keys" }),
      ],
    },
  ];

  assert.deepEqual(validateFiles(files), []);
});

test("a mission file checked with no chapter file reports every chapter as unknown", () => {
  const problems = validateFiles([
    {
      file: "data/missions/chapter-1.json",
      kind: "mission",
      entries: [mission(), mission({ id: "second-contact", order: 2 })],
    },
  ]);

  assert.equal(problems.length, 2);
  assert.ok(problems.every((entry) => entry.code === "unknown_chapter"));
  assert.ok(problems.every((entry) => entry.file === "data/missions/chapter-1.json"));
});

test("every problem of validateFiles carries the file it came from", () => {
  const problems = validateFiles([
    { file: "data/chapters.json", kind: "chapter", entries: [chapter({ sources: [] })] },
    {
      file: "data/requirements.json",
      kind: "requirement",
      entries: [requirement({ needed: 20, total: 18 })],
    },
  ]);

  assert.deepEqual(
    problems.map((entry) => [entry.file, entry.code]),
    [
      ["data/chapters.json", "missing_source"],
      ["data/requirements.json", "needed_over_total"],
    ],
  );
});

test("validateFiles throws on a file with an unknown kind", () => {
  const files = [
    { file: "data/vehicles.json", kind: "vehicle", entries: [] },
  ] as unknown as DatasetFile[];

  assert.throws(
    () => validateFiles(files),
    (error: unknown) => error instanceof Gta6DataError && error.code === "unknown_kind",
  );
});
