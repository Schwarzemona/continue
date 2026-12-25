// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useRef, useState } from "react";

export function useAppendedString(
  fullString: string,
  append: (chunk: string, lineCount: number) => void,
) {
  // Queue of fullString updated versions to be processed atomically
  const [updateQueue, setUpdateQueue] = useState<string[]>([]);
  const lastStringRef = useRef("");
  const processingRef = useRef(false);

  // fullString の変化は render 中の state 調整でキューに積む（effect 内の同期 setState を避ける）
  const [prevFullString, setPrevFullString] = useState(fullString);
  if (fullString !== prevFullString) {
    setPrevFullString(fullString);
    setUpdateQueue((prev) => [...prev, fullString]);
  }

  useEffect(() => {
    if (updateQueue.length === 0 || processingRef.current) return;

    processingRef.current = true;
    setUpdateQueue((currentQueue) => {
      while (currentQueue.length > 0) {
        const nextString = currentQueue.shift();
        if (nextString === undefined) {
          break;
        }
        if (!nextString.startsWith(lastStringRef.current)) {
          // Invalid
          continue;
        }
        const appendedPart = nextString.slice(lastStringRef.current.length);
        lastStringRef.current = nextString;
        append(appendedPart, lastStringRef.current.split("\n").length);
      }
      return currentQueue;
    });
    processingRef.current = false;
    // append は呼び出し側 callback。追加で queue 処理の stale closure を避け、
    // 再実行は guard により冪等
  }, [updateQueue, append]);
}
