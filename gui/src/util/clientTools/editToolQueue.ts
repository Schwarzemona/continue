// File name: editToolQueue.ts
// © 2026 Schwarzemona All rights reserved.
// Module-level serialization queue for client-side edit tools
// (edit_existing_file, single_find_and_replace, multi_edit).
//
// Without this, tool calls generated in the same turn run concurrently via
// Promise.all in streamNormalInput, causing two races:
// 1. Each impl reads file contents, computes new contents, then dispatches
//    applyToFile. Concurrent calls read the same stale contents and the last
//    apply silently overwrites the previous one (lost update).
// 2. Diff handler creation in the IDE is keyed on the active editor, so
//    interleaved applies can target the wrong file.
//
// A tool call acquires the lock before reading the file and holds it until its
// apply lifecycle fully completes ("closed" apply state, cancel, or error), so
// the next edit reads the already-modified contents.

let queueTail: Promise<void> = Promise.resolve();
const pendingReleases = new Map<string, () => void>();

export async function acquireEditToolLock(toolCallId: string): Promise<void> {
  let release: () => void = () => {
    // no-op: 下記の Promise 生成時で resolve を使う実体へ差し替わる
  };
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  pendingReleases.set(toolCallId, release);

  const previous = queueTail;
  queueTail = previous.then(() => gate);
  await previous;
}

export function releaseEditToolLock(toolCallId: string): void {
  const release = pendingReleases.get(toolCallId);
  if (!release) {
    return;
  }
  pendingReleases.delete(toolCallId);
  release();
}
