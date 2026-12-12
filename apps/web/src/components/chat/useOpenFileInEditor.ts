import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts";

import { useOpenInPreferredEditor } from "../../editorPreferences";
import { serverEnvironment } from "../../state/server";

// Opens a `path` or `path:line` in the preferred editor from a timeline click.
export function useOpenFileInEditor(
  environmentId: EnvironmentId,
  workspaceRoot: string | undefined,
) {
  const availableEditors =
    useAtomValue(serverEnvironment.configValueAtom(environmentId))?.availableEditors ?? [];
  const openInEditor = useOpenInPreferredEditor(environmentId, availableEditors, workspaceRoot);
  return (target: string) => {
    // Selecting text to copy shouldn't throw you into the editor.
    if (window.getSelection()?.isCollapsed === false) return;
    void openInEditor(target);
  };
}
