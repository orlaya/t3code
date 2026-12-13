import { T } from "gt-react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";

import { RESIZABLE_WIDTH_PROPERTY, type ResizableWidthHandlers } from "../hooks/useResizableWidth";
import { dataTransferHasComposerMention } from "./chat/composerMentionDrag";
import { RightPanelResizeHandle } from "./preview/RightPanelResizeHandle";
import { Sheet, SheetHeader, SheetPopup, SheetTitle } from "./ui/sheet";

export function RightPanelSheet(props: {
  animationDurationMs: number;
  /** The docked panel's width, so switching layouts keeps the size the user chose. */
  width: number;
  resizeHandlers?: ResizableWidthHandlers;
  children: ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  const [mentionDragActive, setMentionDragActive] = useState(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window drag listeners: a mention dragged out of the sheet must reach the composer behind it
  useEffect(() => {
    if (!props.open) return;
    const onDragStart = (event: DragEvent) => {
      if (dataTransferHasComposerMention(Array.from(event.dataTransfer?.types ?? []))) {
        setMentionDragActive(true);
      }
    };
    const onDragEnd = () => setMentionDragActive(false);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onDragEnd);
    return () => {
      window.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("dragend", onDragEnd);
      setMentionDragActive(false);
    };
  }, [props.open]);
  return (
    <Sheet
      open={props.open}
      // Not fully modal: a fully modal dialog adds a hidden layer over the page that swallows drops.
      modal="trap-focus"
      onOpenChange={(open, eventDetails) => {
        if (open) return;
        // Base UI's dismiss handler fires on held Esc repeats after a nested popup closes.
        if (eventDetails.reason === "escape-key" && eventDetails.event.repeat) {
          return eventDetails.cancel();
        }
        props.onClose();
      }}
    >
      <SheetPopup
        transitionDurationMs={props.animationDurationMs}
        side="right"
        showCloseButton={false}
        keepMounted
        passThroughOutside={mentionDragActive}
        // A drag rewrites the property on the popup each frame, as the docked panel's host does.
        style={
          {
            [RESIZABLE_WIDTH_PROPERTY]: `${props.width}px`,
            width: `var(${RESIZABLE_WIDTH_PROPERTY})`,
          } as CSSProperties
        }
        className="max-w-[calc(100%-3rem)] wco:mt-(--workspace-topbar-height) wco:h-[calc(100%-var(--workspace-topbar-height))] wco:max-h-[calc(100%-var(--workspace-topbar-height))]"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>
            <T>Workspace panel</T>
          </SheetTitle>
        </SheetHeader>
        {props.resizeHandlers ? <RightPanelResizeHandle handlers={props.resizeHandlers} /> : null}
        {props.children}
      </SheetPopup>
    </Sheet>
  );
}
