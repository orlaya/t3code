import {
  FULL_ACCESS_OVERRIDE_QUESTION,
  fullAccessOverrideExplanation,
  PUSH_HOOKS_APPROVAL_LABEL,
  PUSH_HOOKS_APPROVAL_QUESTION,
} from "@t3tools/client-runtime/state/thread-requests";
import { msg, T, useMessages, type Msg } from "gt-react";
import { memo, use } from "react";
import { type PendingApproval } from "../../session-logic";
import { InlineButton } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { ApprovalCard, ApprovalCardNote } from "./ApprovalCard";
import { ApproveShortcutContext } from "./approvalShortcut";
import { ApprovalText } from "./ApprovalText";
import { ComposerPendingApprovalActions } from "./ComposerPendingApprovalActions";
import { PushHooksApprovalDetails } from "./PushHooksApprovalDetails";
import { TimelineRowCtx } from "./timelineRowContext";

const APPROVAL_PRESENTATION = {
  command: {
    label: msg("Command approval"),
    detailLabel: msg({ context: "noun, shell command awaiting approval" })`Command`,
  },
  "file-change": {
    label: msg("File change approval"),
    detailLabel: msg("File change"),
  },
  "file-read": {
    label: msg("File read approval"),
    detailLabel: msg("File to read"),
  },
  permission: {
    label: msg("App permission approval"),
    detailLabel: msg("Permission request"),
  },
  "mcp-elicitation": {
    label: msg("App access approval"),
    detailLabel: msg("App access request"),
  },
} satisfies Record<PendingApproval["requestKind"], { label: string; detailLabel: string | Msg }>;

export const TimelinePendingApprovalRow = memo(function TimelinePendingApprovalRow({
  approval,
}: {
  approval: PendingApproval;
}) {
  const { respondingRequestIds, canOperateThread, onRespondToApproval } = use(TimelineRowCtx);
  const approveShortcut = use(ApproveShortcutContext);
  const m = useMessages();
  const presentation = APPROVAL_PRESENTATION[approval.requestKind];
  // T3 Code's own question reads as the app asking: a plain sentence, then what it names.
  const { pushHooks } = approval;
  const isCommand = approval.requestKind === "command";
  const canRespond = approval.responseCapability === "live";
  return (
    <ApprovalCard
      role="group"
      aria-label={m(pushHooks ? PUSH_HOOKS_APPROVAL_LABEL : presentation.label)}
      data-v2-item-type="approval_request"
      className="mb-2"
      subject={pushHooks || isCommand ? null : m(presentation.detailLabel)}
      footer={
        <>
          {approval.fullAccessOverride ? (
            <div className="me-auto px-1">
              <Popover>
                <PopoverTrigger openOnHover render={<InlineButton tone="muted" />}>
                  {m(FULL_ACCESS_OVERRIDE_QUESTION)}
                </PopoverTrigger>
                <PopoverPopup
                  aria-label={m(FULL_ACCESS_OVERRIDE_QUESTION)}
                  tooltipStyle
                  side="top"
                  className="max-w-[min(22rem,calc(100vw-2rem))] whitespace-normal"
                >
                  {fullAccessOverrideExplanation(approval.fullAccessOverride, m)}
                </PopoverPopup>
              </Popover>
            </div>
          ) : null}
          {!canRespond ? (
            <span className="px-1 py-0.5 text-warning">
              <T>Provider process is gone. Interrupt or restart the run to respond.</T>
            </span>
          ) : onRespondToApproval ? (
            <ComposerPendingApprovalActions
              requestId={approval.requestId}
              disabled={!canOperateThread}
              isResponding={respondingRequestIds.includes(approval.requestId)}
              canRespond={canRespond}
              options={approval.options}
              approveShortcut={
                approveShortcut?.requestId === approval.requestId ? approveShortcut : null
              }
              onRespondToApproval={onRespondToApproval}
            />
          ) : null}
        </>
      }
    >
      {pushHooks ? (
        <>
          <ApprovalCardNote className="pt-1 pb-1 text-foreground">
            {m(PUSH_HOOKS_APPROVAL_QUESTION)}
          </ApprovalCardNote>
          <ApprovalCardNote>
            <PushHooksApprovalDetails pushHooks={pushHooks} />
          </ApprovalCardNote>
        </>
      ) : (
        <ApprovalText
          text={approval.detail || m(presentation.label)}
          label={m(presentation.detailLabel)}
          command={isCommand && Boolean(approval.detail)}
        />
      )}
      {approval.appName ? <ApprovalCardNote>{approval.appName}</ApprovalCardNote> : null}
      {approval.reason ? <ApprovalCardNote>{approval.reason}</ApprovalCardNote> : null}
    </ApprovalCard>
  );
});
