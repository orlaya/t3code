import { useLayoutEffect } from "react";
import type { TimelineEntry } from "../../session-logic";
import type { MessagesTimelineRow } from "./MessagesTimeline.logic";
import type { ThreadFindPositionReader } from "./threadFind";
import { attachThreadFindTimeline } from "./threadFindStore";
import { readThreadFindPosition } from "./threadFindPosition";

/** Hands thread find how to read the find position of this timeline's viewport. */
export function useThreadFindPositionReader({
  threadKey,
  navigate,
  timelineViewportElement,
  timelineEntries,
  rows,
  contentInsetEndAdjustment,
}: {
  readonly threadKey: string;
  readonly navigate: () => void;
  readonly timelineViewportElement: HTMLDivElement | null;
  readonly timelineEntries: ReadonlyArray<TimelineEntry>;
  readonly rows: MessagesTimelineRow[];
  readonly contentInsetEndAdjustment: number;
}) {
  // Layout effect so a find opened right after a thread switch reads this viewport.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- attaches the timeline viewport's position reader to the thread find registry
  useLayoutEffect(() => {
    if (!timelineViewportElement) return;
    const read: ThreadFindPositionReader = (query) => {
      const entryById = new Map(timelineEntries.map((entry) => [entry.id, entry]));
      return readThreadFindPosition(
        timelineViewportElement,
        query,
        (rowId) => {
          const rowIndex = rows.findIndex((row) => row.id === rowId);
          // Folds keep some plans and replies visible below them, so the earliest entry wins.
          const earlier = (a: TimelineEntry | undefined, b: TimelineEntry) =>
            a && timelineEntries.indexOf(a) < timelineEntries.indexOf(b) ? a : b;
          let folded: TimelineEntry | undefined;
          for (const row of rows.slice(Math.max(0, rowIndex))) {
            if (row.kind !== "attempt-fold") {
              const entry = entryById.get(row.id);
              if (entry && (entry.kind === "message" || entry.kind === "proposed-plan"))
                return earlier(folded, entry).id;
              continue;
            }
            const entry = timelineEntries.find((entry) => {
              const runId =
                entry.kind === "message"
                  ? entry.message.runId
                  : entry.kind === "proposed-plan"
                    ? entry.proposedPlan.runId
                    : null;
              return (
                runId === row.runId &&
                (entry.kind === "proposed-plan" ||
                  (entry.kind === "message" && entry.message.role === "assistant")) &&
                entry.attempt?.id === row.attemptId
              );
            });
            if (entry) folded = earlier(folded, entry);
          }
          return folded?.id;
        },
        contentInsetEndAdjustment,
      );
    };
    return attachThreadFindTimeline({ threadKey, readPosition: read, navigate });
  }, [
    contentInsetEndAdjustment,
    navigate,
    threadKey,
    rows,
    timelineEntries,
    timelineViewportElement,
  ]);
}
