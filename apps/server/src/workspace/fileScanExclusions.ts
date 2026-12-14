// Zed's `file_scan_exclusions`, matched the way Zed's PathMatcher does: globset globs over the
// whole path (`*` crosses `/`), also tried with a trailing `/`, and a pattern with no wildcards
// also matches as leading or trailing path segments.

export type FileScanExclusions = (relativePath: string, rootName: string) => boolean;

const GLOB_SPECIAL = /[*?[{\\]/;
const REGEX_SPECIAL = /[.*+?^${}()|[\]\\/]/g;
const escapeRegex = (text: string) => text.replace(REGEX_SPECIAL, "\\$&");

// `undefined` when the glob is malformed, which Zed would also refuse.
function globToRegex(glob: string): RegExp | undefined {
  let source = "";
  let braceDepth = 0;
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index]!;
    const atSegmentStart = index === 0 || glob[index - 1] === "/";
    if (char === "*" && glob[index + 1] === "*" && atSegmentStart) {
      const next = glob[index + 2];
      if (next === "/") {
        source += "(?:.*/)?";
        index += 2;
        continue;
      }
      if (next === undefined) {
        source += ".*";
        index += 1;
        continue;
      }
    }
    if (char === "*") source += ".*";
    else if (char === "?") source += ".";
    else if (char === "\\") {
      const escaped = glob[++index];
      if (escaped === undefined) return undefined;
      source += escapeRegex(escaped);
    } else if (char === "[") {
      const end = glob.indexOf("]", index + 2);
      if (end === -1) return undefined;
      let body = glob.slice(index + 1, end);
      const negated = body.startsWith("!");
      if (negated) body = body.slice(1);
      source += `[${negated ? "^" : ""}${body.replace(/[\\\]^]/g, "\\$&")}]`;
      index = end;
    } else if (char === "{") {
      braceDepth += 1;
      source += "(?:";
    } else if (char === "}" && braceDepth > 0) {
      braceDepth -= 1;
      source += ")";
    } else if (char === "," && braceDepth > 0) source += "|";
    else source += escapeRegex(char);
  }
  if (braceDepth > 0) return undefined;
  try {
    return new RegExp(`^${source}$`, "s");
  } catch {
    return undefined;
  }
}

const startsWithSegments = (path: ReadonlyArray<string>, prefix: ReadonlyArray<string>) =>
  prefix.length <= path.length && prefix.every((segment, index) => path[index] === segment);

const endsWithSegments = (path: ReadonlyArray<string>, suffix: ReadonlyArray<string>) =>
  suffix.length <= path.length &&
  suffix.every((segment, index) => path[path.length - suffix.length + index] === segment);

// Each path is tried as is and under `rootName`, as if Zed had opened the folder above the
// project, so `**/t3code/docs` hides `docs` in t3code and in its worktrees alike.
export function compileFileScanExclusions(globs: ReadonlyArray<string>): FileScanExclusions {
  const regexes = globs.flatMap((glob) => globToRegex(glob) ?? []);
  const literals = globs
    .filter((glob) => !GLOB_SPECIAL.test(glob))
    .map((glob) => glob.split("/").filter(Boolean))
    .filter((segments) => segments.length > 0);
  if (regexes.length === 0 && literals.length === 0) return () => false;
  return (relativePath, rootName) =>
    [relativePath, `${rootName}/${relativePath}`].some((path, index) => {
      const segments = path.split("/");
      return (
        literals.some(
          (literal) =>
            endsWithSegments(segments, literal) ||
            // Under the root name a literal naming the project would hide all of it.
            (index === 0 && startsWithSegments(segments, literal)),
        ) || regexes.some((regex) => regex.test(path) || regex.test(`${path}/`))
      );
    });
}
