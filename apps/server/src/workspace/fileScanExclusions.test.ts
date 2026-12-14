import { describe, expect, it } from "@effect/vitest";

import { compileFileScanExclusions } from "./fileScanExclusions.ts";

describe("compileFileScanExclusions", () => {
  it("matches root-anchored globs under the project's name, including from worktrees", () => {
    const excluded = compileFileScanExclusions(["**/t3code/docs", "**/t3code/userdata/"]);
    expect(excluded("docs", "t3code")).toBe(true);
    expect(excluded("userdata", "t3code")).toBe(true);
    expect(excluded("apps/docs", "t3code")).toBe(false);
    expect(excluded("docs", "water")).toBe(false);
  });

  it("matches globstar globs at any depth, and `*` across folders like globset", () => {
    const excluded = compileFileScanExclusions(["**/node_modules", "**/tsconfig*.json"]);
    expect(excluded("node_modules", "x")).toBe(true);
    expect(excluded("apps/web/node_modules", "x")).toBe(true);
    expect(excluded("apps/web/tsconfig.base.json", "x")).toBe(true);
    expect(excluded("apps/node_modules_old", "x")).toBe(false);
  });

  it("matches a wildcard-free pattern as leading or trailing segments, never as the root", () => {
    const excluded = compileFileScanExclusions(["links.bash", "t3code"]);
    expect(excluded("links.bash", "x")).toBe(true);
    expect(excluded("scripts/links.bash", "x")).toBe(true);
    expect(excluded("links.bash.old", "x")).toBe(false);
    expect(excluded("apps/web", "t3code")).toBe(false);
  });

  it("skips malformed globs and treats regex characters literally", () => {
    const excluded = compileFileScanExclusions(["[oops", "{a,b", "**/a+b.(c)", "**/*.{log,tmp}"]);
    expect(excluded("x/a+b.(c)", "r")).toBe(true);
    expect(excluded("aab.(c)", "r")).toBe(false);
    expect(excluded("debug.log", "r")).toBe(true);
    expect(excluded("debug.txt", "r")).toBe(false);
  });
});
