import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { cn } from "../../lib/utils";

const GroupedRows = createContext(false);

/** Loose work rows that follow each other stack tight; each row owns its trailing space. */
export function WorkLogBlock({
  continues = false,
  children,
}: {
  continues?: boolean | undefined;
  children: ReactNode;
}) {
  return <div className={continues ? "pb-0" : "pb-2"}>{children}</div>;
}

/** Bordered card around a work group, with an optional heading above its entries. */
export function WorkLogCard({ heading, children }: { heading?: ReactNode; children: ReactNode }) {
  return (
    <section
      aria-label="Work log"
      className="rounded-lg border border-border/45 bg-card/25 px-(--work-log-card-inset) py-0.5"
    >
      {heading}
      <WorkLogList>{children}</WorkLogList>
    </section>
  );
}

// Plus and minus reach 2px further out than a chevron's ink, so they shift in to share its
// right edge rather than its centre.
const workLogCardToggleIconClassName =
  "size-3 shrink-0 -translate-x-0.5 text-muted-foreground/70 group-hover/work-log-heading:text-foreground";

export function WorkLogCardHeading({
  count,
  expanded,
  onToggle,
}: {
  count: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className={cn(
        "group/work-log-heading flex w-full cursor-pointer items-center justify-between gap-2 px-0.5 pt-1 pb-0.5 text-left",
        focusRingClassName,
      )}
    >
      <span className="text-3xs uppercase tracking-widest text-muted-foreground/70">
        Work log ({count})
      </span>
      {/* Plus / minus rather than a chevron, so skimming never mistakes it for a row. */}
      <WorkLogChevronSlot>
        {expanded ? (
          <MinusIcon aria-hidden className={workLogCardToggleIconClassName} />
        ) : (
          <PlusIcon aria-hidden className={workLogCardToggleIconClassName} />
        )}
      </WorkLogChevronSlot>
    </button>
  );
}

/**
 * The right-hand chevron box for rows and the card heading, so their chevrons share a column.
 * The glyph's own side padding makes it look inset, so the box pulls into the gutter to mirror
 * the icons on the left.
 */
export function WorkLogChevronSlot({
  className,
  children,
}: {
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <span
      className={cn("-me-1 flex h-4 w-3 shrink-0 items-center justify-center", className)}
      aria-hidden
    >
      {children}
    </span>
  );
}

export function WorkLogList({ children }: { children: ReactNode }) {
  return (
    <GroupedRows value>
      <div className="flex min-w-0 flex-col">{children}</div>
    </GroupedRows>
  );
}

type RowContent = {
  icon?: ReactNode;
  label: ReactNode;
  trailing?: ReactNode;
  wrapLabel?: boolean;
};

const focusRingClassName =
  "rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70";

type LineProps = Omit<ComponentProps<"div">, "className" | "style" | "children">;

function WorkLogLine({ icon, label, trailing, wrapLabel, ...lineProps }: RowContent & LineProps) {
  return (
    <div
      {...lineProps}
      className={cn(
        "flex min-h-6 min-w-0 gap-1 text-work-log leading-relaxed select-none [&_*]:select-none",
        wrapLabel ? "items-start" : "items-center",
        lineProps.role === "button" && focusRingClassName,
      )}
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
        {icon ? (
          <span className="relative w-(--work-log-icon-size) shrink-0 leading-0">
            <span className="inline-block h-6 w-full overflow-hidden align-[calc(0.5cap_-_0.75rem)]">
              <span className="flex size-full items-center justify-center">{icon}</span>
            </span>
          </span>
        ) : null}
        <div
          className={cn(
            "min-w-0 flex-1 text-secondary-label",
            !wrapLabel && "truncate [&_*]:whitespace-nowrap",
          )}
        >
          {label}
        </div>
      </div>
      {trailing}
    </div>
  );
}

function useRowClassName(interactive: boolean, focusable = interactive, failed = false) {
  const grouped = use(GroupedRows);
  return cn(
    "group/timeline-row relative w-full min-w-0 rounded-md px-0.5 text-left transition-colors",
    grouped ? "py-0" : "py-0.5",
    interactive && "cursor-pointer",
    focusable && focusRingClassName,
    failed && "bg-destructive/8",
  );
}

export function WorkLogButton({
  icon,
  label,
  trailing,
  wrapLabel = false,
  ...buttonProps
}: RowContent & Omit<ComponentProps<"button">, "className" | "style" | "children">) {
  const className = useRowClassName(true);
  return (
    <button {...buttonProps} type="button" className={className}>
      <WorkLogLine icon={icon} label={label} trailing={trailing} wrapLabel={wrapLabel} />
    </button>
  );
}

type RowProps = Omit<ComponentProps<"div">, "className" | "style"> & {
  toggle?: LineProps | undefined;
  failed?: boolean | undefined;
};

/**
 * Div disclosure permits selectable detail and nested actions. `toggle` goes on
 * the header line only: assistive tech hides a button's children.
 */
export function WorkLogRow({
  icon,
  label,
  trailing,
  wrapLabel = false,
  toggle,
  failed = false,
  children,
  ...rowProps
}: RowContent & RowProps) {
  const className = useRowClassName(rowProps.onClick !== undefined, false, failed);
  const detailsId = useId();
  return (
    <div {...rowProps} className={className}>
      <WorkLogLine
        aria-controls={toggle ? detailsId : undefined}
        {...toggle}
        icon={icon}
        label={label}
        trailing={trailing}
        wrapLabel={wrapLabel}
      />
      {toggle ? <div id={detailsId}>{children}</div> : children}
    </div>
  );
}

const LIVE_EDGE_PX = 4;

export function WorkLogDetails({
  children,
  kind = "text",
  followLive = false,
}: {
  children: ReactNode;
  kind?: "text" | "panel" | "compact-panel" | "media";

  followLive?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const atLiveEdgeRef = useRef(true);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- pins the scroller's scrollTop to the bottom after each commit while following live output
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (followLive && atLiveEdgeRef.current && scroller) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  });
  return (
    <div
      ref={scrollerRef}
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        atLiveEdgeRef.current = scrollHeight - scrollTop - clientHeight <= LIVE_EDGE_PX;
      }}
      className={cn(
        "cursor-auto",
        kind === "text"
          ? "ms-(--work-log-label-inset) flex max-h-96 flex-col gap-3 overflow-auto px-0.5 py-1 select-text"
          : kind === "panel"
            ? "ms-1 mt-0.5 mb-1.5 pb-2"
            : kind === "compact-panel"
              ? "ms-1 my-0.5"
              : "ms-1 mt-1",
      )}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}
