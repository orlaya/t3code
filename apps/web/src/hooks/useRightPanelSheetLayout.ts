import { useSyncExternalStore } from "react";

import { isRightPanelSheetLayout, observeRightPanelRoom } from "../rightPanelLayout";

// Element fullscreen grows the viewport to the screen. Switching layout then would remount
// the panel, and removing the fullscreen element (e.g. a video) makes the browser exit fullscreen.
// The snapshot is cached because the check reads computed style, which render must not pay for.
let snapshot = false;
const listeners = new Set<() => void>();
let stopObserving: (() => void) | null = null;

function recompute() {
  if (document.fullscreenElement) return;
  const next = isRightPanelSheetLayout();
  if (next === snapshot) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (stopObserving === null) {
    const stopRoom = observeRightPanelRoom(recompute);
    document.addEventListener("fullscreenchange", recompute);
    stopObserving = () => {
      stopRoom();
      document.removeEventListener("fullscreenchange", recompute);
    };
  }
  recompute();
  return () => {
    listeners.delete(callback);
    if (listeners.size === 0) {
      stopObserving?.();
      stopObserving = null;
    }
  };
}

function getSnapshot() {
  // Before anything subscribes, nothing keeps the cache current.
  if (stopObserving === null && !document.fullscreenElement) snapshot = isRightPanelSheetLayout();
  return snapshot;
}

function getServerSnapshot() {
  return false;
}

export function useRightPanelSheetLayout(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
