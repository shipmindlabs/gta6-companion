import { loadChapters, loadCheats, loadMissions, loadRequirements } from "./data.ts";
import type { Source } from "./schema.ts";
import type { DatasetKind } from "./validate.ts";

const DAY = 86_400_000;
const DEFAULT_STALE_AFTER_DAYS = 90;

export type SourcedEntry = {
  id: string;
  sources: Source[];
};

export type SourceGroup = {
  kind: DatasetKind;
  entries: SourcedEntry[];
};

export type SourceRef = {
  kind: DatasetKind;
  id: string;
};

export type SourceUse = {
  url: string;
  host: string;
  checkedOn: string;
  kinds: DatasetKind[];
  entries: number;
  ageInDays: number;
  stale: boolean;
};

export type SourceReportOptions = {
  today?: string;
  staleAfterDays?: number;
};

export type SourceReport = {
  sources: SourceUse[];
  hosts: string[];
  entries: number;
  singleSourced: SourceRef[];
  oldestCheckedOn: string | null;
  newestCheckedOn: string | null;
  stale: SourceUse[];
};

type Tally = {
  url: string;
  host: string;
  checkedOn: string;
  kinds: Set<DatasetKind>;
  entries: number;
};

function hostOf(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

function dayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY;
}

export function sourceReport(
  groups: readonly SourceGroup[],
  options: SourceReportOptions = {},
): SourceReport {
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const staleAfterDays = options.staleAfterDays ?? DEFAULT_STALE_AFTER_DAYS;
  const todayDay = dayNumber(today);

  const tallies = new Map<string, Tally>();
  const singleSourced: SourceRef[] = [];
  let entries = 0;

  for (const group of groups) {
    for (const entry of group.entries) {
      entries += 1;
      const hosts = new Set<string>();

      for (const source of entry.sources) {
        const host = hostOf(source.url);
        hosts.add(host);

        const found = tallies.get(source.url);
        if (found === undefined) {
          tallies.set(source.url, {
            url: source.url,
            host,
            checkedOn: source.checkedOn,
            kinds: new Set([group.kind]),
            entries: 1,
          });
          continue;
        }

        found.kinds.add(group.kind);
        found.entries += 1;
        // the earliest check wins, so an age is never flattered by a newer one
        if (source.checkedOn < found.checkedOn) {
          found.checkedOn = source.checkedOn;
        }
      }

      if (hosts.size < 2) {
        singleSourced.push({ kind: group.kind, id: entry.id });
      }
    }
  }

  const sources = [...tallies.values()]
    .map((tally) => {
      const ageInDays = Math.max(0, Math.round(todayDay - dayNumber(tally.checkedOn)));

      return {
        url: tally.url,
        host: tally.host,
        checkedOn: tally.checkedOn,
        kinds: [...tally.kinds].sort(),
        entries: tally.entries,
        ageInDays,
        stale: ageInDays > staleAfterDays,
      };
    })
    .sort(
      (left, right) => right.entries - left.entries || left.url.localeCompare(right.url),
    );

  const dates = sources.map((use) => use.checkedOn).sort();

  return {
    sources,
    hosts: [...new Set(sources.map((use) => use.host))].sort(),
    entries,
    singleSourced,
    oldestCheckedOn: dates[0] ?? null,
    newestCheckedOn: dates[dates.length - 1] ?? null,
    stale: sources.filter((use) => use.stale),
  };
}

export function loadSourceGroups(): SourceGroup[] {
  return [
    { kind: "chapter", entries: loadChapters() },
    { kind: "mission", entries: loadMissions(undefined, { includeOptional: true }) },
    { kind: "requirement", entries: loadRequirements() },
    { kind: "cheat", entries: loadCheats() },
  ];
}
