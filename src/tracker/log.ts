import type { Progress, ProgressData } from "../progress.ts";
import { emptyProgress, markMission, setCount, unmarkMission } from "../progress.ts";
import { Gta6DataError } from "../validate.ts";

export type ActionType = "mission/done" | "mission/undo" | "count/set";

export type Action = {
  type: ActionType;
  id: string;
  // the new count, for "count/set" only
  value?: number;
  at: string;
  device: string;
};

export type StorageAdapter = {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
};

export type ParsedLog = {
  log: Action[];
  // lines dropped, from the first unreadable one to the end of the text
  dropped: number;
};

export type TrackerListener = (progress: Progress) => void;

export type TrackerStoreOptions = {
  data: ProgressData;
  storage: StorageAdapter;
  device: string;
  now?: () => string;
};

const TYPES: readonly string[] = ["mission/done", "mission/undo", "count/set"];

function nowIso(): string {
  return new Date().toISOString();
}

function compareText(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  return left > right ? 1 : 0;
}

function isAction(value: unknown): value is Action {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const entry = value as Record<string, unknown>;
  const typed = typeof entry.type === "string" && TYPES.includes(entry.type);
  const named = typeof entry.id === "string" && entry.id !== "";
  const stamped =
    typeof entry.at === "string" &&
    entry.at !== "" &&
    typeof entry.device === "string" &&
    entry.device !== "";
  const counted =
    entry.type !== "count/set" ||
    (Number.isInteger(entry.value) && (entry.value as number) >= 0);

  return typed && named && stamped && counted;
}

function sortLog(log: readonly Action[]): Action[] {
  return log
    .map((action, index) => ({ action, index }))
    .sort(
      (left, right) =>
        compareText(left.action.at, right.action.at) ||
        compareText(left.action.device, right.action.device) ||
        left.index - right.index,
    )
    .map((entry) => entry.action);
}

function apply(progress: Progress, action: Action, data: ProgressData): Progress {
  if (action.type === "mission/done") {
    return markMission(progress, action.id, action.at);
  }

  if (action.type === "mission/undo") {
    return unmarkMission(progress, action.id, action.at);
  }

  if (action.value === undefined) {
    throw new Gta6DataError(
      `a "count/set" action for "${action.id}" carries no value`,
      "invalid_action",
    );
  }

  return setCount(progress, action.id, action.value, data, action.at);
}

export function compact(log: readonly Action[]): Action[] {
  const missions = new Map<string, Action>();
  const counts = new Map<string, Action>();

  for (const action of sortLog(log)) {
    if (action.type === "mission/done") {
      if (!missions.has(action.id)) {
        missions.set(action.id, action);
      }
    } else if (action.type === "mission/undo") {
      missions.delete(action.id);
    } else {
      counts.set(action.id, action);
    }
  }

  return sortLog([...missions.values(), ...counts.values()]);
}

export function reduce(
  log: readonly Action[],
  data: ProgressData,
  now: string = nowIso(),
): Progress {
  // replaying the minimal log keeps updatedAt off the actions a compaction drops
  const minimal = compact(log);
  let progress = emptyProgress(now);

  for (const action of minimal) {
    progress = apply(progress, action, data);
  }

  return { ...progress, updatedAt: minimal[minimal.length - 1]?.at ?? now };
}

export function serializeLog(log: readonly Action[]): string {
  return log.map((action) => `${JSON.stringify(action)}\n`).join("");
}

export function parseLog(text: string): ParsedLog {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const log: Action[] = [];

  for (const [index, line] of lines.entries()) {
    let parsed: unknown;

    try {
      parsed = JSON.parse(line);
    } catch {
      return { log, dropped: lines.length - index };
    }

    if (!isAction(parsed)) {
      return { log, dropped: lines.length - index };
    }

    log.push(parsed);
  }

  return { log, dropped: 0 };
}

export class MemoryAdapter implements StorageAdapter {
  #text: string | null;

  constructor(text: string | null = null) {
    this.#text = text;
  }

  get text(): string | null {
    return this.#text;
  }

  async read(): Promise<string | null> {
    return this.#text;
  }

  async write(text: string): Promise<void> {
    this.#text = text;
  }
}

export class TrackerStore {
  #data: ProgressData;
  #storage: StorageAdapter;
  #device: string;
  #now: () => string;
  #log: Action[] = [];
  #progress: Progress;
  #dropped = 0;
  #listeners = new Set<TrackerListener>();

  constructor(options: TrackerStoreOptions) {
    this.#data = options.data;
    this.#storage = options.storage;
    this.#device = options.device;
    this.#now = options.now ?? nowIso;
    this.#progress = emptyProgress(this.#now());
  }

  static async open(options: TrackerStoreOptions): Promise<TrackerStore> {
    const store = new TrackerStore(options);
    await store.load();
    return store;
  }

  get progress(): Progress {
    return this.#progress;
  }

  get log(): readonly Action[] {
    return this.#log;
  }

  get dropped(): number {
    return this.#dropped;
  }

  async load(): Promise<ParsedLog> {
    const text = await this.#storage.read();
    const parsed = text === null ? { log: [], dropped: 0 } : parseLog(text);

    this.#log = parsed.log;
    this.#dropped = parsed.dropped;
    this.#progress = reduce(this.#log, this.#data, this.#now());

    return parsed;
  }

  markDone(missionId: string): Promise<Progress> {
    return this.append({
      type: "mission/done",
      id: missionId,
      at: this.#now(),
      device: this.#device,
    });
  }

  undo(missionId: string): Promise<Progress> {
    return this.append({
      type: "mission/undo",
      id: missionId,
      at: this.#now(),
      device: this.#device,
    });
  }

  setCount(requirementId: string, count: number): Promise<Progress> {
    return this.append({
      type: "count/set",
      id: requirementId,
      value: count,
      at: this.#now(),
      device: this.#device,
    });
  }

  async append(action: Action): Promise<Progress> {
    const log = [...this.#log, action];
    const progress = reduce(log, this.#data, this.#now());

    await this.#storage.write(serializeLog(log));

    this.#log = log;
    this.#dropped = 0;
    this.#progress = progress;
    this.#notify();

    return progress;
  }

  async compact(): Promise<Progress> {
    const log = compact(this.#log);
    const progress = reduce(log, this.#data, this.#now());

    await this.#storage.write(serializeLog(log));

    this.#log = log;
    this.#progress = progress;
    this.#notify();

    return progress;
  }

  subscribe(listener: TrackerListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  #notify(): void {
    for (const listener of this.#listeners) {
      listener(this.#progress);
    }
  }
}
