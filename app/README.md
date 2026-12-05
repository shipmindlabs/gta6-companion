# GTA 6 100% tracker app

An Expo app (React Native, TypeScript) over the tracker in this repository. It
is run from source, from a clone of the repository; it is not published to an
app store.

The app keeps its own `package.json`, so the root package stays
dependency-free and `npm test` in the repository root neither installs nor
imports anything from here.

## Run it

```sh
cd app
npm install
npx expo start
```

`npx expo start` prints a QR code for Expo Go and takes `a` for an Android
emulator, `i` for an iOS simulator and `w` for the browser.

## The screens

The tab bar holds Home, Chapters, Requirements and Settings. The missions of a
chapter open from the chapter list, and a back link returns to it.

- **Home** - the next story mission, how much of the story is done and how many
  of the 100% requirements are met. "Mark done" ticks the next mission off.
- **Chapters** - one row per chapter with its mission count, percentage and a
  progress bar. A chapter whose predecessor is unfinished is listed by number
  only, so the list cannot spoil a chapter title.
- **Missions** - the missions of one chapter in story order, its optional jobs
  last. A tap ticks a mission off, a long press takes it back off the list.
- **Requirements** - the 100% requirements with a stepper per row, stepping by
  one, or by a thousand for the counts measured in dollars.
- **Settings** - the spoilers switch, "Export checklist", which hands the
  Markdown checklist to the system share sheet, and "Reset progress", which
  asks for a confirmation before it erases anything.

Every screen is a pure view over the view models of `src/tracker/views.ts`, so
they hold no derived state of their own, and every touchable carries the
`accessibilityRole` it plays and the `accessibilityLabel` the view model built.

## Where the data lives

The chapters, missions and requirements come from the dataset in the repository
root through `src/index.ts`. Progress is the append-only action log of
`src/tracker/log.ts`: `app/src/storage.ts` stores it through a `StorageAdapter`
backed by AsyncStorage under the key `gta6-companion/tracker-log`, and the
spoilers switch is one more key next to it.

The app makes no network requests at all - it reads the dataset it is bundled
with and writes only to this device - and the Settings screen says so.

## Files

- `App.tsx` - opens the `TrackerStore`, holds the tabs and the handlers.
- `app.json` - the Expo app config.
- `src/storage.ts` - the AsyncStorage `StorageAdapter` and the stored settings.
- `src/screens/Home.tsx`, `src/screens/Chapters.tsx`,
  `src/screens/Missions.tsx`, `src/screens/Requirements.tsx` and
  `src/screens/Settings.tsx` - the screens.

`test/app.test.ts` in the repository root checks this folder from the outside:
the files it holds, that nothing here imports outside `app/`, `src/tracker` and
`src/index`, that the dependencies are pinned to exact versions and that no
source calls a network API.
