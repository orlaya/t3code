import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import { selectProjectGroupingSettings } from "@t3tools/client-runtime/state/project-grouping";
import { resolveProjectFolderDot } from "@t3tools/client-runtime/state/thread-list";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { isListedThreadLineage } from "@t3tools/contracts";

import { useNowMinute } from "../../hooks/useNowMinute";
import { useClientSettings } from "../../hooks/useSettings";
import { useShownThreadRouteTarget } from "../../hooks/useShownThreadRouteTarget";
import { useSidebarProjectGroups } from "../../hooks/useSidebarProjectGroups";
import { resolveSidebarProjectScope } from "../../sidebarProjectGrouping";
import { useQuietThreadShells } from "../../state/entities";
import { useUiStateStore } from "../../uiStateStore";
import { resolveThreadLastVisitedAt } from "../Sidebar.logic";
import { FOLDER_DOT_CLASS_NAME } from "./SidebarProjectFolderHeader";

const DOT_LABEL = {
  attention: "A thread needs you",
  failed: "A thread failed",
  unread: "A thread finished",
} as const;

/**
 * Marks the closed sidebar's toggle with the most urgent status among the threads it would
 * list, other than the open one. Working threads get no dot.
 */
export function SidebarToggleDot() {
  const threads = useQuietThreadShells();
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const scopeKeys = useUiStateStore((state) => state.sidebarProjectScopeKeys);
  const groups = useSidebarProjectGroups();
  const groupingSettings = useClientSettings(selectProjectGroupingSettings);
  const { shownTarget } = useShownThreadRouteTarget();
  const now = useNowMinute();

  const { scopedProjectKeys } = resolveSidebarProjectScope({
    groups,
    keys: scopeKeys,
    settings: groupingSettings,
  });
  const openKey = shownTarget?.kind === "server" ? scopedThreadKey(shownTarget.threadRef) : null;
  const candidates = threads.flatMap((thread) => {
    const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    // Subagents and side chats have no row of their own; their requests surface on the parent.
    if (
      key === openKey ||
      thread.archivedAt !== null ||
      !isListedThreadLineage(thread.lineage) ||
      effectiveSnoozed(thread, { now }) ||
      (scopedProjectKeys !== null &&
        !scopedProjectKeys.has(`${thread.environmentId}:${thread.projectId}`))
    ) {
      return [];
    }
    return [
      {
        ...thread,
        lastVisitedAt: resolveThreadLastVisitedAt(
          thread.lastVisitedAt,
          localLastVisitedAtById[key],
        ),
      },
    ];
  });
  const dot = resolveProjectFolderDot(candidates);
  if (dot === null || dot === "working") return null;

  return (
    <span
      className={`pointer-events-none absolute right-1 bottom-1 size-1.5 rounded-full ${FOLDER_DOT_CLASS_NAME[dot]}`}
    >
      <span className="sr-only">{DOT_LABEL[dot]}</span>
    </span>
  );
}
