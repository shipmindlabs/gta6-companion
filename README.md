# GTA 6 Companion - open data, 100% completion tracker and MCP server for Grand Theft Auto VI

## What is this

Open data and a small TypeScript toolkit for tracking 100% completion in Grand
Theft Auto VI: chapters, story missions, completion requirements and cheats.
The data is meant to be readable by both people and machines, so the same
entries are also served to AI assistants through the MCP server in
`src/mcp/server.ts` and the Agent Skill in `skills/`.

## Status

The complete story mission list, a first pass at the 100% requirements and the
cheat facts are in the repository:

- `data/chapters.json` - the five story chapters with their mandatory mission
  counts, 91 story missions in total.
- `data/missions/chapter-1.json` - the 22 mandatory missions of Chapter 1 in
  story order.
- `data/missions/chapter-2.json` - the 11 mandatory missions of Chapter 2 in
  story order.
- `data/missions/chapter-3.json` - the 26 mandatory missions of Chapter 3 in
  story order.
- `data/missions/chapter-4.json` - the 25 mandatory missions of Chapter 4 in
  story order.
- `data/missions/chapter-5.json` - the 7 mandatory missions of Chapter 5 in
  story order, ending the story.
- `data/missions/optional.json` - optional missions that sit outside the
  mandatory counts, currently the two jobs from Billy's questline.
- `data/requirements.json` - the 100% completion requirements cross-checked so
  far, with a `complete: false` flag while entries are missing.
- `data/cheats.json` - how cheats unlock, how many there are, and the four
  cheats reported to unlock when the story ends.
- `src/schema.ts` - plain types for `Source`, `Chapter`, `Mission`,
  `Requirement`, `RequirementSet`, `Cheat` and `CheatSet`.
- `src/validate.ts` - `validateDataset(kind, entries)`, which returns a list of
  problems instead of throwing, `validateFiles(files)`, which runs it over every
  file of the dataset, plus `Gta6DataError` for a bad dataset kind.
- `src/data.ts` - `loadChapters()`, `loadMissions(chapterNumber?, options?)`,
  `loadRequirements()`, `loadRequirementSet()`, `loadCheats()`,
  `loadCheatSet()` and `loadDatasetFiles()`, which read the JSON files from
  `data/`.
- `src/progress.ts` - the progress document and pure functions over it:
  `emptyProgress()`, `markMission()`, `unmarkMission()`, `setCount()`,
  `summarize()` and `whatsLeft()`.
- `src/search.ts` - `search(query, data, options?)` over missions, requirements
  and cheats, with one typo per word tolerated and spoilers left out on
  request.
- `src/export.ts` - `exportChecklist(progress, data, options)`, a printable
  checklist of the missions and the 100% requirements, as Markdown or as
  RFC 4180 CSV.
- `src/merge.ts` - `mergeProgress(a, b, data?)`, which folds the progress files
  of two devices into one without losing a completion.
- `src/tracker/log.ts` - the offline tracker state: an append-only action log,
  `reduce(log, data)` replaying it into a progress document, `parseLog()` and
  `serializeLog()`, a `StorageAdapter` with a `MemoryAdapter`, `TrackerStore`
  and `compact(log)`.
- `src/tracker/views.ts` - the view models the app screens render:
  `chapterList()`, `missionList()`, `requirementList()`, `homeSummary()` and
  the `LABELS` table their strings come from.
- `app/` - the Expo app (React Native, TypeScript), with its own
  `package.json`: Home, Chapters, Missions, Requirements and Settings screens
  over those view models and `TrackerStore`, run from source with
  `npx expo start`.
- `src/cli.ts` - the `gta6` command: `left`, `status`, `done`, `undo`, `set`,
  `missions`, `search`, `export`, `merge` and `validate`.
- `src/mcp/server.ts` - the `gta6-mcp` command: a Model Context Protocol server
  over stdio with four read tools and three write tools over the same progress
  file, or read-only when started with `--read-only`.
- `docs/mcp.md` - how to set the server up in Claude Code, Cursor and Codex.
- `src/docs.ts` - `renderFaq(data)`, which builds the FAQ from the datasets,
  and `npm run docs`, which writes it out.
- `docs/faq.md` - the generated FAQ: the mission, chapter, requirement and
  cheat counts, each answer with its sources.
- `skills/gta6-completion-tracker/SKILL.md` - the Agent Skill: when an assistant
  should use it and the rules it follows when answering about GTA 6.
- `src/skillcheck.ts` - `checkSkill(dir)`, which checks a skill folder's front
  matter and the `gta6` commands the skill names.
- `src/index.ts` - public entry point.
- `test/validate.test.ts`, `test/data.test.ts`, `test/progress.test.ts`,
  `test/cheats.test.ts`, `test/search.test.ts`, `test/export.test.ts`,
  `test/merge.test.ts`, `test/tracker.test.ts`, `test/views.test.ts`,
  `test/cli.test.ts`, `test/mcp.test.ts`, `test/docs.test.ts`,
  `test/skillcheck.test.ts` and `test/app.test.ts` - tests, run with `npm test`
  on Node >= 22.18.

## Usage

```ts
import {
  loadChapters,
  loadMissions,
  loadRequirements,
  validateDataset,
} from "gta6-companion";

const chapters = loadChapters();
const wholeStory = loadMissions();
const finale = loadMissions(5);
const chapterTwoWithSideJobs = loadMissions(2, { includeOptional: true });
const problems = validateDataset(
  "mission",
  wholeStory,
  chapters.map((chapter) => chapter.id),
);

const requirements = loadRequirements();
const allOrNothing = requirements.filter((entry) => entry.strict);
```

`loadMissions()` without an argument returns all 91 mandatory story missions in
chapter and story order. Optional missions are left out unless
`{ includeOptional: true }` is passed, so the mandatory counts in
`data/chapters.json` always match what you get back.

A requirement holds `needed` and `total` counts. `strict` is true when `needed`
equals `total`, so the requirement is all or nothing; `total` is `null` when no
total is reported for it. `loadRequirementSet()` returns the same entries plus
the `complete` flag and the note about what is still missing.

