import { describe, expect, it } from "vite-plus/test";
import { deriveMessagesTimelineRows, type MessagesTimelineRow } from "./MessagesTimeline.logic";

const runId = "turn-1" as never;
const at = (second: number) => `2026-01-01T00:00:${String(second).padStart(2, "0")}Z`;

const message = (id: string, role: "user" | "assistant", second: number) => ({
  id: `${id}-entry`,
  kind: "message" as const,
  createdAt: at(second),
  message: {
    id: id as never,
    role,
    text: id,
    runId: role === "user" ? null : runId,
    createdAt: at(second),
    updatedAt: at(second),
    streaming: false,
  },
});

const work = (
  id: string,
  second: number,
  itemType: "command_execution" | "file_change",
  status: "inProgress" | "completed" = "completed",
) => ({
  id: `${id}-entry`,
  kind: "work" as const,
  createdAt: at(second),
  entry: {
    id,
    createdAt: at(second),
    runId,
    label: id,
    tone: "tool" as const,
    itemType,
    toolLifecycleStatus: status,
  },
});

const shape = (rows: ReadonlyArray<MessagesTimelineRow>) =>
  rows.flatMap((row) =>
    row.kind === "work" && !row.isExpandedToolGroup
      ? [`work:${row.groupedEntries.map((entry) => entry.id).join("+")}`]
      : row.kind === "work-toggle" || row.kind === "work-live" || row.kind === "turn-fold"
        ? [row.kind]
        : [],
  );

describe("edits in the timeline", () => {
  it("splits tool groups around an edit and keeps it outside the turn fold", () => {
    const timelineEntries = [
      message("prompt", "user", 0),
      work("read-a", 1, "command_execution"),
      work("read-b", 2, "command_execution"),
      work("edit", 3, "file_change"),
      work("test-a", 4, "command_execution"),
      work("test-b", 5, "command_execution"),
      message("answer", "assistant", 6),
    ];
    const settled = (expandedRunIds?: ReadonlySet<never>) =>
      deriveMessagesTimelineRows({
        timelineEntries,
        latestRun: { runId, status: "completed", startedAt: at(0), completedAt: at(6) },
        isWorking: false,
        turnDiffSummaries: [],
        supportsConversationRollback: false,
        ...(expandedRunIds ? { expandedRunIds } : {}),
      });

    expect(shape(settled())).toEqual(["turn-fold", "work:edit"]);
    expect(shape(settled(new Set([runId])))).toEqual([
      "turn-fold",
      "work-toggle",
      "work:edit",
      "work-toggle",
    ]);
  });

  it("keeps an edit out of the live group that follows it", () => {
    const rows = deriveMessagesTimelineRows({
      timelineEntries: [
        message("prompt", "user", 0),
        work("read-a", 1, "command_execution"),
        work("read-b", 2, "command_execution"),
        work("edit", 3, "file_change"),
        work("test-a", 4, "command_execution"),
        work("test-b", 5, "command_execution", "inProgress"),
      ],
      latestRun: { runId, status: "running", startedAt: at(0), completedAt: null },
      runningRunId: runId,
      isWorking: true,
      activeTurnStartedAt: at(0),
      turnDiffSummaries: [],
      supportsConversationRollback: false,
    });

    expect(shape(rows)).toEqual(["work-toggle", "work:edit", "work-live"]);
    const live = rows.find((row) => row.kind === "work-live");
    expect(live?.groupedEntries.map((entry) => entry.id)).toEqual(["test-a", "test-b"]);
  });
});
