import assert from "node:assert/strict";
import { test } from "node:test";

import type { Io } from "../src/cli.ts";
import { run } from "../src/cli.ts";
import { loadChapters, loadMissions, loadRequirements } from "../src/data.ts";
import { exportChecklist } from "../src/export.ts";
import type { ProgressData } from "../src/progress.ts";
import { emptyProgress, markMission, setCount } from "../src/progress.ts";

const NOW = "2026-11-25T12:00:00.000Z";
const HEADER = [
  "kind",
  "group",
  "number",
  "item",
  "id",
  "done",
  "have",
  "needed",
  "total",
];

const data: ProgressData = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let index = 0;

  while (index < text.length) {
    const char = text[index];

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 2;
          continue;
        }
        quoted = false;
        index += 1;
        continue;
      }
      cell += char;
      index += 1;
      continue;
    }

    if (char === '"' && cell === "") {
      quoted = true;
      index += 1;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      index += 1;
      continue;
    }
    if (char === "\r" && text[index + 1] === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      index += 2;
      continue;
    }

    cell += char;
    index += 1;
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function fakeIo(failWrite = false): { io: Io; files: Map<string, string> } {
  const files = new Map<string, string>();

  return {
    files,
    io: {
      env: {},
      now: () => NOW,
      data: { ...data, cheats: [] },
      readFile: (file) => files.get(file) ?? null,
      writeFile: (file, body) => {
        if (failWrite) {
          throw new Error("no space left on device");
        }
        files.set(file, body);
      },
      rename: (from, to) => {
        files.set(to, files.get(from) ?? "");
        files.delete(from);
      },
      remove: (file) => {
        files.delete(file);
      },
    },
  };
}

test("a title with a comma survives a round trip through the csv", () => {
  const text = exportChecklist(emptyProgress(NOW), data, {
    format: "csv",
    spoilers: true,
  });

  assert.ok(text.endsWith("\r\n"));
  assert.ok(!/[^\r]\n/.test(text), "the csv should use CRLF line endings only");
  assert.match(text, /"Vice City, Baby"/);
  assert.match(text, /"Twist Wrist, Smash, Grab"/);

  const rows = parseCsv(text);
  assert.deepEqual(rows[0], HEADER);
  assert.equal(rows.length, 1 + data.missions.length + data.requirements.length);

  const byId = new Map(rows.slice(1).map((row) => [row[4], row]));

  assert.deepEqual(byId.get("ch4-ocean-beach"), [
    "mission",
    "Vice City, Baby",
    "1",
    "Ocean Beach",
    "ch4-ocean-beach",
    "no",
    "",
    "",
    "",
  ]);
  assert.deepEqual(byId.get("ch2-twist-wrist-smash-grab"), [
    "optional-mission",
    "Paradise Lost",
    "13",
    "Twist Wrist, Smash, Grab",
    "ch2-twist-wrist-smash-grab",
    "no",
    "",
    "",
    "",
  ]);
  assert.deepEqual(byId.get("card-sets"), [
    "requirement",
    "collectibles",
    "",
    "Card sets",
    "card-sets",
    "no",
    "0",
    "15",
    "18",
  ]);
  assert.equal(byId.get("fenced-narcotics")?.[8], "");
});

test("a cell that would read as a formula is written as text", () => {
  const tricky: ProgressData = {
    chapters: [
      {
        id: "ch1",
        number: 1,
        title: "=Just Like Paradise",
        mandatoryMissions: 2,
        sources: [],
      },
    ],
    missions: [
      {
        id: "ch1-formula",
        chapterId: "ch1",
        order: 1,
        title: "=cmd|' /C calc'!A0",
        optional: false,
        sources: [],
      },
      {
        id: "ch1-minus",
        chapterId: "ch1",
        order: 2,
        title: "-Gone Fishing",
        optional: false,
        sources: [],
      },
    ],
    requirements: [
      {
        id: "at-signs",
        category: "collectibles",
        title: "@mentions",
        needed: 2,
        total: 3,
        unit: "signs",
        strict: false,
        sources: [],
      },
      {
        id: "plus-ones",
        category: "collectibles",
        title: "+1 bonuses",
        needed: 1,
        total: 1,
        unit: "bonuses",
        strict: true,
        sources: [],
      },
    ],
  };

  const rows = parseCsv(
    exportChecklist(emptyProgress(NOW), tricky, { format: "csv", spoilers: true }),
  ).slice(1);

  assert.deepEqual(
    rows.map((row) => row[3]),
    ["'=cmd|' /C calc'!A0", "'-Gone Fishing", "'@mentions", "'+1 bonuses"],
  );
  assert.deepEqual(
    rows.slice(0, 2).map((row) => row[1]),
    ["'=Just Like Paradise", "'=Just Like Paradise"],
  );
});

