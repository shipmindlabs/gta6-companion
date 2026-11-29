import type { Progress, ProgressData } from "./progress.ts";
import { summarize, whatsLeft } from "./progress.ts";
import type { Chapter, Mission } from "./schema.ts";

export type ExportFormat = "markdown" | "csv";

export type ExportOptions = {
  format: ExportFormat;
  spoilers?: boolean;
};

type Entry = {
  mission: Mission;
  item: string;
  id: string;
  done: boolean;
};

type Section = {
  chapter: Chapter;
  done: number;
  total: number;
  entries: Entry[];
};

const CRLF = "\r\n";
const CSV_HEADER: readonly string[] = [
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
// a cell opening with one of these is read as a formula by spreadsheet software
const FORMULA = /^[=+\-@]/;
const QUOTED = /[",\r\n]/;

function csvCell(value: string): string {
  const guarded = FORMULA.test(value) ? `'${value}` : value;
  return QUOTED.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

function csvRow(cells: readonly string[]): string {
  return `${cells.map(csvCell).join(",")}${CRLF}`;
}

function sectionsOf(
  progress: Progress,
  data: ProgressData,
  spoilers: boolean,
): Section[] {
  const nextId = whatsLeft(progress, data).nextMission?.id ?? null;
  const counts = summarize(progress, data).chapters;

  return data.chapters.map((chapter) => {
    const own = counts.find((entry) => entry.id === chapter.id);
    const missions = data.missions
      .filter((entry) => entry.chapterId === chapter.id)
      .slice()
      .sort(
        (left, right) =>
          Number(left.optional) - Number(right.optional) || left.order - right.order,
      );

    return {
      chapter,
      done: own?.done ?? 0,
      total: own?.total ?? 0,
      entries: missions.map((mission) => {
        const done = progress.missions[mission.id] !== undefined;
        const shown = spoilers || done || mission.id === nextId;

        return {
          mission,
          done,
          item: shown
            ? mission.title
            : `Chapter ${chapter.number}, mission ${mission.order}`,
          id: shown ? mission.id : "",
        };
      }),
    };
  });
}

function totalsOf(data: ProgressData): Map<string, number | null> {
  return new Map(data.requirements.map((entry) => [entry.id, entry.total]));
}

function markdown(progress: Progress, data: ProgressData, spoilers: boolean): string {
  const summary = summarize(progress, data);
  const totals = totalsOf(data);
  const lines = [
    "# GTA 6 100% checklist",
    "",
    `- Story: ${summary.story.done} of ${summary.story.total} missions done, ${summary.story.percent}%`,
    `- Requirements: ${summary.overall.metRequirements} of ${summary.overall.totalRequirements} met`,
  ];

  for (const section of sectionsOf(progress, data, spoilers)) {
    lines.push(
      "",
      `## Chapter ${section.chapter.number} - ${section.chapter.title} (${section.done} of ${section.total} done)`,
      "",
    );

    for (const entry of section.entries) {
      const tail = entry.mission.optional ? " (optional)" : "";
      lines.push(`- [${entry.done ? "x" : " "}] ${entry.item}${tail}`);
    }
  }

  lines.push(
    "",
    "## 100% requirements",
    "",
    "| Requirement | Category | Have | Needed | Total |",
    "| --- | --- | --- | --- | --- |",
  );

  for (const entry of summary.requirements) {
    const total = totals.get(entry.id);
    const shown = total === null || total === undefined ? "unknown" : String(total);
    lines.push(
      `| ${entry.title} | ${entry.category} | ${entry.have} | ${entry.needed} | ${shown} |`,
    );
  }

  return `${lines.join("\n")}\n`;
}

function csv(progress: Progress, data: ProgressData, spoilers: boolean): string {
  const summary = summarize(progress, data);
  const totals = totalsOf(data);
  const rows = [csvRow(CSV_HEADER)];

  for (const section of sectionsOf(progress, data, spoilers)) {
    for (const entry of section.entries) {
      rows.push(
        csvRow([
          entry.mission.optional ? "optional-mission" : "mission",
          section.chapter.title,
          String(entry.mission.order),
          entry.item,
          entry.id,
          entry.done ? "yes" : "no",
          "",
          "",
          "",
        ]),
      );
    }
  }

  for (const entry of summary.requirements) {
    const total = totals.get(entry.id);
    rows.push(
      csvRow([
        "requirement",
        entry.category,
        "",
        entry.title,
        entry.id,
        entry.met ? "yes" : "no",
        String(entry.have),
        String(entry.needed),
        total === null || total === undefined ? "" : String(total),
      ]),
    );
  }

  return rows.join("");
}

export function exportChecklist(
  progress: Progress,
  data: ProgressData,
  options: ExportOptions,
): string {
  const spoilers = options.spoilers === true;

  return options.format === "csv"
    ? csv(progress, data, spoilers)
    : markdown(progress, data, spoilers);
}
