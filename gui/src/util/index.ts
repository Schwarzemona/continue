// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ProfileDescription } from "core/config/ProfileLifecycleManager";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { getLocalStorage } from "./localStorage";

export type Platform = "mac" | "linux" | "windows" | "unknown";

export function getPlatform(): Platform {
  const platform = window.navigator.platform.toUpperCase();
  if (platform.includes("MAC")) {
    return "mac";
  } else if (platform.includes("LINUX")) {
    return "linux";
  } else if (platform.includes("WIN")) {
    return "windows";
  }
  return "unknown";
}

export function isMetaEquivalentKeyPressed({
  metaKey,
  ctrlKey,
}: KeyboardEvent | ReactKeyboardEvent): boolean {
  const platform = getPlatform();
  switch (platform) {
    case "mac":
      return metaKey;
    case "linux":
    case "windows":
      return ctrlKey;
    case "unknown":
    default:
      return metaKey;
  }
}

export function getMetaKeyLabel(): string {
  return getPlatform() === "mac" ? "⌘" : "Ctrl";
}

export function getAltKeyLabel(): string {
  const platform = getPlatform();
  switch (platform) {
    case "mac":
      return "⌥";
    case "linux":
    case "unknown":
    case "windows":
    default:
      return "Alt";
  }
}

export function getFontSize(): number {
  return getLocalStorage("fontSize") ?? 14;
}

export function fontSize(n: number): string {
  return `${getFontSize() + n}px`;
}

export function isWebEnvironment(): boolean {
  return (
    typeof window !== "undefined" &&
    !window.navigator.userAgent.includes("Electron")
  );
}

export function isPrerelease() {
  const extensionVersion = getLocalStorage("extensionVersion");
  if (extensionVersion === undefined || extensionVersion === "") {
    console.warn(
      `Could not find extension version in local storage, assuming it's a prerelease`,
    );
    return true;
  }
  const minor = parseInt(extensionVersion.split(".")[1], 10);
  if (minor % 2 !== 0) {
    return true;
  }
  return false;
}

export function isLocalProfile(_profile: ProfileDescription): boolean {
  return true;
}
