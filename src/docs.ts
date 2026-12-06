import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { loadChapters, loadCheatSet, loadMissions, loadRequirementSet } from "./data.ts";
import type {
  Chapter,
  Cheat,
  CheatSet,
  Mission,
  RequirementSet,
  Source,
} from "./schema.ts";
import { Gta6DataError } from "./validate.ts";

export type FaqData = {
  chapters: Chapter[];
  missions: Mission[];
  requirements: RequirementSet;
  cheats: CheatSet;
};

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const INTRO =
  "Every number in this FAQ is computed from the datasets in `data/`, so it cannot drift from them. `renderFaq()` in `src/docs.ts` renders it, and `npm run docs` writes it to `docs/faq.md`.";
const FAQ_START = "<!-- faq:start -->";
const FAQ_END = "<!-- faq:end -->";

export function loadFaqData(): FaqData {
  return {
    chapters: loadChapters(),
    missions: loadMissions(undefined, { includeOptional: true }),
    requirements: loadRequirementSet(),
    cheats: loadCheatSet(),
  };
}

function listOf(items: readonly string[]): string {
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function answerSources(sources: readonly Source[]): string[] {
  const latest = new Map<string, string>();

  for (const source of sources) {
    const seen = latest.get(source.url);

    if (seen === undefined || seen < source.checkedOn) {
      latest.set(source.url, source.checkedOn);
    }
  }

  return [
    "",
    "Sources:",
    "",
    ...[...latest]
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([url, checkedOn]) => `- <${url}>, checked on ${checkedOn}`),
  ];
}

function missionsAnswer(data: FaqData): string[] {
  const mandatory = data.missions.filter((entry) => !entry.optional);
  const optional = data.missions.filter((entry) => entry.optional);

  return [
    "### How many missions are in GTA 6?",
    "",
    `${mandatory.length} mandatory story missions, in ${data.chapters.length} chapters:`,
    "",
    "| Chapter | Title | Mandatory missions |",
    "| --- | --- | --- |",
    ...data.chapters.map(
      (chapter) =>
        `| ${chapter.number} | ${chapter.title} | ${chapter.mandatoryMissions} |`,
    ),
    `| | Total | ${mandatory.length} |`,
    "",
    `Some lists say ${mandatory.length + optional.length} instead. That total adds the ${optional.length} optional jobs this dataset keeps outside the mandatory counts, ${listOf(optional.map((entry) => entry.title))}.`,
    ...answerSources([
      ...data.chapters.flatMap((chapter) => chapter.sources),
      ...optional.flatMap((entry) => entry.sources),
    ]),
  ];
}

function chaptersAnswer(data: FaqData): string[] {
  const byLength = data.chapters
    .slice()
    .sort(
      (left, right) =>
        right.mandatoryMissions - left.mandatoryMissions || left.number - right.number,
    );
  const longest = byLength[0];
  const shortest = byLength[byLength.length - 1];

  return [
    "### How many chapters does GTA 6 have?",
    "",
    `${data.chapters.length}, played in story order:`,
    "",
    ...data.chapters.map(
      (chapter) =>
        `- Chapter ${chapter.number}, ${chapter.title}, ${chapter.mandatoryMissions} mandatory missions`,
    ),
    "",
    `Chapter ${longest.number} is the longest with ${longest.mandatoryMissions} mandatory missions, Chapter ${shortest.number} the shortest with ${shortest.mandatoryMissions}.`,
    ...answerSources(data.chapters.flatMap((chapter) => chapter.sources)),
  ];
}