## Command line

`src/cli.ts` is the `gta6` command. Node runs it with type stripping, so there
is no build step: `npx gta6 left`, or `npm link` once and then `gta6 left`.

| Command | What it does |
| --- | --- |
| `gta6 left` | the next story mission and every unmet requirement |
| `gta6 status` | story and per-chapter progress, plus requirements met |
| `gta6 done <mission>` | marks a mission done, by id or exact title |
| `gta6 undo <mission>` | unmarks a mission |
| `gta6 set <requirement-id> <n>` | records how many of a requirement you have |
| `gta6 missions [chapter]` | lists missions, all of them or one chapter |
| `gta6 search <words>` | finds a mission, requirement or cheat by name |
| `gta6 export` | prints a printable checklist, as Markdown or as CSV |
| `gta6 merge <other-file>` | folds another device's progress file into yours |
| `gta6 validate` | checks every data file in `data/` |

```sh
gta6 done ch1-prologue
gta6 done "Gone Fishing"
gta6 set card-sets 9
gta6 missions 2 --spoilers
gta6 search cartel heist --spoilers
gta6 export --format csv --out checklist.csv
gta6 merge ~/Dropbox/gta6-phone.json
gta6 status --file ~/gta6.json
gta6 validate
```

The progress file is the `--file <path>` argument if given, else
`$GTA6_PROGRESS`, else `./gta6-progress.json`. It is created on the first write
and written atomically, to a temporary file that is renamed over the old one, so
a failed write leaves the previous file untouched.

A mission can be named by id (`ch1-gone-fishing`) or by its exact title,
case-insensitive (`gone fishing`). An unknown or ambiguous name exits with code
2 and lists the closest ids. Exit code 0 means the command ran, 1 means
`validate` found a problem or the progress file could not be read or written, 2
means the command line was wrong.

Mission titles are spoilers, so the titles of missions past the next unfinished
one are printed as `Chapter 3, mission 7` unless `--spoilers` is passed.

`gta6 validate` is the one command that reads the dataset instead of your
progress file. It runs `validateFiles()` over every file `loadDatasetFiles()`
collects and prints one line per problem, `data/chapters.json: ch1: sources:
every entry needs at least one source (missing_source)`, so the file, the entry
id, the field and the code are all on the line. It exits 1 when anything is
wrong and 0 with a count of the files and entries it checked when the dataset is
clean, which is what [CONTRIBUTING.md](CONTRIBUTING.md) asks you to run before
opening a pull request.

`run(argv, io)` in `src/cli.ts` returns `{code, out}` and takes every side
effect through its `io` argument, so `test/cli.test.ts` drives the commands
against an in-memory file map without spawning a process.

## Use it with an AI assistant

The MCP server answers from this repository and from the progress file you keep
with `gta6 done` and `gta6 set`, so an assistant can handle "What do I have left
for 100% in GTA 6?", "Which GTA 6 mission comes after Slam Dunk?" and "I just
finished Moses, tick it off."

[docs/mcp.md](docs/mcp.md) is the setup page: running the server from a clone
with no install and no build step, the progress file and read-only settings, and
ready-to-paste config snippets for Claude Code (`.mcp.json`), Cursor
(`mcp.json`) and Codex (`config.toml`).

The Agent Skill below is the other half: the MCP server gives an assistant the
data, the skill tells it how to answer from it.

## Agent Skill

`skills/gta6-completion-tracker/SKILL.md` is an Agent Skill, the instructions an
assistant loads when you ask about GTA 6 story missions, mission order, the 100%
completion requirements or your own progress. It says to answer from `data/` and
from the `gta6` command line, to withhold mission titles past where you are
unless you ask for spoilers, to cite the source and the `checkedOn` date behind
a count, to say a fact is not in the dataset instead of guessing, and never to
state a cheat sequence the data marks unverified.

Install it for Claude Code by copying the folder into a skills directory -
`~/.claude/skills/` for every project, or `.claude/skills/` inside one project:

```sh
mkdir -p ~/.claude/skills
cp -r skills/gta6-completion-tracker ~/.claude/skills/
```

A skill is a folder holding a `SKILL.md` whose front matter carries the `name`
and the `description` saying when to use it, so an agent that reads the same
format loads it from its own skills directory in the same way.

`checkSkill(dir)` in `src/skillcheck.ts` checks a skill folder and returns a
list of problems instead of throwing: the front matter must be there, `name`
must be lowercase words joined by hyphens and match the folder name,
`description` must be 1 to 1024 characters, and every `gta6 <command>` the file
names must be a command `src/cli.ts` implements, so the instructions cannot
drift from the command line.

```ts
import { checkSkill } from "gta6-companion";

checkSkill("skills/gta6-completion-tracker"); // []
```

A problem is `{code, field, message}`, where `code` is one of
`missing_skill_file`, `missing_front_matter`, `missing_name`, `invalid_name`,
`name_mismatch`, `missing_description`, `description_too_long` or
`unknown_command`. `test/skillcheck.test.ts` runs the check on the shipped skill
and on broken skills built in a temporary directory, and asserts that the
shipped skill names every command the command line implements.

## MCP server

`src/mcp/server.ts` is the `gta6-mcp` command: a Model Context Protocol server
over stdio, newline-delimited JSON-RPC 2.0, with no dependencies. It reads and
writes the same progress file as the CLI, so an assistant answers from the
checklist you keep with `gta6 done` and `gta6 set`, and can tick a mission off
for you when you ask it to.

```json
{
  "mcpServers": {
    "gta6-companion": {
      "command": "npx",
      "args": ["-y", "--package", "gta6-companion", "gta6-mcp"],
      "env": { "GTA6_PROGRESS": "/home/you/gta6.json" }
    }
  }
}
```

The progress file is picked the same way as in the CLI: `--file <path>` first,
then `$GTA6_PROGRESS`, then `./gta6-progress.json`. A missing file counts as an
empty progress document, so the first question already works.

