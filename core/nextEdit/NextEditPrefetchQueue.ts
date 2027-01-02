// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Position, Range, RangeInFile } from "..";
import { NextEditProvider } from "./NextEditProvider";
import type { NextEditChainContext, NextEditOutcome } from "./types";

export interface ProcessedItem {
  location: RangeInFile;
  outcome: NextEditOutcome; // Result from the model
}

/**
 * Keeps a queue of the broken down diffs from a changed editable range, as determined in core/nextEdit/diff.ts
 */
/**
 * This is where the chain is stored. Think of it as a regular queue, but being a singleton because we need one source of truth for the chain.
 * I originally intended this to be a separate data structure to handle prefetching next edit outcomes from the model in the background.
 * Due to subpar results, lack of satisfactory next edit location suggestion algorithms and token cost/latency issues, I scratched the idea.
 */
export class PrefetchQueue {
  private static instance: PrefetchQueue | null = null;

  private unprocessedQueue: RangeInFile[] = [];
  private processedQueue: ProcessedItem[] = [];
  private prefetchLimit: number;
  private abortController: AbortController;

  private usingFullFileDiff = true;

  private constructor(prefetchLimit = 3) {
    this.prefetchLimit = prefetchLimit;
    this.abortController = new AbortController();
  }

  public static getInstance(prefetchLimit = 3): PrefetchQueue {
    PrefetchQueue.instance ??= new PrefetchQueue(prefetchLimit);

    return PrefetchQueue.instance;
  }

  initialize(usingFullFileDiff: boolean) {
    this.usingFullFileDiff = usingFullFileDiff;
  }

  // Queue management methods
  enqueueUnprocessed(location: RangeInFile): void {
    this.unprocessedQueue.push(location);
  }

  private dequeueUnprocessed(): RangeInFile | undefined {
    return this.unprocessedQueue.shift();
  }

  enqueueProcessed(item: ProcessedItem): void {
    this.processedQueue.push(item);
  }

  dequeueProcessed(): ProcessedItem | undefined {
    return this.processedQueue.shift();
  }

  // Process items from unprocessed queue
  // 呼び出し側（protocol 経由）の selectedCompletionInfo.range は型が
  // DOM の Range になっており core の Range と食い違うため、unknown で
  // 受けて形を検証してから渡す。
  async process(
    ctx: Omit<NextEditChainContext, "selectedCompletionInfo"> & {
      selectedCompletionInfo?: { text: string; range: unknown };
    },
  ): Promise<void> {
    const chainCtx: NextEditChainContext = {
      ...ctx,
      selectedCompletionInfo:
        ctx.selectedCompletionInfo !== undefined &&
        isRange(ctx.selectedCompletionInfo.range)
          ? {
              text: ctx.selectedCompletionInfo.text,
              range: ctx.selectedCompletionInfo.range,
            }
          : undefined,
    };
    while (
      this.unprocessedQueue.length > 0 &&
      this.processedQueue.length < this.prefetchLimit &&
      !this.abortController.signal.aborted
    ) {
      const location = this.dequeueUnprocessed();
      console.log("processing:");
      console.log(
        `${location?.range.start.line} to ${location?.range.end.line}`,
      );

      if (!location) break;

      try {
        const outcome =
          await NextEditProvider.getInstance().provideInlineCompletionItemsWithChain(
            chainCtx,
            location,
            this.abortController.signal,
            this.usingFullFileDiff,
          );

        if (!outcome) {
          console.log("outcome is undefined");
          continue;
        }

        this.enqueueProcessed({
          location,
          outcome,
        });

        console.log(
          "the length of processed queue after processing is:",
          this.processedQueue.length,
        );
      } catch (error) {
        // await の間に abort() され得るため、while 条件の narrowing を
        // 引き継がない形で signal を読み直して判定する
        const { signal } = this.abortController;
        if (!signal.aborted) {
          // Handle error
          console.error("Error processing item:", error);
        }
        // If aborted, we just stop processing
        break;
      }
    }
  }

  // Abort all operations
  abort(): void {
    this.abortController.abort();
    this.clear();

    // Create a new AbortController for future operations
    this.abortController = new AbortController();
  }

  // Clear all queues
  clear(): void {
    this.unprocessedQueue = [];
    this.processedQueue = [];
  }

  // Additional helper methods
  get unprocessedCount(): number {
    return this.unprocessedQueue.length;
  }

  get processedCount(): number {
    return this.processedQueue.length;
  }

  peekProcessed(): ProcessedItem | undefined {
    return this.processedQueue[0];
  }

  peekThreeProcessed(): void {
    const count = Math.min(3, this.processedQueue.length);
    const firstThree = this.processedQueue.slice(0, count);
    firstThree.forEach((item, index) => {
      console.debug(
        `Item ${index + 1}: ${item.location.range.start.line} to ${item.location.range.end.line}`,
      );
    });
  }

  setPreetchLimit(limit: number): void {
    this.prefetchLimit = limit;
  }
}

function isPosition(value: unknown): value is Position {
  return (
    typeof value === "object" &&
    value !== null &&
    "line" in value &&
    typeof value.line === "number" &&
    "character" in value &&
    typeof value.character === "number"
  );
}

function isRange(value: unknown): value is Range {
  return (
    typeof value === "object" &&
    value !== null &&
    "start" in value &&
    isPosition(value.start) &&
    "end" in value &&
    isPosition(value.end)
  );
}
