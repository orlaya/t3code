import { useLayoutEffect, useRef } from "react";

import { useOptionalSidebar } from "../components/ui/sidebar";
import { rightPanelDocks } from "../rightPanelLayout";

/**
 * When the left sidebar and a docked right panel don't both fit beside the
 * chat, opening one closes the other. The panel opens from many places (store
 * actions, shortcuts, links), so this watches the open states rather than
 * every handler. Switching threads is not an open, so it never hands off.
 */
export function useRightPanelSidebarHandoff(input: {
  readonly enabled: boolean;
  readonly scopeKey: string;
  readonly rightPanelOpen: boolean;
  readonly closeRightPanel: () => void;
}) {
  const { enabled, scopeKey, rightPanelOpen, closeRightPanel } = input;
  const sidebar = useOptionalSidebar();
  const sidebarOpen = sidebar !== null && !sidebar.isMobile && sidebar.open;
  const setSidebarOpen = sidebar?.setOpen;
  const previous = useRef({ scopeKey, sidebarOpen, rightPanelOpen });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reacts to either panel opening before paint, so the loser closes without a frame of overlap
  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = { scopeKey, sidebarOpen, rightPanelOpen };
    if (!enabled || was.scopeKey !== scopeKey) return;
    if (!sidebarOpen || !rightPanelOpen || rightPanelDocks(true)) return;
    if (!was.sidebarOpen) {
      closeRightPanel();
    } else if (!was.rightPanelOpen && rightPanelDocks(false)) {
      setSidebarOpen?.(false);
    }
  }, [enabled, scopeKey, sidebarOpen, rightPanelOpen, closeRightPanel, setSidebarOpen]);
}
