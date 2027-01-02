// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as os from "node:os";

import * as vscode from "vscode";

function charIsEscapedAtIndex(index: number, str: string): boolean {
  if (index === 0) {
    return false;
  }
  if (str[index - 1] !== "\\") {
    return false;
  }
  return !charIsEscapedAtIndex(index - 1, str);
}

export function convertSingleToDoubleQuoteJSON(json: string): string {
  const singleQuote = "'";
  const doubleQuote = '"';
  const isQuote = (char: string) =>
    char === doubleQuote || char === singleQuote;

  let newJson = "";
  let insideString = false;
  let enclosingQuoteType = doubleQuote;
  for (let i = 0; i < json.length; i++) {
    if (insideString) {
      if (json[i] === enclosingQuoteType && !charIsEscapedAtIndex(i, json)) {
        // Close string with a double quote
        insideString = false;
        newJson += doubleQuote;
      } else if (json[i] === singleQuote) {
        if (charIsEscapedAtIndex(i, json)) {
          // Unescape single quote
          newJson = newJson.slice(0, -1);
        }
        newJson += singleQuote;
      } else if (json[i] === doubleQuote) {
        if (!charIsEscapedAtIndex(i, json)) {
          // Escape double quote
          newJson += "\\";
        }
        newJson += doubleQuote;
      } else {
        newJson += json[i];
      }
    } else if (isQuote(json[i])) {
      insideString = true;
      enclosingQuoteType = json[i];
      newJson += doubleQuote;
    } else {
      newJson += json[i];
    }
  }

  return newJson;
}

export function debounced(delay: number, fn: (...args: unknown[]) => void) {
  let timerId: NodeJS.Timeout | null;
  return (...args: unknown[]) => {
    if (timerId) {
      clearTimeout(timerId);
    }
    timerId = setTimeout(() => {
      fn(...args);
      timerId = null;
    }, delay);
  };
}

type Platform = "mac" | "linux" | "windows" | "unknown";
type Architecture = "x64" | "arm64" | "unknown";

export function getPlatform(): Platform {
  const platform = os.platform();
  if (platform === "darwin") {
    return "mac";
  } else if (platform === "linux") {
    return "linux";
  } else if (platform === "win32") {
    return "windows";
  }
  return "unknown";
}

export function getArchitecture(): Architecture {
  const arch = os.arch();
  if (arch === "x64" || arch === "ia32") {
    return "x64";
  } else if (arch === "arm64" || arch === "arm") {
    return "arm64";
  }
  return "unknown";
}

export function isUnsupportedPlatform(): {
  isUnsupported: boolean;
  reason?: string;
} {
  const platform = getPlatform();
  const arch = getArchitecture();

  if (platform === "windows" && arch === "arm64") {
    return {
      isUnsupported: true,
      reason:
        "Windows ARM64 is not currently supported due to missing native dependencies (sqlite3, onnxruntime). Please use the extension on Windows x64, macOS, or Linux instead.",
    };
  }

  // if (platform === "unknown" || arch === "unknown") {
  //   return {
  //     isUnsupported: true,
  //     reason: `Unsupported platform combination: ${os.platform()}-${os.arch()}. Continue extension supports Windows x64, macOS (Intel/Apple Silicon), and Linux (x64/ARM64).`,
  //   };
  // }

  return { isUnsupported: false };
}

export function getAltOrOption() {
  if (getPlatform() === "mac") {
    return "⌥";
  }
  return "Alt";
}

export function getMetaKeyLabel() {
  const platform = getPlatform();
  switch (platform) {
    case "mac":
      return "⌘";
    case "linux":
    case "windows":
      return "Ctrl";
    case "unknown":
    default:
      return "Ctrl";
  }
}

export function getMetaKeyName() {
  const platform = getPlatform();
  switch (platform) {
    case "mac":
      return "Cmd";
    case "linux":
    case "windows":
      return "Ctrl";
    case "unknown":
    default:
      return "Ctrl";
  }
}

export function getExtensionVersion(): string {
  const extension = vscode.extensions.getExtension("schwarzemona.sukedachi");
  // packageJSON は any のため、unknown で受けて version が文字列か検証する。
  const packageJSON: unknown = extension?.packageJSON;
  if (
    typeof packageJSON === "object" &&
    packageJSON !== null &&
    "version" in packageJSON
  ) {
    const version: unknown = packageJSON.version;
    if (typeof version === "string" && version !== "") {
      return version;
    }
  }
  return "0.1.0";
}

export function getvsCodeUriScheme(): string {
  return vscode.env.uriScheme;
}

export function isExtensionPrerelease(): boolean {
  const extensionVersion = getExtensionVersion();
  const versionParts = extensionVersion.split(".");
  if (versionParts.length >= 2) {
    const minorVersion = parseInt(versionParts[1], 10);
    if (!isNaN(minorVersion)) {
      return minorVersion % 2 !== 0;
    }
  }
  return false;
}
