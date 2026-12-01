import type { Progress, ProgressData } from "../progress.ts";
import { summarize, whatsLeft } from "../progress.ts";
import type { Mission } from "../schema.ts";
import { Gta6DataError } from "../validate.ts";

export type ViewOptions = {
  spoilers?: boolean;
};

export const LABELS = {
  chapterPlaceholder: "Chapter {number}",
  chapterRow: "{title}, {done} of {total} missions, {percent} percent",
  chapterLockedRow: "{title}, locked, {done} of {total} missions",
  missionPlaceholder: "Chapter {chapter} mission {number}",
  missionRow: "{title}, {state}",
  missionCompleted: "completed",
  missionNotCompleted: "not completed",
  requirementRow: "{title}, {have} of {needed} {unit}, {remaining} to go",
  requirementMetRow: "{title}, {have} of {needed} {unit}, done",
  homeNext: "Next mission: {title}",
  homeStoryComplete: "Story complete",
  homeStory: "Story {percent} percent, {done} of {total} missions",
  homeRequirements: "{met} of {total} requirements met",
} as const;

export type LabelKey = keyof typeof LABELS;

export type ChapterRow = {
  id: string;
  number: number;
  title: string;
  done: number;
  total: number;
  percent: number;
  locked: boolean;
  accessibilityLabel: string;
};

export type MissionRow = {
  id: string;
  chapterId: string;
  number: number;
  title: string;
  checked: boolean;
  accessibilityLabel: string;
};

export type RequirementRow = {
  id: string;
  title: string;
  category: string;
  unit: string;
  have: number;
  needed: number;
  remaining: number;
  // have / needed, clamped to 0..1 so a progress bar can take it as it is
  fraction: number;
  met: boolean;
  accessibilityLabel: string;
};

export type HomeSummary = {
  nextMission: MissionRow | null;
  story: {
    done: number;
    total: number;
    percent: number;
  };
  requirementsMet: number;
  requirementsTotal: number;
  accessibilityLabel: string;
};

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole: string, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

function percentOf(done: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.floor((done / total) * 100));
}

function missionsOf(data: ProgressData, chapterId: string): Mission[] {
  return data.missions
    .filter((entry) => entry.chapterId === chapterId)
    .slice()
    .sort(
      (left, right) =>
        Number(left.optional) - Number(right.optional) || left.order - right.order,
    );
}

function missionRow(
  mission: Mission,
  chapterNumber: number,
  checked: boolean,
  named: boolean,
): MissionRow {
  const title = named
    ? mission.title
    : fill(LABELS.missionPlaceholder, {
        chapter: chapterNumber,
        number: mission.order,
      });

  return {
    id: mission.id,
    chapterId: mission.chapterId,
    number: mission.order,
    title,
    checked,
    accessibilityLabel: fill(LABELS.missionRow, {
      title,
      state: checked ? LABELS.missionCompleted : LABELS.missionNotCompleted,
    }),
  };
}

export function chapterList(
  progress: Progress,
  data: ProgressData,
  options: ViewOptions = {},
): ChapterRow[] {
  const spoilers = options.spoilers === true;
  const chapters = summarize(progress, data)
    .chapters.slice()
    .sort((left, right) => left.number - right.number);
  const rows: ChapterRow[] = [];
  let previousFinished = true;

  for (const entry of chapters) {
    const locked = !spoilers && !previousFinished;
    const title = locked
      ? fill(LABELS.chapterPlaceholder, { number: entry.number })
      : entry.title;
    const percent = percentOf(entry.done, entry.total);

    rows.push({
      id: entry.id,
      number: entry.number,
      title,
      done: entry.done,
      total: entry.total,
      percent,
      locked,
      accessibilityLabel: fill(locked ? LABELS.chapterLockedRow : LABELS.chapterRow, {
        title,
        done: entry.done,
        total: entry.total,
        percent,
      }),
    });

    previousFinished = entry.done >= entry.total;
  }

  return rows;
}

export function missionList(
  progress: Progress,
  data: ProgressData,
  chapterId: string,
  options: ViewOptions = {},
): MissionRow[] {
  const chapter = data.chapters.find((entry) => entry.id === chapterId);
  if (chapter === undefined) {
    throw new Gta6DataError(`unknown chapter id: "${chapterId}"`, "unknown_chapter");
  }

  const spoilers = options.spoilers === true;
  const nextId = whatsLeft(progress, data).nextMission?.id ?? null;

  return missionsOf(data, chapterId).map((mission) => {
    const checked = progress.missions[mission.id] !== undefined;

    return missionRow(
      mission,
      chapter.number,
      checked,
      spoilers || checked || mission.id === nextId,
    );
  });
}

export function requirementList(
  progress: Progress,
  data: ProgressData,
): RequirementRow[] {
  return summarize(progress, data).requirements.map((entry) => {
    const fraction =
      entry.needed <= 0 ? 1 : Math.min(1, Math.max(0, entry.have / entry.needed));

    return {
      id: entry.id,
      title: entry.title,
      category: entry.category,
      unit: entry.unit,
      have: entry.have,
      needed: entry.needed,
      remaining: entry.remaining,
      fraction,
      met: entry.met,
      accessibilityLabel: fill(
        entry.met ? LABELS.requirementMetRow : LABELS.requirementRow,
        {
          title: entry.title,
          have: entry.have,
          needed: entry.needed,
          unit: entry.unit,
          remaining: entry.remaining,
        },
      ),
    };
  });
}

export function homeSummary(progress: Progress, data: ProgressData): HomeSummary {
  const summary = summarize(progress, data);
  const next = whatsLeft(progress, data).nextMission;
  const numbers = new Map(data.chapters.map((entry) => [entry.id, entry.number]));
  const nextMission =
    next === null
      ? null
      : missionRow(next, numbers.get(next.chapterId) ?? 0, false, true);

  const nextLabel =
    nextMission === null
      ? LABELS.homeStoryComplete
      : fill(LABELS.homeNext, { title: nextMission.title });
  const storyLabel = fill(LABELS.homeStory, {
    percent: summary.story.percent,
    done: summary.story.done,
    total: summary.story.total,
  });
  const requirementsLabel = fill(LABELS.homeRequirements, {
    met: summary.overall.metRequirements,
    total: summary.overall.totalRequirements,
  });

  return {
    nextMission,
    story: summary.story,
    requirementsMet: summary.overall.metRequirements,
    requirementsTotal: summary.overall.totalRequirements,
    accessibilityLabel: `${nextLabel}. ${storyLabel}. ${requirementsLabel}`,
  };
}