| Tool | Arguments | What it returns |
| --- | --- | --- |
| `gta6_whats_left` | `spoilers?` | the next story mission and every unmet requirement |
| `gta6_status` | none | story and per-chapter progress, plus requirements met |
| `gta6_mission` | `query`, `spoilers?` | up to five matching missions with position and state |
| `gta6_requirements` | `onlyUnmet?` | requirements with `have`, `needed` and what is left |
| `gta6_mark_done` | `mission` | marks a mission done, with the new chapter and story counts |
| `gta6_undo` | `mission` | takes a mission back off the done list |
| `gta6_set_count` | `requirement`, `count` | records a requirement count and what is left of it |

Each tool declares a JSON Schema `inputSchema` and answers with a single text
content block. `gta6_mission` searches with `src/search.ts`, so one typo per
word is tolerated.

### The write tools

`gta6_mark_done`, `gta6_undo` and `gta6_set_count` change the progress file.
They name a mission the way the CLI does, by id (`ch2-moses`) or by its exact
title, case-insensitive (`moses`); an unknown or ambiguous name comes back as a
result with `isError: true` listing the candidates or the closest ids, never as
a protocol error. A requirement is named by its id from
`data/requirements.json`.

Each of them answers with the new summary line, `Chapter 2: 4 of 11, story 26
of 91`, and each is idempotent: marking a mission that is already done, undoing
one that was never marked, or setting a count to the value it already has writes
nothing and says so. That is what their annotations declare,
`destructiveHint: false` and `idempotentHint: true`. The write itself is the
atomic write of the CLI - a temporary file renamed over the old one - so a
failed write leaves the previous file untouched.

Started with `--read-only`, or with `GTA6_READ_ONLY=1` in the environment, the
server has no writer at all: `tools/list` leaves the three write tools out, and
a `tools/call` for one of them comes back with `isError: true` and says the
server was started read-only. The four read tools work as usual.

```json
{
  "mcpServers": {
    "gta6-companion": {
      "command": "npx",
      "args": ["-y", "--package", "gta6-companion", "gta6-mcp", "--read-only"],
      "env": { "GTA6_PROGRESS": "/home/you/gta6.json" }
    }
  }
}
```

### Protocol

The server handles `initialize`, `notifications/initialized`, `ping`,
`tools/list` and `tools/call`. The `protocolVersion` from `initialize` is echoed
back when it is one the server knows (`2025-06-18`, `2025-03-26`,
`2024-11-05`), otherwise the server answers with its own, `2025-06-18`.

An unknown method is `-32601`; a missing tool name, a wrongly typed argument or
a count that is not a whole number of 0 or more is `-32602`; and a line that is
not valid JSON is `-32700`. A tool that cannot do its work - an unreadable
progress file, a query that matches no mission, a server started read-only -
comes back as a normal result with `isError: true`, so the assistant can read
what went wrong instead of stopping at the protocol layer.

Mission titles are spoilers here too. `gta6_mission` prints only the position of
a mission past the next unfinished one (`Chapter 3, mission 26, story mission 59
of 91, not done, title withheld`) unless `spoilers: true` is passed, and
`gta6_whats_left` names the missions after the next one only with the same flag.

`handle(message, ctx)` is a pure function returning the response, or `null` for
a notification, and `ctx` carries the dataset, a `loadProgress` and - unless the
server is read-only - a `saveProgress`, so `test/mcp.test.ts` drives the whole
protocol, writes included, without spawning a process or touching a file.
`main()` only wires stdin and stdout and writes nothing but protocol messages to
stdout.

## Search

`src/search.ts` holds `search(query, data, options?)`, which finds a mission, a
requirement or a cheat by name. Matching is case-insensitive and ignores
punctuation and diacritics, so `Photo/Shoot`, `photo shoot` and `hèy arnöld`
all find their mission. One typo per word is tolerated, two swapped letters
included, because `editDistance()` is a Damerau-Levenshtein distance written in
the file itself; the package still has no dependencies.

```ts
import {
  loadChapters,
  loadCheats,
  loadMissions,
  loadRequirements,
  search,
} from "gta6-companion";

const data = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
  cheats: loadCheats(),
};

search("cartel heist", data); // the Chapter 3 finale, as a mission hit
search("gon fishing", data); // Gone Fishing, one edit away
search("flamingo", data, { kinds: ["requirement"] }); // cocaine-flamingos
search("cartel heist", data, { spoilerLimit: 58 }); // [], too far ahead
```

A hit is `{kind, id, title, chapter?, score}`, where `kind` is `"mission"`,
`"requirement"` or `"cheat"` and `chapter` is the chapter number, present for
missions only. Hits come back sorted by score, highest first:

| Score | Match |
| --- | --- |
| 100 | the query is the whole title, or the whole id |
| 80 | the title or the id starts with the query |
| 60 | every query word starts a word of the title |
| 40 or 39 | every query word is within one edit of a word of the title |

Equal scores are broken by the shorter title, then by id. `limit` caps how many
hits come back and defaults to 10, `kinds` narrows the search to some of the
three kinds, and `spoilerLimit` takes a story mission index and drops the
missions past it. An empty, blank or punctuation-only query returns `[]`.

`gta6 search <words>` passes the index of the next unfinished mission as the
`spoilerLimit`, so a search cannot name a title you have not reached yet;
`--spoilers` searches the whole story.

## Printable checklist

`src/export.ts` holds `exportChecklist(progress, data, options)`, which turns a
progress document into a checklist you can print or open in a spreadsheet.
`gta6 export` is the same function from the command line, writing to stdout
unless `--out <path>` names a file.

```sh
gta6 export > checklist.md
gta6 export --format csv --out checklist.csv
gta6 export --spoilers --out checklist.md
```

Markdown is one section per chapter with a task list, `- [x] Gone Fishing`,
followed by a table of the 100% requirements with their have, needed and total
counts. CSV is RFC 4180: the header row is
`kind,group,number,item,id,done,have,needed,total`, lines end with CRLF, and a
field is quoted when it holds a comma, a quote or a newline, so `Vice City,
Baby` and `Twist Wrist, Smash, Grab` survive a round trip. A cell that starts
with `=`, `+`, `-` or `@` is written with a leading apostrophe, so a title
cannot be read as a formula by a spreadsheet.

