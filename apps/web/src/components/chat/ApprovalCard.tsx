import { T } from "gt-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "~/lib/utils";

/** The bordered card a waiting approval sits in, matching the work log's cards. */
export function ApprovalCard({
  subject,
  children,
  footer,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** What the approval is for, beside the heading; a plain command needs none. */
  subject?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div
      {...props}
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border border-border/45 bg-card/25 text-xs",
        className,
      )}
    >
      <div className="flex min-w-0 items-baseline gap-2 px-2.5 pt-2 pb-0.5 text-3xs uppercase tracking-widest">
        <span className="shrink-0 text-warning">
          <T>Needs approval</T>
        </span>
        {subject ? <span className="truncate text-muted-foreground">{subject}</span> : null}
      </div>
      {children}
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-1 border-t border-border/45 p-1.5">
        {footer}
      </div>
    </div>
  );
}

/** A line of supporting text under what the approval asks. */
export function ApprovalCardNote({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={cn("px-2.5 pb-2 text-muted-foreground select-text wrap-anywhere", className)}
    />
  );
}
