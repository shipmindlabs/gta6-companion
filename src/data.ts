import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type {
  Chapter,
  Cheat,
  CheatSet,
  Mission,
  Requirement,
  RequirementSet,
} from "./schema.ts";
import type { DatasetFile } from "./validate.ts";
import { Gta6DataError } from "./validate.ts";

const DATA_DIR = fileURLToPath(new URL("../data/", import.meta.url));
const MISSION_FILE = /^chapter-(\d+)\.json$/;
const OPTIONAL_FILE = "optional.json";

export type LoadMissionsOptions = {
  includeOptional?: boolean;
};

function readJson<T>(...segments: string[]): T {
  const raw = readFileSync(path.join(DATA_DIR, ...segments), "utf8");
  return JSON.parse(raw) as T;
}

function chapterNumberOf(fileName: string): number {
  return Number(MISSION_FILE.exec(fileName)?.[1]);
}

function missionFiles(): string[] {
  return readdirSync(path.join(DATA_DIR, "missions"))
    .filter((name) => MISSION_FILE.test(name))
    .sort((left, right) => chapterNumberOf(left) - chapterNumberOf(right));
}

export function loadChapters(): Chapter[] {
  return readJson<Chapter[]>("chapters.json");
}

export function loadMissions(
  chapterNumber?: number,
  options: LoadMissionsOptions = {},
): Mission[] {
  const files = missionFiles();
  const optional =
    options.includeOptional === true
      ? readJson<Mission[]>("missions", OPTIONAL_FILE)
      : [];

  if (chapterNumber === undefined) {
    const mandatory = files.flatMap((name) => readJson<Mission[]>("missions", name));
    return [...mandatory, ...optional];
  }

  const wanted = `chapter-${chapterNumber}.json`;
  if (!files.includes(wanted)) {
    throw new Gta6DataError(
      `no mission data for chapter ${chapterNumber}`,
      "unknown_chapter",
    );
  }

  const mandatory = readJson<Mission[]>("missions", wanted);
  const chapterId = mandatory[0]?.chapterId;

  return [
    ...mandatory,
    ...optional.filter((entry) => entry.chapterId === chapterId),
  ];
}

export function loadRequirementSet(): RequirementSet {
  return readJson<RequirementSet>("requirements.json");
}

export function loadRequirements(): Requirement[] {
  return loadRequirementSet().requirements;
}

export function loadCheatSet(): CheatSet {
  return readJson<CheatSet>("cheats.json");
}

export function loadCheats(): Cheat[] {
  return loadCheatSet().cheats;
}

export function loadDatasetFiles(): DatasetFile[] {
  return [
    { file: "data/chapters.json", kind: "chapter", entries: loadChapters() },
    ...missionFiles().map((name) => ({
      file: `data/missions/${name}`,
      kind: "mission" as const,
      entries: readJson<Mission[]>("missions", name),
    })),
    {
      file: `data/missions/${OPTIONAL_FILE}`,
      kind: "mission",
      entries: readJson<Mission[]>("missions", OPTIONAL_FILE),
    },
    { file: "data/requirements.json", kind: "requirement", entries: loadRequirements() },
    { file: "data/cheats.json", kind: "cheat", entries: loadCheats() },
  ];
}