function requirementsAnswer(data: FaqData): string[] {
  const set = data.requirements;
  const strict = set.requirements.filter((entry) => entry.strict);
  const lines = [
    "### What do you need for 100% completion in GTA 6?",
    "",
    `The dataset holds ${set.requirements.length} cross-checked requirements, ${strict.length} of them all or nothing, where what you need is everything there is:`,
    "",
    "| Requirement | Category | Needed | Total | Unit | All or nothing |",
    "| --- | --- | --- | --- | --- | --- |",
    ...set.requirements.map(
      (entry) =>
        `| ${entry.title} | ${entry.category} | ${entry.needed} | ${entry.total === null ? "unknown" : entry.total} | ${entry.unit} | ${entry.strict ? "yes" : "no"} |`,
    ),
  ];

  if (!set.complete) {
    lines.push(
      "",
      `The list is incomplete while \`data/requirements.json\` carries \`complete: false\`. ${set.note}`,
    );
  }

  return [...lines, ...answerSources(set.requirements.flatMap((entry) => entry.sources))];
}

function inputOf(cheat: Cheat): string {
  return cheat.inputStatus === "confirmed" && cheat.input !== null
    ? cheat.input
    : "unverified";
}

function cheatsAnswer(data: FaqData): string[] {
  const set = data.cheats;
  const unpublished = set.cheats.filter((entry) => inputOf(entry) === "unverified");

  return [
    "### Does GTA 6 have cheat codes?",
    "",
    `Yes, ${set.total} of them. ${set.unlock}`,
    "",
    `Input sequences are entered on the ${set.inputDevice} on ${listOf(set.platforms)}.${set.pcInputs ? "" : " There are no PC inputs in the dataset."}`,
    "",
    `The file lists the ${set.cheats.length} cheats reported to unlock when the story ends, not all ${set.total}:`,
    "",
    "| Cheat | Id | Unlock | Input |",
    "| --- | --- | --- | --- |",
    ...set.cheats.map(
      (entry) =>
        `| ${entry.name} | \`${entry.id}\` | ${entry.unlock} | ${inputOf(entry)} |`,
    ),
    "",
    `No input sequence is published for ${unpublished.length} of them: a sequence is printed only once two independent sources report the same one.`,
    ...answerSources([...set.sources, ...set.cheats.flatMap((entry) => entry.sources)]),
  ];
}

function pcAnswer(data: FaqData): string[] {
  const set = data.cheats;

  return [
    "### Is GTA 6 on PC?",
    "",
    set.pcInputs
      ? `\`data/cheats.json\` carries \`pcInputs: true\`, so the inputs it describes cover a PC version as well as ${listOf(set.platforms)}.`
      : `Not in this dataset. \`data/cheats.json\` carries \`pcInputs: false\` because no PC version is announced, and the inputs it describes are the ${listOf(set.platforms)} ones.`,
    "",
    "That is everything the dataset states about platforms, so nothing more is claimed here.",
    ...answerSources(set.sources),
  ];
}

export function renderFaq(data: FaqData): string {
  const lines = [
    "## GTA 6 FAQ",
    "",
    INTRO,
    "",
    ...missionsAnswer(data),
    "",
    ...chaptersAnswer(data),
    "",
    ...requirementsAnswer(data),
    "",
    ...cheatsAnswer(data),
    "",
    ...pcAnswer(data),
  ];

  return `${lines.join("\n")}\n`;
}

export function replaceFaqBlock(readme: string, faq: string): string {
  const start = readme.indexOf(FAQ_START);
  const end = readme.indexOf(FAQ_END);

  if (start === -1 || end === -1 || end < start) {
    throw new Gta6DataError(
      `the page carries no ${FAQ_START} ... ${FAQ_END} block to write the FAQ into`,
      "missing_faq_block",
    );
  }

  return `${readme.slice(0, start)}${FAQ_START}\n\n${faq}\n${readme.slice(end)}`;
}

function main(): void {
  const faq = renderFaq(loadFaqData());
  const readme = path.join(ROOT, "README.md");

  writeFileSync(path.join(ROOT, "docs", "faq.md"), faq);
  writeFileSync(readme, replaceFaqBlock(readFileSync(readme, "utf8"), faq));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
