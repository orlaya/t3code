import {
  type ApprovalTextPart,
  approvalTextParts,
} from "@t3tools/client-runtime/state/thread-requests";
import { useGT, plural, part as gtPart } from "gt-react";
import { useState } from "react";
import { observeResize } from "~/lib/observeResize";
import { cn } from "~/lib/utils";
import { getVirtualizedScrollFadeClassName } from "../ui/scroll-area";
import { ShellCommandBlock } from "./ShellCommandBlock";

// Colouring draws an element per word, so a very long command stays plain.
const MAX_HIGHLIGHTED_COMMAND_LENGTH = 10_000;

/**
 * What an approval asks to run, as it will run: characters a screen would not draw are shown by
 * name, and the text fades at an edge it runs past. Text too long to show in full is shown as its
 * beginning and its end, with a note between them of how much is left out.
 */
export function ApprovalText({
  text,
  label,
  command = false,
}: {
  text: string;
  label?: string;
  /** Colours the text as a shell command, unless it has named characters, which must stand out. */
  command?: boolean;
}) {
  const gt = useGT();
  const { parts, tail, hiddenLength } = approvalTextParts(text);
  const cut = hiddenLength > 0;
  const highlighted =
    command &&
    !cut &&
    text.length <= MAX_HIGHLIGHTED_COMMAND_LENGTH &&
    !parts.some((part) => part.named);
  return (
    <>
      <ApprovalTextBox
        parts={parts}
        label={label}
        command={highlighted ? text : undefined}
        detail={cut ? "cut" : "complete"}
      />
      {cut ? (
        <>
          <span className="block px-2.5 py-1 font-sans text-xs text-warning-foreground">
            {gt`${plural(
              { count: hiddenLength },
              {
                one: gtPart`… ${{ hidden: hiddenLength.toLocaleString() }} character in the middle is not shown.`,
                other: gtPart`… ${{ hidden: hiddenLength.toLocaleString() }} characters in the middle are not shown.`,
              },
            )} The text ends with:`}
          </span>
          <ApprovalTextBox parts={tail} detail="end" fromEnd />
        </>
      ) : null}
    </>
  );
}

function ApprovalTextBox({
  parts,
  label,
  command,
  detail,
  fromEnd = false,
}: {
  parts: ReadonlyArray<ApprovalTextPart>;
  label?: string | undefined;
  command?: string | undefined;
  detail: "complete" | "cut" | "end";
  /** Opens scrolled to its last line: the end of the text is what this box is for. */
  fromEnd?: boolean;
}) {
  const [fade, setFade] = useState({ top: false, bottom: false });
  const measure = (box: HTMLElement) => {
    const top = box.scrollTop > 1;
    const bottom = box.scrollHeight - box.scrollTop - box.clientHeight > 1;
    setFade((current) =>
      current.top === top && current.bottom === bottom ? current : { top, bottom },
    );
  };
  const watch = (box: HTMLElement | null) => {
    if (!box) return;
    if (fromEnd) box.scrollTop = box.scrollHeight;
    measure(box);
    return observeResize(box, () => measure(box));
  };
  return (
    <code
      ref={watch}
      aria-label={label}
      className={cn(
        "block max-h-80 min-w-0 overflow-auto whitespace-pre-wrap px-2.5 pt-1 pb-2 font-mono text-xs leading-5 text-foreground select-text wrap-anywhere focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70",
        getVirtualizedScrollFadeClassName(fade),
      )}
      data-approval-detail={detail}
      onScroll={(event) => measure(event.currentTarget)}
      tabIndex={0}
    >
      {command !== undefined ? (
        <ShellCommandBlock command={command} />
      ) : (
        parts.map((part, index) =>
          part.named ? (
            // oxlint-disable-next-line react/no-array-index-key -- parts never reorder and two may read alike
            <span key={index} className="rounded-xs bg-warning-surface text-warning-foreground">
              {part.text}
            </span>
          ) : (
            part.text
          ),
        )
      )}
    </code>
  );
}
