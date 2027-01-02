// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useMemo, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { saveCurrentSession } from "../../redux/thunks/session";
import { useCompactConversation } from "../../util/compactConversation";
import { ToolTip } from "../gui/Tooltip";

const ContextStatus = () => {
  const dispatch = useAppDispatch();
  const contextPercentage = useAppSelector(
    (state) => state.session.contextPercentage,
  );
  const contextUsage = useAppSelector((state) => state.session.contextUsage);
  const selectedChatModel = useAppSelector(
    (state) => state.config.config.selectedModelByRole.chat?.model,
  );
  const previousHistoryLengthRef = useRef<number | null>(null);
  const previousSelectedChatModelRef = useRef<string | null>(null);
  const history = useAppSelector((state) => state.session.history);
  const percent = Math.round((contextPercentage ?? 0) * 100);
  const isPruned = useAppSelector((state) => state.session.isPruned);

  const isDifferentModelAndSameHistory = useMemo(() => {
    if (selectedChatModel === undefined || selectedChatModel === "")
      return false;
    // only reset if history changes
    if (previousHistoryLengthRef.current !== history.length) {
      previousHistoryLengthRef.current = history.length;
      previousSelectedChatModelRef.current = selectedChatModel;
      return false;
    }
    return previousSelectedChatModelRef.current !== selectedChatModel;
  }, [history.length, selectedChatModel]);

  const compactConversation = useCompactConversation();

  // if user changed to a different model, the recorded percentage is stale until
  // the user sends a new message, so the bar is shown as empty in the meantime
  const isStale = isDifferentModelAndSameHistory;
  const displayPercent = isStale ? 0 : percent;

  const barColorClass = isPruned === true ? "bg-error" : "bg-description";

  // 使用率は前回送信時点の推定で、システムメッセージやツール定義も含む。
  // モードやツール設定を変えると、同じ履歴でも次回送信時に値が変わる。
  const usageDetail =
    !isStale && contextUsage
      ? `約${contextUsage.inputTokens.toLocaleString()} / ${contextUsage.availableTokens.toLocaleString()} トークン（前回送信時点の推定。システムメッセージとツール定義を含むため、モードやツール設定の変更でも変わります）`
      : undefined;

  const tooltipTitle = isStale
    ? "モデルを変更しました。送信後に更新されます。"
    : displayPercent === 0
      ? "まだコンテキストは埋まっていません。"
      : `${displayPercent}%コンテキストが埋まりました。`;

  return (
    <div className="flex flex-row items-center gap-1">
      <ToolTip
        closeEvents={{
          // blur: false,
          mouseleave: true,
          click: true,
          mouseup: false,
        }}
        clickable
        content={
          <div className="flex max-w-64 flex-col gap-0 text-left">
            <span className="inline-block">{tooltipTitle}</span>
            {usageDetail !== undefined && usageDetail !== "" && (
              <span className="text-description inline-block whitespace-normal">
                {usageDetail}
              </span>
            )}
            {isPruned === true && (
              <span className="inline-block">
                {`最も古いメッセージが削除されています。`}
              </span>
            )}
            {history.length > 0 && (
              <div className="flex flex-col gap-1 whitespace-pre">
                <div>
                  <span
                    className="hover:text-link inline-block cursor-pointer underline"
                    onClick={() => {
                      void compactConversation(history.length - 1);
                    }}
                  >
                    会話を圧縮
                  </span>
                  {"\n"}
                  <span
                    className="hover:text-link inline-block cursor-pointer underline"
                    onClick={() => {
                      void dispatch(
                        saveCurrentSession({
                          openNewSession: true,
                          generateTitle: false,
                        }),
                      );
                    }}
                  >
                    新しいセッションを開始
                  </span>
                </div>
              </div>
            )}
          </div>
        }
      >
        <div className="flex flex-row items-center gap-1">
          <span className="text-description whitespace-nowrap tabular-nums">
            {displayPercent}%
          </span>
          <div
            data-testid="context-usage-bar"
            className="border-command-border relative h-3.5 w-1.75 rounded-[1px] border-[0.5px] border-solid md:h-2.5 md:w-1.25"
          >
            <div
              className={`transition-height absolute bottom-0 left-0 w-full duration-300 ease-in-out ${barColorClass}`}
              style={{ height: `${displayPercent}%` }}
            />
          </div>
        </div>
      </ToolTip>
    </div>
  );
};

export default ContextStatus;
