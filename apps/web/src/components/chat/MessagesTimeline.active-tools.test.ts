import { RunId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import { deriveMessagesTimelineRows } from "./MessagesTimeline.logic";

describe("long active tool groups", () => {
  it.each([false, true])("keeps every entry in order in one live card, showAll=%s", (showAll) => {
    const runId = RunId.make("long-active-run");
    const createdAt = "2026-10-12T00:00:00Z";
    const timelineEntries = Array.from({ length: 1_000 }, (_, index) => ({
      id: `work-entry-${index}`,
      kind: "work" as const,
      createdAt,
      entry: {
        id: `work-${index}`,
        createdAt,
        runId,
        label: `Tool ${index}`,
        tone: index % 2 === 0 ? ("thinking" as const) : ("tool" as const),
        itemType: index % 2 === 0 ? ("reasoning" as const) : ("command_execution" as const),
        ...(index % 2 === 0 ? { detail: `Thought ${index}` } : {}),
        toolLifecycleStatus: index === 999 ? ("inProgress" as const) : ("completed" as const),
      },
    }));
    const rows = deriveMessagesTimelineRows({
      timelineEntries,
      isWorking: true,
      runningRunId: runId,
      activeTurnStartedAt: createdAt,
      turnDiffSummaries: [],
      supportsConversationRollback: false,
      expandedWorkGroupIds: new Set(showAll ? ["work-group:work-entry-0"] : []),
    });
    const cards = rows.filter((row) => row.kind === "work");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.id).toBe("work-group:work-entry-0");
    expect(cards[0]?.card).toBe(true);
    expect(cards[0]?.showAll === true).toBe(showAll);
    expect(cards[0]?.groupedEntries.map(({ id }) => id)).toEqual(
      timelineEntries.map(({ entry }) => entry.id),
    );
    // The running tool shimmers inside the card, so no Thinking row joins it.
    expect(rows.some((row) => row.kind === "thinking")).toBe(false);
  });
});
