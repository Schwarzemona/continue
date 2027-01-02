// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RangeInFileWithContents, SymbolWithRange } from "core";

const terminalLanguages = ["bash", "sh"];
const commonTerminalCommands = [
  "npm",
  "pnpm",
  "yarn",
  "bun",
  "deno",
  "npx",
  "cd",
  "ls",
  "pwd",
  "pip",
  "python",
  "node",
  "git",
  "curl",
  "wget",
  "rbenv",
  "gem",
  "ruby",
  "bundle",
];

export function isTerminalCodeBlock(
  language: string | undefined | null,
  text: string,
) {
  if (language !== undefined && language !== null && language !== "") {
    return terminalLanguages.includes(language);
  }
  return (
    text.trim().split("\n").length === 1 ||
    commonTerminalCommands.some((c) => text.trim().startsWith(c))
  );
}

function childToText(child: unknown): string {
  if (typeof child === "string") {
    return child;
  } else if (
    typeof child === "object" &&
    child !== null &&
    "props" in child &&
    child.props !== null &&
    typeof child.props === "object"
  ) {
    return childToText((child.props as { children?: unknown }).children);
  } else if (Array.isArray(child)) {
    return childrenToText(child);
  }
  return "";
}

export function childrenToText(children: unknown[]) {
  return children.map((child: unknown) => childToText(child)).join("");
}

export function matchCodeToSymbolOrFile(
  content: string,
  symbols: SymbolWithRange[],
  rifs: RangeInFileWithContents[],
): SymbolWithRange | RangeInFileWithContents | undefined {
  // Insert file links for matching previous context items
  // With some reasonable limitations on what might be a filename
  if (rifs.length && content.includes(".") && content.length > 2) {
    const match = rifs.find(
      (rif) => rif.filepath.split("/").pop() === content, // Exact match for last segment of URI
    );

    if (match) {
      return match;
    }
  }

  // Insert symbols for exact matches
  const exactSymbol = symbols.find((s) => s.name === content);
  if (exactSymbol) {
    return exactSymbol;
  }

  // Partial matches - this is the case where the llm returns e.g. `subtract(number)` instead of `subtract`
  const partialSymbol = symbols.find((s) => content.startsWith(s.name));
  if (partialSymbol) {
    return partialSymbol;
  }
}

export function isSymbolNotRif(
  item: SymbolWithRange | RangeInFileWithContents,
): item is SymbolWithRange {
  // RangeInFileWithContents には type がない。型上は SymbolWithRange.type 必須だが、
  // 実行時に undefined の場合を従来どおり「シンボルではない」と判定するため unknown で受ける
  return "type" in item && (item as { type?: unknown }).type !== undefined;
}
