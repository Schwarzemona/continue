// File name: historySidebar.ts
// © 2026 Schwarzemona All rights reserved.
import { useSyncExternalStore } from "react";
import { getLocalStorage, setLocalStorage } from "../../util/localStorage";

export const DEFAULT_SIDEBAR_WIDTH = 288;
export const MIN_SIDEBAR_WIDTH = 200;
export const MAX_SIDEBAR_WIDTH = 640;

export const clampSidebarWidth = (width: number) =>
  Math.min(Math.max(width, MIN_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH);

export interface HistorySidebarState {
  isOpen: boolean;
  width: number;
}

let snapshot: HistorySidebarState = {
  isOpen: getLocalStorage("historySidebarOpen") ?? false,
  width: getLocalStorage("historySidebarWidth") ?? DEFAULT_SIDEBAR_WIDTH,
};

const listeners = new Set<() => void>();

function update(next: Partial<HistorySidebarState>) {
  snapshot = { ...snapshot, ...next };
  if (next.isOpen !== undefined) {
    setLocalStorage("historySidebarOpen", snapshot.isOpen);
  }
  if (next.width !== undefined) {
    setLocalStorage("historySidebarWidth", snapshot.width);
  }
  listeners.forEach((listener) => {
    listener();
  });
}

export function toggleHistorySidebar() {
  update({ isOpen: !snapshot.isOpen });
}

export function setHistorySidebarWidth(width: number) {
  update({ width: clampSidebarWidth(width) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHistorySidebarState(): HistorySidebarState {
  return useSyncExternalStore(subscribe, () => snapshot);
}