Mission titles are spoilers here too: without `--spoilers` the titles of
missions past the next unfinished one are replaced by their position, `Chapter
1, mission 3`, and their id is left out of the CSV, so a checklist can be
printed without reading ahead.

```ts
import { exportChecklist } from "gta6-companion";

exportChecklist(progress, data, { format: "markdown" });
exportChecklist(progress, data, { format: "csv", spoilers: true });
```

`--format` takes `md` or `markdown` and `csv`; anything else exits with code 2
and lists the formats it knows. A file that cannot be written exits with code 1
and leaves whatever was there alone.

## Two devices, one checklist

A player who ticks a mission off on a phone and sets a count on a laptop ends
up with two progress files. `src/merge.ts` holds
`mergeProgress(a, b, data?)`, which folds them into one without losing a
completion, and `gta6 merge <other-file>` is the same function from the command
line, reading the other file and writing the result over your own progress file.

```sh
gta6 merge ~/Dropbox/gta6-phone.json
gta6 merge gta6-laptop.json --file ~/gta6.json
```

```ts
import { mergeProgress } from "gta6-companion";

const { progress, unknown } = mergeProgress(phone, laptop, data);
```

- Missions are the union of both files, and a mission done on both keeps the
  earlier timestamp, so the date you first finished it survives.
- A count takes the higher of the two numbers, because a collectible count in
  the game never goes down.
- `updatedAt` is the later of the two.

The merge is commutative, associative and idempotent: the order of the files
does not matter, neither does how they are grouped, and merging a file into
itself or merging twice changes nothing. `test/merge.test.ts` asserts all three
over progress documents from a small seeded generator written in the test, so
the package still has no dependencies.

An id neither file's build knows - a mission or a requirement added to a newer
dataset - is kept in the merged document and reported in
`unknown {missions, counts}`, never dropped, so a file written by a newer build
survives a merge by an older one. `gta6 merge` prints those ids under the
summary. The ids are only reported when the dataset is passed; `mergeProgress(a,
b)` without it merges the same way and reports nothing.

A file whose `version` is higher than this build understands is refused with a
`Gta6DataError` carrying code `unsupported_version`, which `gta6 merge` reports
as exit code 1 and leaves both files untouched, rather than merging a document
it cannot read in full.

## Offline tracker state

`src/tracker/log.ts` is the state layer behind an offline tracker: nothing
overwrites a progress document, every change is an action appended to a log, and
the document is what replaying that log produces.

```ts
import { MemoryAdapter, TrackerStore } from "gta6-companion";

const store = await TrackerStore.open({
  data,
  storage: new MemoryAdapter(),
  device: "phone",
});

const stop = store.subscribe((progress) => render(progress));

await store.markDone("ch1-prologue");
await store.setCount("card-sets", 9);
store.progress.counts["card-sets"]; // 9
stop();
```

An action is `{type, id, value?, at, device}`, where `type` is `"mission/done"`,
`"mission/undo"` or `"count/set"`, `value` is the new count for `"count/set"`,
`at` is an ISO timestamp and `device` names where it was recorded.
`reduce(log, data)` replays a log into the progress document of
`src/progress.ts`, and it is deterministic: actions are sorted by `at`, ties
broken by `device` and then by the order they were appended, so two devices
whose logs are concatenated in any order replay to the same document. An undo
after a done leaves the mission open, and a mission done twice keeps the earlier
timestamp.

`TrackerStore.open({data, storage, device, now?})` loads the stored log and
replays it. `markDone()`, `undo()` and `setCount()` each append one action and
persist the whole log before the new document is published, so a document a
listener has seen is always on disk. `subscribe(listener)` returns the function
that stops it, and a refused action - an unknown requirement id, a fractional
count - leaves the log and the document untouched.

`StorageAdapter` is the whole interface a platform has to provide,
`{read(): Promise<string | null>, write(text): Promise<void>}`; `MemoryAdapter`
is the in-memory one, and a file or a mobile key-value store fits in a few
lines. The stored text is one JSON action per line, which `serializeLog()`
writes and `parseLog()` reads.

A stored log that cannot be read in full loads its valid prefix rather than
throwing the player's progress away: `parseLog(text)` returns `{log, dropped}`,
where `dropped` counts the lines from the first unreadable one - broken JSON, or
an object that is not an action - to the end of the text, and `store.dropped`
reports the same number after a load. The next append writes the prefix plus the
new action, so a truncated write costs the actions after the break and nothing
before it.

`compact(log)` rewrites a log to its minimal equivalent: one `mission/done` per
mission that is still done and the last `count/set` per requirement.
`reduce(compact(log), data)` equals `reduce(log, data)`, compacting twice
changes nothing, and `store.compact()` persists the shorter log.

## Tracker screens

`src/tracker/views.ts` turns a progress document into the rows a screen renders.
Every function is a pure function of `(progress, data, options?)`, so the app
holds no derived state of its own and a test can assert a screen without
rendering it.

```ts
import {
  chapterList,
  homeSummary,
  missionList,
  requirementList,
} from "gta6-companion";

const home = homeSummary(progress, data);
home.nextMission?.title; // "What's in the Bag?"
home.story; // { done: 22, total: 91, percent: 24 }

chapterList(progress, data); // one row per chapter, in story order
missionList(progress, data, "ch2"); // one chapter, its optional jobs last
requirementList(progress, data); // have, needed, remaining and a 0..1 fraction
```

- `chapterList(progress, data, options?)` returns
  `{id, number, title, done, total, percent, locked, accessibilityLabel}` per
  chapter. A chapter is `locked` while the one before it is unfinished, and a
  locked row carries `Chapter 4` in place of its title, so a chapter list cannot
  spoil a chapter name. `{spoilers: true}` unlocks and names every chapter.
