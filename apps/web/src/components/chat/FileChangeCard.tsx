import type { OrchestrationV2TurnItem } from "@t3tools/contracts";
import { turnItemDetailRevision } from "@t3tools/client-runtime/work-log/item-detail";
import { joinPath } from "@t3tools/shared/fileLinks";
import { workspaceRelativeFilePath } from "@t3tools/shared/path";
import { FileDiff, WorkerPoolContext } from "@pierre/diffs/react";
import { useSyncLayout } from "@legendapp/list/react";
import { useMessages } from "gt-react";
import { use, useRef, useState, type CSSProperties } from "react";
import { cn } from "../../lib/utils";

import { useRenderedAppearance } from "../../hooks/useTheme";
import { getRenderablePatch, resolveFileDiffPath, useDiffThemeName } from "../../lib/diffRendering";
import { observeResize } from "../../lib/observeResize";
import { PREFERRED_HIGHLIGHTER } from "../../lib/syntaxHighlighting";
import { toolCallDiff } from "../../lib/toolCallDiff";
import { useTurnItemDetail } from "../../state/queries";
import { useDiffWorkerPool, useDiffWorkerPoolReady } from "../DiffWorkerPoolProvider";
import { DIFF_VIEW_UNSAFE_CSS } from "../diffs/StyledDiffCodeView";
import { TimelineRowTimestamp } from "./TimelineRowParts";
import {
  failedToolIconClassName,
  RunningToolIcon,
  ToolActivityIconView,
  workLogIconSizeClassName,
} from "./TimelineToolActivityIcon";
import { workEntryIconName } from "./TimelineWorkEntryRow.logic";
import {
  TimelineRowActivityCtx,
  TimelineRowCtx,
  type TimelineWorkEntry,
} from "./timelineRowContext";
import { useOpenFileInEditor } from "./useOpenFileInEditor";
import { WorkLogRow } from "./WorkLog";

type FileChange = Extract<OrchestrationV2TurnItem, { type: "file_change" }>;

const COLLAPSED_HEIGHT_PX = 350;

const DIFF_STYLE = {
  "--diffs-font-size": "12px",
  "--diffs-line-height": "16px",
} as CSSProperties;

function verbFor(item: FileChange) {
  const operation = item.changes?.[0]?.operation;
  return operation === "add" ? "Create" : operation === "delete" ? "Delete" : "Edit";
}

