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

## The two screens

- **Home** - the next story mission, how much of the story is done and how many
  of the 100% requirements are met. "Mark done" ticks the next mission off.
- **Settings** - the spoilers switch, "Export checklist", which hands the
  Markdown checklist to the system share sheet, and "Reset progress", which
  asks for a confirmation before it erases anything.

Both screens are pure views over the view models of `src/tracker/views.ts`, so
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

- `App.tsx` - opens the `TrackerStore`, holds the two tabs and the handlers.
- `app.json` - the Expo app config.
- `src/storage.ts` - the AsyncStorage `StorageAdapter` and the stored settings.
- `src/screens/Home.tsx` and `src/screens/Settings.tsx` - the screens.

`test/app.test.ts` in the repository root checks this folder from the outside:
the files it holds, that nothing here imports outside `app/`, `src/tracker` and
`src/index`, that the dependencies are pinned to exact versions and that no
source calls a network API.