- `missionList(progress, data, chapterId, options?)` returns
  `{id, chapterId, number, title, checked, accessibilityLabel}`, the mandatory
  missions in story order followed by the optional jobs of the chapter. A
  mission keeps its title while it is done or is the next one to play; past that
  the title is its position, `Chapter 3 mission 7`, unless spoilers are on. An
  unknown chapter id throws a `Gta6DataError` with code `unknown_chapter`.
- `requirementList(progress, data)` adds `fraction` and `met` to the requirement
  entries of `summarize()`. `fraction` is `have / needed` clamped to 0..1, so a
  progress bar can take it as it is even when a count runs past what is needed.
- `homeSummary(progress, data)` returns the next mission as a row, the story
  `{done, total, percent}`, `requirementsMet` and `requirementsTotal`.
  `nextMission` is the mission `whatsLeft()` points at, and `null` once every
  story mission is done.

Every row carries a non-empty `accessibilityLabel` - `Gone Fishing, completed`,
`Chapter 3 mission 7, not completed`, `Card sets, 6 of 15 sets, 9 to go` - built
from the exported `LABELS` table at the top of the file. The labels are plain
English strings with `{name}` placeholders and nothing else in the file holds a
string a player reads, so translating the screens means replacing one table.

## The tracker app

`app/` is an Expo app (React Native, TypeScript) over the same data and the same
tracker. It is run from source, from a clone of this repository, and it keeps
its own `package.json`, so the root package stays dependency-free and `npm test`
here neither installs nor imports it.

```sh
cd app
npm install
npx expo start
```

Five screens, all pure views over `src/tracker/views.ts` and `TrackerStore`:

- **Home** - the next story mission, how much of the story is done and how many
  of the 100% requirements are met, with a button that ticks the next mission
  off.
- **Chapters** - one row per chapter with its mission count, percentage and a
  progress bar. A chapter whose predecessor is unfinished is listed by number
  only.
- **Missions** - the missions of one chapter in story order, its optional jobs
  last. A tap ticks a mission off, a long press takes it back off the list.
- **Requirements** - the 100% requirements with a stepper per row, stepping by
  one, or by a thousand for the counts measured in dollars.
- **Settings** - the spoilers switch, an export that hands the Markdown
  checklist to the system share sheet, and a reset that asks for a confirmation
  before it erases anything.

The tab bar holds Home, Chapters, Requirements and Settings; the missions of a
chapter open from the chapter list, and a back link returns to it.

Progress is the action log of `src/tracker/log.ts`, stored through a
`StorageAdapter` backed by AsyncStorage in `app/src/storage.ts`. The app makes
no network requests at all, and the Settings screen says so. Every touchable
carries the `accessibilityRole` it plays and the `accessibilityLabel` the view
model built.

`test/app.test.ts` checks the folder from the outside: the files it holds, that
nothing in it imports outside `app/`, `src/tracker` and `src/index`, that the
dependencies are pinned to exact versions and that no source calls a network
API. [app/README.md](app/README.md) is the page for running it.

## GTA 6 mission list

| Chapter | Title | Mandatory missions |
| --- | --- | --- |
| 1 | Just Like Paradise | 22 |
| 2 | Paradise Lost | 11 |
| 3 | Tits Ass Drug Money | 26 |
| 4 | Vice City, Baby | 25 |
| 5 | Top of the World, Ma | 7 |
| | Total | 91 |

The total of 91 counts mandatory story missions only; some guides also count
Billy's two optional jobs, Thrillbillies and Twist Wrist, Smash, Grab, which is
where the total of 93 comes from.

The source below also states that GTA 6 has no mission replay at launch, so a
finished story mission cannot be played again from the pause menu; a checklist
is the only way to keep track of what you have already done.

### Chapter 1 - Just Like Paradise

Mission titles are spoilers. Skip the tables if you would rather meet the story
in game.

| # | Mission | Id |
| --- | --- | --- |
| 1 | Prologue | `ch1-prologue` |
| 2 | Gone Fishing | `ch1-gone-fishing` |
| 3 | Gear Up | `ch1-gear-up` |
| 4 | Just a Scratch | `ch1-just-a-scratch` |
| 5 | Lab Fees | `ch1-lab-fees` |
| 6 | Unwanted Attention | `ch1-unwanted-attention` |
| 7 | Pipework | `ch1-pipework` |
| 8 | Hey Arnold! | `ch1-hey-arnold` |
| 9 | Island Dreams | `ch1-island-dreams` |
| 10 | Feng Shui | `ch1-feng-shui` |
| 11 | Coming Home | `ch1-coming-home` |
| 12 | Buck Me | `ch1-buck-me` |
| 13 | Clean Up After Donnie | `ch1-clean-up-after-donnie` |
| 14 | Down to Earth | `ch1-down-to-earth` |
| 15 | Clear Skies | `ch1-clear-skies` |
| 16 | Day Release | `ch1-day-release` |
| 17 | Swamped | `ch1-swamped` |
| 18 | Don Gone | `ch1-don-gone` |
| 19 | Recalibration | `ch1-recalibration` |
| 20 | Tourist Trap | `ch1-tourist-trap` |
| 21 | Home Sweet Home | `ch1-home-sweet-home` |
| 22 | Discharge Time | `ch1-discharge-time` |

### Chapter 2 - Paradise Lost

| # | Mission | Id |
| --- | --- | --- |
| 1 | What's in the Bag? | `ch2-whats-in-the-bag` |
| 2 | Ambulance Chaser | `ch2-ambulance-chaser` |
| 3 | Just Moved In | `ch2-just-moved-in` |
| 4 | Girls' Trip | `ch2-girls-trip` |
| 5 | Moses | `ch2-moses` |
| 6 | Daily Driver | `ch2-daily-driver` |
| 7 | Slam Dunk | `ch2-slam-dunk` |
| 8 | Breakfast Run | `ch2-breakfast-run` |
| 9 | Coffee Break | `ch2-coffee-break` |
| 10 | Afternoon Delight | `ch2-afternoon-delight` |
| 11 | Checking Out | `ch2-checking-out` |