// An edit stands on its own in the timeline: a tool row with its diff under it, and any click
// opens the file. The diff isn't on the wire projection; it's fetched only while this is mounted.
export function FileChangeCard({
  workEntry,
  item,
  workspaceRoot,
}: {
  workEntry: TimelineWorkEntry & {
    projectedItem: NonNullable<TimelineWorkEntry["projectedItem"]>;
  };
  item: FileChange;
  workspaceRoot: string | undefined;
}) {
  const ctx = use(TimelineRowCtx);
  const { isWorking, latestRunId } = use(TimelineRowActivityCtx);
  const environmentId = ctx.activeThreadEnvironmentId;
  const messages = useMessages();
  const appearance = useRenderedAppearance();
  const themeName = useDiffThemeName(appearance);
  const syncLayout = useSyncLayout();
  const [showAll, setShowAll] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const lineClickedRef = useRef(false);
  const openInEditor = useOpenFileInEditor(environmentId, workspaceRoot);
  const detail = useTurnItemDetail(
    item.status === "completed"
      ? {
          environmentId,
          threadId: workEntry.projectedItem.sourceThreadId,
          itemId: workEntry.projectedItem.sourceItemId,
          revision: turnItemDetailRevision(item),
        }
      : null,
    ctx.turnItemSource?.detail,
  );
  const fetched = detail.data?.item;
  const renderable =
    fetched?.type === "file_change"
      ? getRenderablePatch(
          toolCallDiff(fetched, workspaceRoot, messages).patch,
          "inline-tool-diff",
          {},
          messages,
        )
      : null;
  const files = renderable?.kind === "files" ? renderable.files : [];
  const workerPool = useDiffWorkerPool();
  const workersReady = useDiffWorkerPoolReady(workerPool);
  const showDiff = files.length > 0 && workersReady;
  // Waiting on the provider, the detail fetch or the diff workers all look the same: the icon
  // spins and nothing shows under it until the whole diff can.
  const providerRunning =
    isWorking && workEntry.runId === latestRunId && workEntry.toolLifecycleStatus === "inProgress";
  const loading =
    providerRunning ||
    (item.status === "completed" && (detail.isPending || (files.length > 0 && !workersReady)));

  // The diff is always capped from first paint, so highlighting landing late never jumps the
  // list; measuring only decides whether the cap actually hides anything.
  const measureContent = (content: HTMLDivElement | null) => {
    if (!content) return;
    const measure = () => setOverflows(content.offsetHeight > COLLAPSED_HEIGHT_PX + 1);
    measure();
    return observeResize(content, measure);
  };

  const absolute = (filePath: string) =>
    filePath.startsWith("/") || !workspaceRoot ? filePath : joinPath(workspaceRoot, filePath, "/");
  const path = item.changes?.[0]?.path ?? item.fileName;
  const absolutePath = absolute(path);
  const displayPath = workspaceRelativeFilePath(absolutePath, workspaceRoot) ?? path;
  const extraFiles = (item.changes?.length ?? 1) - 1;
  const firstLine = files[0]?.hunks[0]?.additionStart;
  // Nothing was written, so there's no diff to fetch; the row still opens the file.
  const failed = item.status === "failed";

  const open = (target: string, line: number | undefined) =>
    openInEditor(line ? `${target}:${line}` : target);

  // Inset like a work log card so the icon lines up with theirs; the diff pulls back out to full width.
  return (
    // A failure tints the whole card-width box, not the inset row, so it lines up like a card.
    // Failed edits in a row share a timeline row; squaring their inner corners joins the boxes.
    <div
      className={cn(
        "px-(--work-log-card-edge)",
        failed && "rounded-lg bg-destructive/8 not-first:rounded-t-none not-last:rounded-b-none",
      )}
    >
      <WorkLogRow
        data-work-entry-id={workEntry.id}
        data-v2-item-type="file_change"
        onClick={() => {
          // A click on a diff line already opened the editor at that line.
          if (lineClickedRef.current) {
            lineClickedRef.current = false;
            return;
          }
          open(absolutePath, firstLine);
        }}
        toggle={{
          role: "button",
          tabIndex: 0,
          onKeyDown: (event) => {
            if (event.key === "Enter") open(absolutePath, firstLine);
          },
        }}
        icon={
          <span
            className={cn(
              "flex items-center justify-center",
              failed ? failedToolIconClassName : "text-icon-muted",
              workLogIconSizeClassName,
            )}
            role={failed ? "img" : undefined}
            aria-label={failed ? "Edit failed" : undefined}
          >
            {loading ? (
              <RunningToolIcon />
            ) : (
              <ToolActivityIconView
                icon={failed ? undefined : (workEntry.toolIcon ?? workEntry.toolSource?.icon)}
                fallbackName={failed ? "x" : workEntryIconName(workEntry)}
                className={cn("block shrink-0 stroke-2", workLogIconSizeClassName)}
                muted={!failed}
              />
            )}
          </span>
        }
        label={
          <span className="text-secondary-label">
            {verbFor(item)} {displayPath}
            {extraFiles > 0 ? ` +${extraFiles} more` : ""}
          </span>
        }
        trailing={
          <TimelineRowTimestamp
            createdAt={workEntry.createdAt}
            timestampFormat={ctx.timestampFormat}
            className="hidden"
          />
        }
      >
        {showDiff ? (
          <div className="-mx-(--work-log-card-edge) mt-0.5 mb-1.5 overflow-hidden rounded-md border border-border/60">
            <div
              className="relative overflow-hidden"
              style={showAll ? undefined : { maxHeight: COLLAPSED_HEIGHT_PX }}
            >
              <div ref={measureContent}>
                <WorkerPoolContext value={workerPool}>
                  {files.map((file) => (
                    <FileDiff
                      key={resolveFileDiffPath(file)}
                      fileDiff={file}
                      style={DIFF_STYLE}
                      options={{
                        diffStyle: "unified",
                        disableFileHeader: files.length === 1,
                        hunkSeparators: "simple",
                        // The worker pool highlights changed words with its own setting either way.
                        lineDiffType: "word-alt",
                        overflow: "wrap",
                        theme: themeName,
                        themeType: appearance,
                        preferredHighlighter: PREFERRED_HIGHLIGHTER,
                        unsafeCSS: DIFF_VIEW_UNSAFE_CSS,
                        onLineClick: ({ lineNumber }) => {
                          lineClickedRef.current = true;
                          // Diff headers are workspace-relative by now; one file keeps the row's path.
                          open(
                            files.length === 1 ? absolutePath : absolute(resolveFileDiffPath(file)),
                            lineNumber,
                          );
                        },
                      }}
                    />
                  ))}
                </WorkerPoolContext>
              </div>
              {overflows && !showAll ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-background to-transparent" />
              ) : null}
            </div>
            {overflows ? (
              <button
                type="button"
                className="w-full border-t border-border/60 py-1.5 text-3xs uppercase tracking-widest text-muted-foreground/70 hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation();
                  setShowAll((value) => !value);
                  syncLayout();
                }}
              >
                {showAll ? "Show less" : "Show more"}
              </button>
            ) : null}
          </div>
        ) : null}
      </WorkLogRow>
    </div>
  );
}
