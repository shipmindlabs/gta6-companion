import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const APP = path.join(ROOT, "app");
const INDEX = path.join(ROOT, "src", "index.ts");
const TRACKER = path.join(ROOT, "src", "tracker") + path.sep;
const FILES = [
  "App.tsx",
  "README.md",
  "app.json",
  "package.json",
  "src/screens/Chapters.tsx",
  "src/screens/Home.tsx",
  "src/screens/Missions.tsx",
  "src/screens/Requirements.tsx",
  "src/screens/Settings.tsx",
  "src/storage.ts",
];
// an install or a native build drops these next to the sources
const SKIP = new Set(["node_modules", ".expo", ".expo-shared", "android", "ios"]);
const SOURCE = /\.tsx?$/;
const FROM = /\bfrom\s*["']([^"']+)["']/g;
const SIDE_EFFECT = /\bimport\s+["']([^"']+)["']/g;
const REQUIRE = /\brequire\(\s*["']([^"']+)["']\s*\)/g;
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/;
const NETWORK = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/;
const STORES = /App Store|Google Play|TestFlight/;
const TOUCHABLES = ["Pressable", "Switch"];

type Manifest = {
  private?: boolean;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) {
      return [];
    }

    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function sources(): string[] {
  return walk(APP).filter((file) => SOURCE.test(file));
}

function named(file: string): string {
  return path.relative(APP, file).split(path.sep).join("/");
}

function specifiers(source: string): string[] {
  return [FROM, SIDE_EFFECT, REQUIRE].flatMap((pattern) =>
    [...source.matchAll(pattern)].map((match) => match[1]),
  );
}

function packageOf(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function fileOf(from: string, specifier: string): string {
  const base = path.resolve(path.dirname(from), specifier);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")];

  return (
    candidates.find(
      (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
    ) ?? base
  );
}

function manifest(): Manifest {
  return JSON.parse(readFileSync(path.join(APP, "package.json"), "utf8")) as Manifest;
}

function tagsOf(source: string, tag: string): string[] {
  const open = `<${tag}`;
  const tags: string[] = [];
  let at = source.indexOf(open);

  while (at !== -1) {
    let end = at + open.length;

    // an arrow function in a prop carries a ">" that does not close the tag
    while (end < source.length && !(source[end] === ">" && source[end - 1] !== "=")) {
      end += 1;
    }

    tags.push(source.slice(at, end));
    at = source.indexOf(open, end);
  }

  return tags;
}

test("the app folder holds the files of this part and no other source", () => {
  for (const relative of FILES) {
    assert.ok(existsSync(path.join(APP, relative)), `app/${relative} is missing`);
  }

  assert.deepEqual(
    sources().map(named).sort(),
    FILES.filter((relative) => SOURCE.test(relative)).sort(),
  );
});

test("the app imports nothing outside app/, src/tracker and src/index", () => {
  const pkg = manifest();
  const declared = new Set([
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ]);
  let checked = 0;

  for (const file of sources()) {
    for (const specifier of specifiers(readFileSync(file, "utf8"))) {
      checked += 1;

      if (!specifier.startsWith(".")) {
        assert.ok(
          !specifier.startsWith("node:"),
          `app/${named(file)} imports the Node builtin "${specifier}"`,
        );
        assert.ok(
          declared.has(packageOf(specifier)),
          `app/${named(file)} imports "${specifier}", which app/package.json does not declare`,
        );
        continue;
      }

      const target = fileOf(file, specifier);
      assert.ok(
        existsSync(target),
        `app/${named(file)} imports "${specifier}", which does not exist`,
      );
      assert.ok(
        target.startsWith(APP + path.sep) ||
          target === INDEX ||
          target.startsWith(TRACKER),
        `app/${named(file)} imports "${specifier}", outside app/, src/tracker and src/index`,
      );
    }
  }

  assert.ok(checked > 0, "no import was found to check");
});

test("app/package.json is private and pins exact versions", () => {
  const pkg = manifest();
  const pinned = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };

  assert.equal(pkg.private, true);
  assert.ok(Object.keys(pinned).length > 0);

  for (const [name, version] of Object.entries(pinned)) {
    assert.match(version, EXACT_VERSION, `${name} is pinned as "${version}"`);
  }
});

test("no app source calls a network API", () => {
  for (const file of sources()) {
    assert.doesNotMatch(
      readFileSync(file, "utf8"),
      NETWORK,
      `app/${named(file)} calls a network API`,
    );
  }

  const settings = readFileSync(path.join(APP, "src", "screens", "Settings.tsx"), "utf8");
  assert.match(settings, /makes no network requests/);
});

test("every touchable carries an accessibility role and label", () => {
  let found = 0;

  for (const file of sources().filter((entry) => entry.endsWith(".tsx"))) {
    const source = readFileSync(file, "utf8");

    for (const tag of TOUCHABLES.flatMap((name) => tagsOf(source, name))) {
      found += 1;
      assert.match(tag, /accessibilityRole=/, `a touchable in app/${named(file)} has no role`);
      assert.match(tag, /accessibilityLabel=/, `a touchable in app/${named(file)} has no label`);
    }
  }

  assert.ok(found >= 4, "the screens should carry the tabs, the switch and the buttons");
});

test("the app README says the app is run from source", () => {
  const readme = readFileSync(path.join(APP, "README.md"), "utf8");

  assert.match(readme, /npx expo start/);
  assert.match(readme, /run from source/);
  assert.doesNotMatch(readme, STORES);
});
