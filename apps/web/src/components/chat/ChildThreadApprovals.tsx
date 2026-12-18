import { useAtomValue } from "@effect/atom-react";
import {
  AuthOrchestrationOperateScope,
  type ProviderApprovalDecision,
  type RuntimeRequestId,
  type ScopedThreadRef,
} from "@t3tools/contracts";
import type { ChildThreadApproval } from "@t3tools/client-runtime/state/thread-requests";
import {
  fullAccessOverrideExplanation,
  PUSH_HOOKS_APPROVAL_QUESTION,
} from "@t3tools/client-runtime/state/thread-requests";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";
import { useEnvironmentScope } from "../../state/session";
import { childThreadApprovalsAtom, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { ApprovalCard, ApprovalCardNote } from "./ApprovalCard";
import { type ApproveShortcut, canApprove } from "./approvalShortcut";
import { ApprovalText } from "./ApprovalText";
import { ComposerPendingApprovalActions } from "./ComposerPendingApprovalActions";
import { PushHooksApprovalDetails } from "./PushHooksApprovalDetails";

function ChildApproval({
  entry,
  approveShortcut,
}: {
  entry: ChildThreadApproval;
  approveShortcut: ApproveShortcut | null;
}) {
  const canRespond = useEnvironmentScope(entry.thread.environmentId, AuthOrchestrationOperateScope);
  const respondToApproval = useAtomCommand(threadEnvironment.respondToApproval, {
    reportFailure: false,
  });
  const gt = useGT();
  const messages = useMessages();
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { approval } = entry;
  const respond = async (requestId: RuntimeRequestId, decision: ProviderApprovalDecision) => {
    if (!canRespond || responding) return;
    setResponding(true);
    setError(null);
    const result = await respondToApproval({
      environmentId: entry.thread.environmentId,
      input: { threadId: entry.thread.threadId, requestId, decision },
    });
    if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
      const failure = squashAtomCommandFailure(result);
      setError(
        failure instanceof Error ? failure.message : gt`Failed to submit approval decision.`,
      );
    }
    setResponding(false);
    return result;
  };
  return (
    // The composer area floats over the timeline, so the card needs a solid backing.
    <div className="shrink-0 rounded-lg bg-background">
      <ApprovalCard
        role="group"
        aria-label={gt`Approval from ${{ title: entry.title }}`}
        subject={entry.title}
        footer={
          approval.responseCapability === "live" ? (
            <ComposerPendingApprovalActions
              requestId={approval.requestId}
              isResponding={responding}
              canRespond
              disabled={!canRespond}
              options={approval.options}
              approveShortcut={canRespond ? approveShortcut : null}
              onRespondToApproval={respond}
            />
          ) : (
            <span className="px-1 py-0.5 text-warning">
              <T>Provider process is gone. Interrupt or restart the child thread to respond.</T>
            </span>
          )
        }
      >
        {approval.pushHooks ? (
          <>
            <ApprovalCardNote className="pt-1 pb-1 text-foreground">
              {messages(PUSH_HOOKS_APPROVAL_QUESTION)}
            </ApprovalCardNote>
            <ApprovalCardNote>
              <PushHooksApprovalDetails pushHooks={approval.pushHooks} />
            </ApprovalCardNote>
          </>
        ) : (
          <ApprovalText
            text={approval.detail || approval.requestKind}
            command={approval.requestKind === "command" && Boolean(approval.detail)}
          />
        )}
        {approval.appName ? <ApprovalCardNote>{approval.appName}</ApprovalCardNote> : null}
        {approval.reason ? <ApprovalCardNote>{approval.reason}</ApprovalCardNote> : null}
        {approval.fullAccessOverride ? (
          <ApprovalCardNote>
            {fullAccessOverrideExplanation(approval.fullAccessOverride, messages)}
          </ApprovalCardNote>
        ) : null}
        {error !== null ? (
          <ApprovalCardNote role="alert" className="text-destructive">
            {error}
          </ApprovalCardNote>
        ) : null}
      </ApprovalCard>
    </div>
  );
}

export function ChildThreadApprovals({
  threadRef,
  approveShortcut = null,
}: {
  threadRef: ScopedThreadRef | null;
  /** Goes to the first approval it can answer; null while it answers one of the thread's own. */
  approveShortcut?: ApproveShortcut | null;
}) {
  const approvals = useAtomValue(childThreadApprovalsAtom(threadRef));
  if (approvals.length === 0) return null;
  const shortcutEntry = approvals.find((entry) => canApprove(entry.approval));
  return (
    <div className="mb-2 flex max-h-[28rem] flex-col gap-2 overflow-auto">
      {approvals.map((entry) => (
        <ChildApproval
          key={JSON.stringify([
            entry.thread.environmentId,
            entry.thread.threadId,
            entry.approval.requestId,
          ])}
          entry={entry}
          approveShortcut={entry === shortcutEntry ? approveShortcut : null}
        />
      ))}
    </div>
  );
}
