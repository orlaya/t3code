import { isMobileViewport } from "./components/ui/sidebar";

/** The chat column never gets narrower than this beside a docked right panel. */
export const RIGHT_PANEL_CHAT_MIN_WIDTH = 360;
/** Low enough for a file tree on its own; wider surfaces are the user's call. */
export const RIGHT_PANEL_MIN_WIDTH = 200;

export type ThreadPanelPresentation = "inline" | "popover";

// Read from the DOM so non-React callers (agent-opened previews) see the same layout.
// The sidebar's width variable and state attribute flip at once on toggle, before
// the open/close animation, so the decision never wavers mid-animation.
function sidebarWrapper(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="sidebar-wrapper"]');
}

/** Width the left thread sidebar takes from the window when open; 0 when it overlays or is absent. */
function leftSidebarWidth(wrapper: HTMLElement | null): number {
  if (!wrapper?.querySelector("[data-app-sidebar]") || isMobileViewport()) return 0;
  return Number.parseFloat(getComputedStyle(wrapper).getPropertyValue("--sidebar-width")) || 0;
}

/** Whether the chat keeps its minimum beside a minimum-width docked panel, with the sidebar open or closed. */
export function rightPanelDocks(sidebarOpen: boolean): boolean {
  const sidebar = sidebarOpen ? leftSidebarWidth(sidebarWrapper()) : 0;
  return window.innerWidth - sidebar >= RIGHT_PANEL_CHAT_MIN_WIDTH + RIGHT_PANEL_MIN_WIDTH;
}

/** Whether the right panel shows as an overlay sheet for the current window and sidebar. */
export function isRightPanelSheetLayout(): boolean {
  const open = sidebarWrapper()?.getAttribute("data-sidebar-state") === "expanded";
  return !rightPanelDocks(open);
}

/** Calls back when the window or the left sidebar's open state or width changes. */
export function observeRightPanelRoom(callback: () => void): () => void {
  window.addEventListener("resize", callback);
  const wrapper = sidebarWrapper();
  const observer = new MutationObserver(callback);
  if (wrapper) {
    observer.observe(wrapper, { attributeFilter: ["data-sidebar-state", "style"] });
  }
  return () => {
    window.removeEventListener("resize", callback);
    observer.disconnect();
  };
}
