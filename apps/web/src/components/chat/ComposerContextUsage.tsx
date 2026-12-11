import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import { useGT } from "gt-react";

import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { cn } from "../../lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { ContextWindowTooltip, readContextWindow } from "./ThreadDetailsUsage";

// Only the used count; the thread details panel shows it against the window's size.
export function ComposerContextUsage({ usage }: { readonly usage: ContextWindowSnapshot }) {
  const gt = useGT();
  const { tone } = readContextWindow(usage);
  const usedTokens = formatContextWindowTokens(usage.usedTokens, useFormattingLocale());
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            aria-label={gt`Context: ${{ usedTokens }} tokens used`}
            data-composer-context-control
            className={cn(
              "ml-auto shrink-0 cursor-default rounded-md px-1.75 whitespace-nowrap tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              tone === "error"
                ? "text-error-foreground"
                : tone === "warning"
                  ? "text-warning-foreground"
                  : "text-muted-foreground",
            )}
          />
        }
      >
        {usedTokens}
      </TooltipTrigger>
      <TooltipPopup side="top">
        <div className="flex flex-col gap-0.5">
          <ContextWindowTooltip usage={usage} />
        </div>
      </TooltipPopup>
    </Tooltip>
  );
}
