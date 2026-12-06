# Contributing GTA 6 data

This repository is a dataset first - chapters, story missions, 100% completion
requirements and cheats for Grand Theft Auto VI - with a TypeScript toolkit
that reads it. Adding or correcting data is the most useful contribution there
is, and the rules below are what keeps the data worth trusting.

The data lives in `data/`: `chapters.json`, one file per chapter under
`data/missions/` plus `data/missions/optional.json`, `requirements.json` and
`cheats.json`. The fields are the plain types in `src/schema.ts`.

## One fact per entry

An entry states facts: an id, a title, a position in the story, a count, what a
requirement needs. Nothing else - no advice, no route, no opinion, no "fastest
way to do this". If a fact does not fit a field of `src/schema.ts`, it does not
go in; open an issue about the field instead of improvising one.

Ids are kebab-case and stable: `ch3-the-cartel-heist`, `card-sets`. An id is
what a progress file and an assistant refer to, so renaming one is a breaking
change and needs a reason.

## A public https source and the date you checked it

Every entry carries at least one source:

```json
"sources": [
  { "url": "https://www.example.com/gta-6-mission-list", "checkedOn": "2026-11-22" }
]
```

- `url` is a page anyone can open, over `https`. A screenshot, a Discord
  message, a paywalled page or "someone told me" is not a source.
- `checkedOn` is the calendar date you opened that page, `YYYY-MM-DD`, not the
  date the page was published and not the date of the pull request.

When you correct an entry, update `checkedOn` to the day you checked it, and
replace a source that no longer states the fact rather than leaving it there.

## No copied walkthrough prose

Do not paste sentences from a guide, a wiki or Rockstar's own pages. The
dataset holds names, numbers and ordering, which are facts and not anyone's
prose. A `note` is yours to write, in one or two plain sentences; if the only
way you can state something is by quoting a guide, it does not belong here.

No game assets either: no images, no audio, no text dumps.

## Mission titles are spoilers

Mission titles are facts, so they live in `data/missions/`, but nothing may
print one to a player who has not reached it. The CLI, the MCP server, the
export, the app screens and the Agent Skill all hide the title of a mission
past the next unfinished one and print its position instead - `Chapter 3,
mission 7` - unless spoilers are asked for explicitly.

So if your change makes something print a mission title, it goes through the
same rule, and a new table of titles in a document goes under a line saying it
is a spoiler, the way the mission list in `README.md` does.

## Button sequences need two independent sources

A cheat input sequence is published only when two independent sources report
the same one. Until then the entry keeps `"input": null` and
`"inputStatus": "unverified"`, and no sequence is printed anywhere.

Independent means two different sites - two hostnames - that are not copying
each other. `validateDataset("cheat", entries)` enforces it: an `inputStatus`
of `"confirmed"` needs a non-null `input` and at least two sources on different
hostnames, otherwise the entry comes back as a problem.

## Counts the guides disagree on

Never average two numbers and never quietly pick the one you like. Record the
value you can source, and write the disagreement into the entry's `note`, with
both values and where each comes from. That is why
`data/missions/optional.json` says some guides count Billy's two optional jobs
as story missions, which is where a total of 93 instead of 91 comes from.

A count you cannot cross-check is left out. `data/requirements.json` carries
`complete: false` and a set-level `note` saying how many requirements the
launch guides list and how many are in the file, so a missing entry reads as
missing rather than as nonexistent. A total nobody reports is `null`, never a
guess.

## Before you open a pull request

```sh
npm test
npm run docs
npx gta6 validate
```

- `npm test` runs the whole suite on Node >= 22.18. The root package has no
  dependencies, so there is nothing to install first.
- `npm run docs` regenerates `docs/faq.md` and the FAQ block in `README.md`
  from the datasets. Every count in the FAQ is computed, so a data change moves
  the FAQ too: commit what it writes, and `test/docs.test.ts` fails if you
  forget.
- `npx gta6 validate` runs `validateDataset()` over every file in `data/` and
  prints one line per problem with the file and the entry id. It exits 1 if
  anything is wrong and 0 when the dataset is clean.

The tables in `README.md` outside the generated FAQ block - the mission list
and the requirement table - are kept by hand, so update them in the same commit
as the data.

Commit subjects are conventional (`feat:`, `fix:`, `docs:`, `chore:`) and stay
under 70 characters.

## What a review looks at

- Does every new or changed entry have a source and a `checkedOn` date?
- Is the source public, `https`, and does it actually state the fact?
- Is the fact a fact, not advice or copied prose?
- Do the mandatory mission counts in `data/chapters.json` still match the
  mission files?
- Does `npm test` pass, and is the regenerated FAQ in the commit?

Data that cannot be checked is left out. An incomplete dataset that says it is
incomplete is better than a complete-looking one that guesses.
