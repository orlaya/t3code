import { describe, expect, it } from "vite-plus/test";

import { fileTreeGitStatus, withFolderGitStatus } from "./fileTreeGitStatus";

describe("withFolderGitStatus", () => {
  it("colours each folder by its most serious change and bubbles it to every ancestor", () => {
    const result = withFolderGitStatus([
      { path: "a/b/new.ts", status: "untracked" },
      { path: "a/b/edit.ts", status: "renamed" },
      { path: "a/c/", status: "untracked" },
      { path: "a/gone.ts", status: "deleted" },
      { path: "node_modules/", status: "ignored" },
    ]);
    expect(new Map(result.map((entry) => [entry.path, entry.status]))).toEqual(
      new Map([
        ["a/b/new.ts", "untracked"],
        ["a/b/edit.ts", "renamed"],
        ["a/c/", "added"],
        ["a/gone.ts", "deleted"],
        ["node_modules/", "ignored"],
        ["a/", "deleted"],
        ["a/b/", "modified"],
      ]),
    );
  });
});

const workingTree = (files: Array<{ path: string; status?: "modified" | "untracked" }>) => ({
  rootPath: "/repo",
  files: files.map((file) => ({ insertions: 0, deletions: 0, ...file })),
  insertions: 0,
  deletions: 0,
});

describe("fileTreeGitStatus", () => {
  it("strips a subfolder prefix and drops files outside it, including a sibling sharing its name", () => {
    expect(
      fileTreeGitStatus(
        "/repo/apps/",
        workingTree([
          { path: "apps/web/a.ts", status: "modified" },
          { path: "apps/new/", status: "untracked" },
          { path: "apps-other/b.ts", status: "modified" },
          { path: "README.md", status: "modified" },
        ]),
      ),
    ).toEqual([
      { path: "web/a.ts", status: "modified" },
      { path: "new/", status: "untracked" },
    ]);
  });

  it("gives nothing for a folder outside the repository root or files without a status", () => {
    expect(
      fileTreeGitStatus("/elsewhere", workingTree([{ path: "a.ts", status: "modified" }])),
    ).toEqual([]);
    expect(fileTreeGitStatus("/repo", workingTree([{ path: "a.ts" }]))).toEqual([]);
  });
});