Optional jobs from Billy's questline, available around Chapter 2:

| Mission | Id |
| --- | --- |
| Thrillbillies | `ch2-thrillbillies` |
| Twist Wrist, Smash, Grab | `ch2-twist-wrist-smash-grab` |

### Chapter 3 - Tits Ass Drug Money

| # | Mission | Id |
| --- | --- | --- |
| 1 | Welcome to Vice City | `ch3-welcome-to-vice-city` |
| 2 | Dealer's Choice | `ch3-dealers-choice` |
| 3 | Meet the Heders | `ch3-meet-the-heders` |
| 4 | Dubious Provenance | `ch3-dubious-provenance` |
| 5 | Mami Knows Best | `ch3-mami-knows-best` |
| 6 | South Leonida Real Estate | `ch3-south-leonida-real-estate` |
| 7 | Tyrone | `ch3-tyrone` |
| 8 | Here, Kitty Kitty | `ch3-here-kitty-kitty` |
| 9 | Car Service | `ch3-car-service` |
| 10 | Top Billing | `ch3-top-billing` |
| 11 | Boobie Time | `ch3-boobie-time` |
| 12 | First Impressions | `ch3-first-impressions` |
| 13 | Caught Slipping | `ch3-caught-slipping` |
| 14 | Crosstown Traffic | `ch3-crosstown-traffic` |
| 15 | Credit Check | `ch3-credit-check` |
| 16 | Steal the Zorrusso for Randy | `ch3-steal-the-zorrusso-for-randy` |
| 17 | Sinfrontera National Bank | `ch3-sinfrontera-national-bank` |
| 18 | Security Expert | `ch3-security-expert` |
| 19 | Ride or Die | `ch3-ride-or-die` |
| 20 | Company Property | `ch3-company-property` |
| 21 | The Missing Link | `ch3-the-missing-link` |
| 22 | Safe Word | `ch3-safe-word` |
| 23 | Cooties | `ch3-cooties` |
| 24 | Bricked Up | `ch3-bricked-up` |
| 25 | Hidden Charges | `ch3-hidden-charges` |
| 26 | The Cartel Heist | `ch3-the-cartel-heist` |

### Chapter 4 - Vice City, Baby

| # | Mission | Id |
| --- | --- | --- |
| 1 | Ocean Beach | `ch4-ocean-beach` |
| 2 | Another Life | `ch4-another-life` |
| 3 | Company Cars | `ch4-company-cars` |
| 4 | Lawyer Up | `ch4-lawyer-up` |
| 5 | Party Hard | `ch4-party-hard` |
| 6 | Heavy Lifting | `ch4-heavy-lifting` |
| 7 | Photo/Shoot | `ch4-photo-shoot` |
| 8 | Making Gainz | `ch4-making-gainz` |
| 9 | Watch It | `ch4-watch-it` |
| 10 | Cash Injections | `ch4-cash-injections` |
| 11 | Amateur Hour | `ch4-amateur-hour` |
| 12 | Dirty Work | `ch4-dirty-work` |
| 13 | Too Much Baggage | `ch4-too-much-baggage` |
| 14 | Adventures in Babysitting | `ch4-adventures-in-babysitting` |
| 15 | Fresh Evidence | `ch4-fresh-evidence` |
| 16 | Power Play | `ch4-power-play` |
| 17 | Child's Play | `ch4-childs-play` |
| 18 | Headliners | `ch4-headliners` |
| 19 | Close Surveillance | `ch4-close-surveillance` |
| 20 | Delivery Method | `ch4-delivery-method` |
| 21 | Team Building | `ch4-team-building` |
| 22 | Fully Catered | `ch4-fully-catered` |
| 23 | VCIA Takedown | `ch4-vcia-takedown` |
| 24 | Sunset | `ch4-sunset` |
| 25 | Starting From Zero | `ch4-starting-from-zero` |

### Chapter 5 - Top of the World, Ma

| # | Mission | Id |
| --- | --- | --- |
| 1 | Bird in the Hand | `ch5-bird-in-the-hand` |
| 2 | Taking Liberties | `ch5-taking-liberties` |
| 3 | VC Baby | `ch5-vc-baby` |
| 4 | Doggie Bag | `ch5-doggie-bag` |
| 5 | Operation Savage Glory | `ch5-operation-savage-glory` |
| 6 | Protective Custody | `ch5-protective-custody` |
| 7 | The End of the Road | `ch5-the-end-of-the-road` |

Source for the chapter and mission lists and for the mission replay note,
checked on 2026-11-22:
<https://www.g2a.com/news/gta-6-news/gta-6-mission-and-chapter-list/>

## GTA 6 100% completion requirements

This table is generated from `data/requirements.json`. "All or nothing" marks
the requirements where `needed` equals `total`, so nothing can be skipped. A
total of "unknown" means the guides report what you need without reporting how
much exists in the game.

| Requirement | Category | Needed | Total | Unit | All or nothing |
| --- | --- | --- | --- | --- | --- |
| Card sets | collectibles | 15 | 18 | sets | no |
| Kenton treasure sets | collectibles | 5 | 7 | sets | no |
| Underwater discoveries | collectibles | 33 | 33 | discoveries | yes |
| WAiNK location scans | collectibles | 100 | unknown | scans | no |
| Magazines, books and comics | collectibles | 30 | 34 | items | no |
| Meditation spots | collectibles | 15 | 18 | spots | no |
| Cocaine flamingos | collectibles | 100 | 125 | flamingos | no |
| Discovered styles | collections | 70 | 79 | styles | no |
| Unique playlists | collections | 2 | 2 | playlists | yes |
| Base-model vehicles scanned | collections | 200 | 277 | vehicles | no |
| Standard-issue weapons discovered | collections | 50 | 66 | weapons | no |
| Animals studied | collections | 100 | 255 | animals | no |
| Gang operations | crime | 39 | 39 | operations | yes |
| Bank jobs | crime | 22 | 22 | jobs | yes |
| Payday loan jobs | crime | 7 | 7 | jobs | yes |
| Vaults | crime | 8 | 8 | vaults | yes |
| Shooting range gold medals | activities | 42 | 42 | medals | yes |
| Drone time trials | activities | 42 | 42 | trials | yes |
| Bret's target decks | activities | 15 | 15 | decks | yes |
| Fenced narcotics | fencing | 100000 | unknown | usd | no |
| Fenced jewellery | fencing | 100000 | unknown | usd | no |
| Fenced marked bills | fencing | 250000 | unknown | usd | no |
| Fenced vehicles | fencing | 200000 | unknown | usd | no |

