import type { VcsStatusResult } from "@t3tools/contracts";
import type { GitStatus, GitStatusEntry } from "@pierre/trees";

/**
 * Git reports paths from the repository root; the tree shows paths from its own folder,
 * which may be a subfolder. Files outside that folder, or a folder git places elsewhere
 * (e.g. reached through a symlink), get no status rather than a wrong one.
 */
export function fileTreeGitStatus(
  cwd: string,
  workingTree: VcsStatusResult["workingTree"] | undefined,
): GitStatusEntry[] {
  const root = workingTree?.rootPath?.replace(/\/+$/, "");
  if (!workingTree || !root) return [];
  const folder = cwd.replace(/\/+$/, "");
  let prefix: string;
  if (folder === root) prefix = "";
  else if (folder.startsWith(`${root}/`)) prefix = `${folder.slice(root.length + 1)}/`;
  else return [];
  return workingTree.files.flatMap((file) =>
    file.status && file.path.startsWith(prefix) && file.path.length > prefix.length
      ? [{ path: file.path.slice(prefix.length), status: file.status }]
      : [],
  );
}

// A folder takes the most serious change inside it: deleted, then modified, then added.
const FOLDER_STATUS: Partial<Record<GitStatus, { status: GitStatus; rank: number }>> = {
  added: { status: "added", rank: 1 },
  untracked: { status: "added", rank: 1 },
  modified: { status: "modified", rank: 2 },
  renamed: { status: "modified", rank: 2 },
  deleted: { status: "deleted", rank: 3 },
};

/**
 * Adds a status for every folder above a changed path, so folders are coloured like
 * their contents. A folder git reports itself (an untracked folder) is ranked the same way.
 */
export function withFolderGitStatus(entries: ReadonlyArray<GitStatusEntry>): GitStatusEntry[] {
  const folders = new Map<string, { status: GitStatus; rank: number }>();
  const own = new Map<string, GitStatusEntry>();
  for (const entry of entries) {
    const folderStatus = FOLDER_STATUS[entry.status];
    if (!folderStatus) {
      own.set(entry.path, entry);
      continue;
    }
    // An untracked folder arrives as "dir/"; count it as the first folder it colours.
    const segments = entry.path.replace(/\/+$/, "").split("/");
    const self = entry.path.endsWith("/") ? segments.length : segments.length - 1;
    if (self === segments.length - 1) own.set(entry.path, entry);
    for (let depth = 1; depth <= self; depth++) {
      const path = `${segments.slice(0, depth).join("/")}/`;
      const current = folders.get(path);
      if (!current || current.rank < folderStatus.rank) folders.set(path, folderStatus);
    }
  }
  for (const [path, { status }] of folders) own.set(path, { path, status });
  return [...own.values()];
}
