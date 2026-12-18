import type { RuntimeRequestId } from "@t3tools/contracts";
import { createContext, type Ref } from "react";

import type { PendingApproval } from "../../session-logic";

/** The approve shortcut's keys, and where the one hint showing them is on the page. */
export interface ApproveShortcut {
  readonly label: string | null;
  readonly hintRef: Ref<HTMLElement>;
}

/** Set while the shortcut answers one of the thread's own approvals, not a subagent's. */
export const ApproveShortcutContext = createContext<
  (ApproveShortcut & { readonly requestId: RuntimeRequestId }) | null
>(null);

export function canApprove(
  approval: Pick<PendingApproval, "responseCapability" | "options">,
): boolean {
  return (
    approval.responseCapability === "live" &&
    (approval.options === undefined ||
      approval.options.some((option) => option.decision === "accept"))
  );
}

/**
 * Presses the Approve button that shows the hint, only if it can be seen: a button scrolled
 * away, or under the composer or a dialog, is not what is at its own position on the page.
 * Returns whether the keys were used.
 */
export function pressVisibleApproveButton(hint: HTMLElement | null, repeat: boolean): boolean {
  const button = hint?.closest("button");
  if (!hint || !button) return false;
  // Already answering. A disabled button takes no pointer, so the check below would miss it.
  if (button.disabled) return true;
  const { left, top, width, height } = hint.getBoundingClientRect();
  const atHint = hint.ownerDocument.elementFromPoint(left + width / 2, top + height / 2);
  if (!atHint || !button.contains(atHint)) return false;
  // Holding the keys down must not approve the request that follows.
  if (!repeat) button.click();
  return true;
}