The list is incomplete on purpose: launch guides count 35 requirements for 100%
completion, and `data/requirements.json` holds the 23 entries cross-checked
against both sources so far, which is why the file carries `complete: false`.
The remaining entries are left out until they can be checked, never guessed.

Sources for the requirements, both checked on 2026-11-22:
<https://www.pushsquare.com/guides/gta-6-100percent-completion-checklist> and
<https://gtaside.com/tips/gta6/100-percent-completion/>

## GTA 6 cheat codes

GTA 6 has 61 cheats, and none of them can be used from the start. A Cheats entry
appears in the Progress tab of the pause menu after the final story mission, so
cheats become available only once the story is finished. Input sequences are
entered on the D-pad and are the same on PlayStation 5 and Xbox Series X|S.
There are no PC inputs, because no PC version is announced.

Four cheats are reported to unlock when the story ends:

| Cheat | Id | Unlock | Input |
| --- | --- | --- | --- |
| $250,000 | `cash-250000` | story-complete | unverified |
| Unlimited Focus | `unlimited-focus` | story-complete | unverified |
| Attack Force | `attack-force` | story-complete | unverified |
| Cycle Weather | `cycle-weather` | story-complete | unverified |

Launch guides disagree on several button sequences, so this dataset publishes a
sequence only when two independent sources report the same one. Until then
`input` is `null`, `inputStatus` is `"unverified"`, and no sequence is printed
here either. `validateDataset("cheat", entries)` enforces the rule: an
`inputStatus` of `"confirmed"` needs a non-null `input` and at least two sources
on different hostnames, otherwise the entry comes back as a problem
(`confirmed_without_input` or `confirmed_without_two_sources`).

`data/cheats.json` keeps the counts and the unlock note next to the entries, so
`loadCheatSet()` returns `total`, `usableFromStart`, `unlock`, `inputDevice`,
`platforms` and `pcInputs` along with the four cheats, while `loadCheats()`
returns the entries alone. The file holds the four cheats that unlock with the
story, not all 61.

```ts
import { loadCheatSet, loadCheats, validateDataset } from "gta6-companion";

const set = loadCheatSet();
set.total; // 61
set.usableFromStart; // false

const cheats = loadCheats();
const published = cheats.filter((entry) => entry.inputStatus === "confirmed");
const problems = validateDataset("cheat", cheats);
```

Sources for the cheats, both checked on 2026-11-22:
<https://www.redbull.com/us-en/gta-6-cheat-codes> and
<https://www.pcguide.com/news/gta-6-cheat-codes-list-for-playstation-5-xbox-series-xs-and-how-to-unlock-them/>

## GTA 6 progress tracker

`src/progress.ts` holds the progress document and pure functions over it. It
reads and writes nothing, so you keep the document wherever you like and pass
it back in; the repository ignores `progress.local.json` if you want to keep one
next to the code.

```json
{
  "version": 1,
  "updatedAt": "2026-11-24T18:20:00.000Z",
  "missions": {
    "ch1-prologue": "2026-11-23T20:10:00.000Z",
    "ch1-gone-fishing": "2026-11-24T18:20:00.000Z"
  },
  "counts": {
    "card-sets": 9,
    "vaults": 8
  }
}
```

- `version` is `1`.
- `updatedAt` and the mission values are ISO timestamps. A mission key means the
  mission is done; marking it again keeps the first timestamp.
- `missions` keys are mission ids from `data/missions/`. Optional missions can be
  marked, but only mandatory missions count toward the story total.
- `counts` maps requirement ids from `data/requirements.json` to how many you
  have. A requirement that is not in `counts` counts as 0.

```ts
import {
  emptyProgress,
  loadChapters,
  loadMissions,
  loadRequirements,
  markMission,
  setCount,
  summarize,
  whatsLeft,
} from "gta6-companion";

const data = {
  chapters: loadChapters(),
  missions: loadMissions(),
  requirements: loadRequirements(),
};

let progress = emptyProgress();
progress = markMission(progress, "ch1-prologue");
progress = setCount(progress, "vaults", 8, data);

const summary = summarize(progress, data);
summary.story; // { done: 1, total: 91, percent: 1 }
const left = whatsLeft(progress, data);
left.nextMission?.id; // "ch1-gone-fishing"
```

`markMission()`, `unmarkMission()` and `setCount()` return a new document and
take the timestamp to record as their last argument, which defaults to now.
`setCount()` also takes the dataset so it can refuse an unknown requirement id
(`Gta6DataError` with code `unknown_id`) as well as a negative or fractional
count (code `invalid_count`).

`summarize()` returns story `{done, total, percent}`, a `{done, total}` entry per
chapter, a `{have, needed, remaining, met}` entry per requirement and
`overall {metRequirements, totalRequirements}`. A count above `needed` is met
with `remaining` 0. Percentages are integers, floored, and never reach 100 while
a mission is missing: 90 of 91 missions is 98 percent.

`whatsLeft()` returns the next unfinished mission in story order, or `null` once
the story is done, plus every unmet requirement with the smallest `remaining`
first.

<!-- faq:start -->

## GTA 6 FAQ

Every number in this FAQ is computed from the datasets in `data/`, so it cannot drift from them. `renderFaq()` in `src/docs.ts` renders it, and `npm run docs` writes it to `docs/faq.md`.

### How many missions are in GTA 6?

91 mandatory story missions, in 5 chapters:

