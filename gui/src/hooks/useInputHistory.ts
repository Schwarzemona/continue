// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { JSONContent } from "@tiptap/react";
import { useState } from "react";
import { getLocalStorage, setLocalStorage } from "../util/localStorage";
import useUpdatingRef from "./useUpdatingRef";

const emptyJsonContent = () => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }],
});

const MAX_HISTORY_LENGTH = 100;

export function useInputHistory(historyKey: string) {
  const [inputHistory, setInputHistory] = useState<JSONContent[]>(
    () =>
      getLocalStorage(`inputHistory_${historyKey}`)?.slice(
        -MAX_HISTORY_LENGTH,
      ) ?? [],
  );
  const [pendingInput, setPendingInput] =
    useState<JSONContent>(emptyJsonContent);
  const [currentIndex, setCurrentIndex] = useState(inputHistory.length);

  function prev(currentInput: JSONContent) {
    const index = currentIndex;

    if (index === inputHistory.length) {
      setPendingInput(currentInput);
    }

    if (index > 0 && index <= inputHistory.length) {
      setCurrentIndex((prevState) => prevState - 1);
      return inputHistory[index - 1];
    }
  }

  function next() {
    const index = currentIndex;
    if (index >= 0 && index < inputHistory.length) {
      setCurrentIndex((prevState) => prevState + 1);
      if (index === inputHistory.length - 1) {
        return pendingInput;
      }
      return inputHistory[index + 1];
    }
  }

  function add(inputValue: JSONContent) {
    setPendingInput(emptyJsonContent());

    if (
      JSON.stringify(inputHistory[inputHistory.length - 1]) ===
      JSON.stringify(inputValue)
    ) {
      setCurrentIndex(inputHistory.length);
      return;
    }

    setCurrentIndex(Math.min(inputHistory.length + 1, MAX_HISTORY_LENGTH));
    // 外側の関数 `prev` を shadow しないため、history と呼ぶ。
    setInputHistory((history) => {
      return [...history, inputValue].slice(-MAX_HISTORY_LENGTH);
    });
    setLocalStorage(
      `inputHistory_${historyKey}`,
      [...inputHistory, inputValue].slice(-MAX_HISTORY_LENGTH),
    );
  }

  const prevRef = useUpdatingRef(prev, [inputHistory]);
  const nextRef = useUpdatingRef(next, [inputHistory]);
  const addRef = useUpdatingRef(add, [inputHistory]);

  return { prevRef, nextRef, addRef };
}
