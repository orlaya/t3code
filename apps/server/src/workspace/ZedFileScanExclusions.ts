// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import { parse as parseJsonc, type ParseError } from "jsonc-parser";

import { compileFileScanExclusions, type FileScanExclusions } from "./fileScanExclusions.ts";

// The file tree hides what Zed's `file_scan_exclusions` hides, read from Zed's user settings.
export class ZedFileScanExclusions extends Context.Service<
  ZedFileScanExclusions,
  {
    readonly current: Effect.Effect<FileScanExclusions>;
    // Fires when the exclusion list changes, so open file trees list their folders again.
    readonly changes: Stream.Stream<void>;
  }
>()("t3/workspace/ZedFileScanExclusions") {}

const readGlobs = (contents: string): ReadonlyArray<string> | undefined => {
  const errors: Array<ParseError> = [];
  const settings: unknown = parseJsonc(contents, errors, { allowTrailingComma: true });
  // Half-typed saves fail to parse; the last list read stays in force until one parses.
  if (errors.length > 0 || typeof settings !== "object" || settings === null) return undefined;
  const globs = (settings as { file_scan_exclusions?: unknown }).file_scan_exclusions;
  if (!Array.isArray(globs)) return [];
  return globs.filter((glob): glob is string => typeof glob === "string");
};

export const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = path.join(NodeOS.homedir(), ".config", "zed");
  const settingsPath = path.join(directory, "settings.json");

  const globsRef = yield* Ref.make<ReadonlyArray<string>>([]);
  const matcherRef = yield* Ref.make(compileFileScanExclusions([]));
  const changes = yield* PubSub.unbounded<void>();

  const reload = Effect.gen(function* () {
    const contents = yield* fs.readFileString(settingsPath).pipe(
      Effect.catchIf(
        (error) => error.reason._tag === "NotFound",
        () => Effect.succeed("{}"),
      ),
    );
    const globs = readGlobs(contents);
    if (globs === undefined) return;
    const previous = yield* Ref.get(globsRef);
    if (globs.length === previous.length && globs.every((glob, i) => glob === previous[i])) return;
    yield* Ref.set(globsRef, globs);
    yield* Ref.set(matcherRef, compileFileScanExclusions(globs));
    yield* PubSub.publish(changes, undefined);
  }).pipe(Effect.ignoreCause({ log: true }));

  yield* reload;
  // Zed saves by replacing the file, so watch its folder; a save emits several events.
  yield* fs.watch(directory).pipe(
    Stream.filter((event) => path.basename(event.path) === "settings.json"),
    Stream.debounce(Duration.millis(100)),
    Stream.runForEach(() => reload),
    Effect.ignoreCause({ log: true }),
    Effect.forkScoped,
  );

  return ZedFileScanExclusions.of({
    current: Ref.get(matcherRef),
    changes: Stream.fromPubSub(changes),
  });
});

export const layer = Layer.effect(ZedFileScanExclusions, make);

export const layerEmpty = Layer.succeed(ZedFileScanExclusions, {
  current: Effect.succeed(compileFileScanExclusions([])),
  changes: Stream.empty,
});