| Chapter | Title | Mandatory missions |
| --- | --- | --- |
| 1 | Just Like Paradise | 22 |
| 2 | Paradise Lost | 11 |
| 3 | Tits Ass Drug Money | 26 |
| 4 | Vice City, Baby | 25 |
| 5 | Top of the World, Ma | 7 |
| | Total | 91 |

Some lists say 93 instead. That total adds the 2 optional jobs this dataset keeps outside the mandatory counts, Thrillbillies and Twist Wrist, Smash, Grab.

Sources:

- <https://www.g2a.com/news/gta-6-news/gta-6-mission-and-chapter-list/>, checked on 2026-11-22

### How many chapters does GTA 6 have?

5, played in story order:

- Chapter 1, Just Like Paradise, 22 mandatory missions
- Chapter 2, Paradise Lost, 11 mandatory missions
- Chapter 3, Tits Ass Drug Money, 26 mandatory missions
- Chapter 4, Vice City, Baby, 25 mandatory missions
- Chapter 5, Top of the World, Ma, 7 mandatory missions

Chapter 3 is the longest with 26 mandatory missions, Chapter 5 the shortest with 7.

Sources:

- <https://www.g2a.com/news/gta-6-news/gta-6-mission-and-chapter-list/>, checked on 2026-11-22

### What do you need for 100% completion in GTA 6?

The dataset holds 23 cross-checked requirements, 9 of them all or nothing, where what you need is everything there is:

| Requirement | Category | Needed | Total | Unit | All or nothing |
| --- | --- | --- | --- | --- | --- |
| Card sets | collectibles | 15 | 18 | sets | no |
| Kenton treasure sets | collectibles | 5 | 7 | sets | no |
| Underwater discoveries | collectibles | 33 | 33 | discoveries | yes |
| WAiNK location scans | collectibles | 100 | unknown | scans | no |
| Magazines, books and comics | collectibles | 30 | 34 | items | no |
| Meditation spots | collectibles | 15 | 18 | spots | no |
| Cocaine flamingos | collectibles | 100 | 125 | flamingos | no |
| Discovered styles | collections | 70 | 79 | styles | no |
| Unique playlists | collections | 2 | 2 | playlists | yes |
| Base-model vehicles scanned | collections | 200 | 277 | vehicles | no |
| Standard-issue weapons discovered | collections | 50 | 66 | weapons | no |
| Animals studied | collections | 100 | 255 | animals | no |
| Gang operations | crime | 39 | 39 | operations | yes |
| Bank jobs | crime | 22 | 22 | jobs | yes |
| Payday loan jobs | crime | 7 | 7 | jobs | yes |
| Vaults | crime | 8 | 8 | vaults | yes |
| Shooting range gold medals | activities | 42 | 42 | medals | yes |
| Drone time trials | activities | 42 | 42 | trials | yes |
| Bret's target decks | activities | 15 | 15 | decks | yes |
| Fenced narcotics | fencing | 100000 | unknown | usd | no |
| Fenced jewellery | fencing | 100000 | unknown | usd | no |
| Fenced marked bills | fencing | 250000 | unknown | usd | no |
| Fenced vehicles | fencing | 200000 | unknown | usd | no |

The list is incomplete while `data/requirements.json` carries `complete: false`. Launch guides list 35 requirements for 100% completion. This file holds the 23 entries cross-checked against both sources so far; the rest are left out until they can be checked, never guessed.

Sources:

- <https://gtaside.com/tips/gta6/100-percent-completion/>, checked on 2026-11-22
- <https://www.pushsquare.com/guides/gta-6-100percent-completion-checklist>, checked on 2026-11-22

### Does GTA 6 have cheat codes?

Yes, 61 of them. A Cheats entry appears in the Progress tab of the pause menu after the final story mission, so no cheat can be used from the start.

Input sequences are entered on the d-pad on PlayStation 5 and Xbox Series X|S. There are no PC inputs in the dataset.

The file lists the 4 cheats reported to unlock when the story ends, not all 61:

| Cheat | Id | Unlock | Input |
| --- | --- | --- | --- |
| $250,000 | `cash-250000` | story-complete | unverified |
| Unlimited Focus | `unlimited-focus` | story-complete | unverified |
| Attack Force | `attack-force` | story-complete | unverified |
| Cycle Weather | `cycle-weather` | story-complete | unverified |

No input sequence is published for 4 of them: a sequence is printed only once two independent sources report the same one.

Sources:

- <https://www.pcguide.com/news/gta-6-cheat-codes-list-for-playstation-5-xbox-series-xs-and-how-to-unlock-them/>, checked on 2026-11-22
- <https://www.redbull.com/us-en/gta-6-cheat-codes>, checked on 2026-11-22

### Is GTA 6 on PC?

Not in this dataset. `data/cheats.json` carries `pcInputs: false` because no PC version is announced, and the inputs it describes are the PlayStation 5 and Xbox Series X|S ones.

That is everything the dataset states about platforms, so nothing more is claimed here.

Sources:

- <https://www.pcguide.com/news/gta-6-cheat-codes-list-for-playstation-5-xbox-series-xs-and-how-to-unlock-them/>, checked on 2026-11-22
- <https://www.redbull.com/us-en/gta-6-cheat-codes>, checked on 2026-11-22

<!-- faq:end -->

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) is the page for adding or correcting data:
what an entry may state, the public `https` source and the `checkedOn` date every
entry carries, why mission titles are spoilers, why a cheat sequence needs two
independent sources, and the `npm test`, `npm run docs` and `npx gta6 validate`
to run before opening a pull request.

## Data policy

- Facts only: ids, titles, ordering, counts and requirements.
- Every entry cites a public source and the date it was checked (`checkedOn`).
- No walkthrough text is copied from other sites.
- Spoilers are marked, so a reader can opt out of story details.
- A cheat input sequence is published only when two independent sources agree.

## Disclaimer

This is an unofficial fan project. It is not affiliated with or endorsed by
Rockstar Games or Take-Two Interactive. Grand Theft Auto and GTA are their
trademarks. No game assets are included in this repository.

---

Maintained by [Shipmind Labs](https://shipmindlabs.com).
