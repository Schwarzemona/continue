// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useMemo, useState } from "react";
import type { ChatHistoryItemWithMessageId } from "../../redux/slices/sessionSlice";

/**
 * Only reset scroll state when a new user message is added to the chat.
 * We don't want to auto-scroll on new tool response messages.
 */
function getNumUserMsgs(history: ChatHistoryItemWithMessageId[]) {
  return history.filter((msg) => msg.message.role === "user").length;
}

export const useAutoScroll = (
  ref: React.RefObject<HTMLDivElement | null>,
  history: ChatHistoryItemWithMessageId[],
) => {
  const [userHasScrolled, setUserHasScrolled] = useState(false);
  // history を deps にすると毎更新で再計算するため length を proxy にする意図。
  // 結果の numUserMsgs はプリミティブであり、history 追加でも effect 再実行は増えないが、
  // 再計算コストを避け deps 追加はしない
  // eslint-disable-next-line @eslint-react/exhaustive-deps
  const numUserMsgs = useMemo(() => getNumUserMsgs(history), [history.length]);

  // 新規 user メッセージ追加時のリセットは effect ではなく render 中の state 調整で行う
  const [prevNumUserMsgs, setPrevNumUserMsgs] = useState(numUserMsgs);
  if (numUserMsgs !== prevNumUserMsgs) {
    setPrevNumUserMsgs(numUserMsgs);
    setUserHasScrolled(false);
  }

  useEffect(() => {
    if (!ref.current || history.length === 0) return;
    // cleanup 実行時には ref.current が変化しうるため、effect 内で要素をローカルに保持する
    const container = ref.current;

    const handleScroll = () => {
      const elem = ref.current;
      if (!elem) return;

      const isAtBottom =
        Math.abs(elem.scrollHeight - elem.scrollTop - elem.clientHeight) < 1;

      /**
       * We stop auto scrolling if a user manually scrolled up.
       * We resume auto scrolling if a user manually scrolled to the bottom.
       */
      setUserHasScrolled(!isAtBottom);
    };

    const resizeObserver = new ResizeObserver(() => {
      const elem = ref.current;
      if (!elem || userHasScrolled) return;
      elem.scrollTop = elem.scrollHeight;
    });

    container.addEventListener("scroll", handleScroll);

    // Observe the container
    resizeObserver.observe(container);

    // Observe all immediate children
    Array.from(container.children).forEach((child) => {
      resizeObserver.observe(child);
    });

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener("scroll", handleScroll);
    };
  }, [ref, history.length, userHasScrolled]);
};
