import assert from "node:assert/strict";
import { test } from "node:test";

import { loadChapters, loadMissions, loadRequirements } from "../src/data.ts";
import type { ProgressData } from "../src/progress.ts";
import { whatsLeft } from "../src/progress.ts";
import type { Action } from "../src/tracker/log.ts";
import {
  MemoryAdapter,
  TrackerStore,
  compact,
  parseLog,
  reduce,
  serializeLog,
} from "../src/tracker/log.ts";
import { Gta6DataError } from "../src/validate.ts";

const data: ProgressData = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
};

const NOW = "2026-11-30T12:00:00.000Z";
const T = {
  a: "2026-11-28T09:00:00.000Z",
  b: "2026-11-28T10:00:00.000Z",
  c: "2026-11-28T11:00:00.000Z",
  d: "2026-11-28T12:00:00.000Z",
  e: "2026-11-28T13:00:00.000Z",
  f: "2026-11-28T14:00:00.000Z",
};

function done(id: string, at: string, device: string): Action {
  return { type: "mission/done", id, at, device };
}

function undo(id: string, at: string, device: string): Action {
  return { type: "mission/undo", id, at, device };
}

function set(id: string, value: number, at: string, device: string): Action {
  return { type: "count/set", id, value, at, device };
}

test("an undo after a done leaves the mission open", () => {
  const log = [done("ch1-prologue", T.a, "phone"), undo("ch1-prologue", T.b, "phone")];
  const after = reduce(log, data, NOW);

  assert.equal(after.missions["ch1-prologue"], undefined);
  assert.equal(whatsLeft(after, data).nextMission?.id, "ch1-prologue");

  const again = reduce([...log, done("ch1-prologue", T.c, "phone")], data, NOW);
  assert.equal(again.missions["ch1-prologue"], T.c);
});

test("a mission done twice keeps the first timestamp", () => {
  const twice = reduce(
    [done("ch1-prologue", T.b, "laptop"), done("ch1-prologue", T.a, "phone")],
    data,
    NOW,
  );

  assert.equal(twice.missions["ch1-prologue"], T.a);
});

test("replay does not depend on the order two devices' actions are appended", () => {
  const phone = [
    done("ch1-prologue", T.b, "phone"),
    done("ch1-gone-fishing", T.d, "phone"),
    set("card-sets", 3, T.e, "phone"),
  ];
  const laptop = [
    set("card-sets", 9, T.a, "laptop"),
    done("ch1-prologue", T.c, "laptop"),
    undo("ch1-gone-fishing", T.f, "laptop"),
  ];

  const expected = reduce([...phone, ...laptop], data, NOW);

  assert.deepEqual(expected, {
    version: 1,
    updatedAt: T.e,
    missions: { "ch1-prologue": T.b },
    counts: { "card-sets": 3 },
  });

  for (const order of [
    [...laptop, ...phone],
    [phone[0], laptop[0], phone[1], laptop[1], phone[2], laptop[2]],
    [...phone, ...laptop].reverse(),
  ]) {
    assert.equal(
      JSON.stringify(reduce(order, data, NOW)),
      JSON.stringify(expected),
      "a different append order replayed to a different document",
    );
  }
});

test("compaction rewrites the log without changing the replay", () => {
  const log = [
    done("ch1-prologue", T.a, "phone"),
    done("ch1-gone-fishing", T.b, "phone"),
    undo("ch1-gone-fishing", T.c, "phone"),
    done("ch1-gone-fishing", T.d, "laptop"),
    set("card-sets", 3, T.e, "phone"),
    set("card-sets", 9, T.f, "laptop"),
  ];
  const minimal = compact(log);

  assert.deepEqual(minimal, [
    done("ch1-prologue", T.a, "phone"),
    done("ch1-gone-fishing", T.d, "laptop"),
    set("card-sets", 9, T.f, "laptop"),
  ]);
  assert.deepEqual(reduce(minimal, data, NOW), reduce(log, data, NOW));
  assert.deepEqual(compact(minimal), minimal);
});

test("a log round trips through its stored text", () => {
  const log = [done("ch1-prologue", T.a, "phone"), set("card-sets", 9, T.b, "phone")];
  const parsed = parseLog(serializeLog(log));

  assert.deepEqual(parsed.log, log);
  assert.equal(parsed.dropped, 0);
  assert.deepEqual(parseLog(""), { log: [], dropped: 0 });
});

test("a corrupted log loads its valid prefix and reports the dropped lines", async () => {
  const kept = [done("ch1-prologue", T.a, "phone"), set("card-sets", 9, T.b, "phone")];
  const text = [
    JSON.stringify(kept[0]),
    JSON.stringify(kept[1]),
    '{"type":"mission/done",',
    JSON.stringify(done("ch1-gear-up", T.c, "phone")),
  ]
    .map((line) => `${line}\n`)
    .join("");

  const parsed = parseLog(text);
  assert.deepEqual(parsed.log, kept);
  assert.equal(parsed.dropped, 2);

  const notAnAction = parseLog(
    `${serializeLog(kept)}{"type":"mission/explode","id":"x","at":"${T.c}","device":"phone"}\n`,
  );
  assert.deepEqual(notAnAction.log, kept);
  assert.equal(notAnAction.dropped, 1);

  const storage = new MemoryAdapter(text);
  const store = await TrackerStore.open({
    data,
    storage,
    device: "phone",
    now: () => NOW,
  });

  assert.equal(store.dropped, 2);
  assert.equal(store.progress.missions["ch1-prologue"], T.a);
  assert.equal(store.progress.counts["card-sets"], 9);

  await store.markDone("ch1-gear-up");
  assert.equal(parseLog(storage.text ?? "").log.length, 3);
});

test("the store persists after every action and tells its subscribers", async () => {
  const storage = new MemoryAdapter();
  let tick = 0;
  const store = await TrackerStore.open({
    data,
    storage,
    device: "phone",
    now: () => new Date(Date.UTC(2026, 10, 28, 9, tick++)).toISOString(),
  });

  const seen: number[] = [];
  const stop = store.subscribe((progress) => {
    seen.push(Object.keys(progress.missions).length);
  });

  await store.markDone("ch1-prologue");
  assert.equal(parseLog(storage.text ?? "").log.length, 1);

  await store.setCount("card-sets", 9);
  assert.equal(store.progress.counts["card-sets"], 9);
  assert.deepEqual(seen, [1, 1]);

  stop();
  await store.undo("ch1-prologue");
  assert.deepEqual(seen, [1, 1]);
  assert.equal(store.progress.missions["ch1-prologue"], undefined);
  assert.equal(store.log.length, 3);

  await assert.rejects(
    () => store.setCount("golden-skulls", 4),
    (error: unknown) => error instanceof Gta6DataError && error.code === "unknown_id",
  );
  assert.equal(store.log.length, 3);

  const reloaded = await TrackerStore.open({ data, storage, device: "laptop" });
  assert.deepEqual(reloaded.log, store.log);
  assert.deepEqual(reloaded.progress, store.progress);
  assert.equal(reloaded.dropped, 0);
});
