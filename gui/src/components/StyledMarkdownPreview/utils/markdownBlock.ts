// File name: markdownBlock.ts
// © 2026 Schwarzemona All rights reserved.
export function headerIsMarkdown(header: string): boolean {
  return (
    header === "md" ||
    header === "markdown" ||
    header === "gfm" ||
    header === "github-markdown" ||
    header.includes(" md") ||
    header.includes(" markdown") ||
    header.includes(" gfm") ||
    header.includes(" github-markdown") ||
    header.split(" ")[0]?.split(".").pop() === "md" ||
    header.split(" ")[0]?.split(".").pop() === "markdown" ||
    header.split(" ")[0]?.split(".").pop() === "gfm"
  );
}

export class MarkdownBlockStateTracker {
  private readonly trimmedLines: string[];
  private readonly bareBacktickPositions: Set<number>;

  constructor(allLines: string[]) {
    this.trimmedLines = allLines.map((line) => line.trim());
    this.bareBacktickPositions = new Set<number>();

    for (let i = 0; i < this.trimmedLines.length; i++) {
      if (/^`+$/.test(this.trimmedLines[i])) {
        this.bareBacktickPositions.add(i);
      }
    }
  }

  getTrimmedLines(): string[] {
    return this.trimmedLines;
  }

  isBareBacktickLine(index: number): boolean {
    return this.bareBacktickPositions.has(index);
  }

  getRemainingBareBackticksAfter(currentIndex: number): number {
    let count = 0;
    for (const position of this.bareBacktickPositions) {
      if (position > currentIndex) {
        count++;
      }
    }
    return count;
  }
}