test("markdown keeps titles past the next mission to themselves", () => {
  const progress = markMission(emptyProgress(NOW), "ch1-prologue", NOW);
  const plain = exportChecklist(progress, data, { format: "markdown" });

  assert.match(plain, /^# GTA 6 100% checklist$/m);
  assert.match(plain, /- Story: 1 of 91 missions done, 1%/);
  assert.match(plain, /^## Chapter 1 - Just Like Paradise \(1 of 22 done\)$/m);
  assert.match(plain, /- \[x\] Prologue/);
  assert.match(plain, /- \[ \] Gone Fishing/);
  assert.match(plain, /- \[ \] Chapter 1, mission 3/);
  assert.ok(!plain.includes("Gear Up"));
  assert.match(plain, /\| Card sets \| collectibles \| 0 \| 15 \| 18 \|/);
  assert.match(plain, /\| Fenced narcotics \| fencing \| 0 \| 100000 \| unknown \|/);

  const spoiled = exportChecklist(progress, data, {
    format: "markdown",
    spoilers: true,
  });

  assert.match(spoiled, /- \[ \] Gear Up/);
  assert.ok(!spoiled.includes("Chapter 1, mission 3"));
  assert.match(spoiled, /- \[ \] Twist Wrist, Smash, Grab \(optional\)/);
});

test("a fully complete progress prints every box checked", () => {
  let progress = emptyProgress(NOW);

  for (const mission of data.missions) {
    progress = markMission(progress, mission.id, NOW);
  }
  for (const requirement of data.requirements) {
    progress = setCount(progress, requirement.id, requirement.needed, data, NOW);
  }

  const markdown = exportChecklist(progress, data, { format: "markdown" });

  assert.ok(!markdown.includes("- [ ]"));
  assert.equal(markdown.match(/- \[x\] /g)?.length, data.missions.length);
  assert.match(markdown, /- Story: 91 of 91 missions done, 100%/);
  assert.ok(
    markdown.includes(
      `- Requirements: ${data.requirements.length} of ${data.requirements.length} met`,
    ),
  );

  const rows = parseCsv(exportChecklist(progress, data, { format: "csv" })).slice(1);
  assert.ok(rows.every((row) => row[5] === "yes"));
});

test("gta6 export writes the checklist to stdout or to --out", () => {
  const { io, files } = fakeIo();

  run(["done", "ch1-prologue"], io);

  const markdown = run(["export"], io);
  assert.equal(markdown.code, 0);
  assert.match(markdown.out, /# GTA 6 100% checklist/);
  assert.match(markdown.out, /- \[x\] Prologue/);

  const csv = run(["export", "--format", "csv", "--out", "checklist.csv"], io);
  assert.equal(csv.code, 0);
  assert.match(csv.out, /Wrote the csv checklist to checklist\.csv/);
  assert.match(files.get("checklist.csv") ?? "", /^kind,group,number,item,id,/);

  const bad = run(["export", "--format", "pdf"], io);
  assert.equal(bad.code, 2);
  assert.match(bad.out, /unknown format: "pdf"/);

  const failing = run(["export", "--out", "checklist.md"], fakeIo(true).io);
  assert.equal(failing.code, 1);
  assert.match(failing.out, /could not write checklist\.md/);
});
