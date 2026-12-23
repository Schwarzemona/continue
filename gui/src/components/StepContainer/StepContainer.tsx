// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatHistoryItem } from "core";
import { renderChatMessage, stripImages } from "core/util/messageContent";
import { memo, useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { selectUIConfig } from "../../redux/slices/configSlice";
import { deleteMessage } from "../../redux/slices/sessionSlice";
import { continueAssistantTurn } from "../../redux/thunks/continueAssistantTurn";
import StyledMarkdownPreview from "../StyledMarkdownPreview";
import ConversationSummary from "./ConversationSummary";
import ResponseActions from "./ResponseActions";
import ThinkingIndicator from "./ThinkingIndicator";

interface StepContainerProps {
  item: ChatHistoryItem;
  index: number;
  isLast: boolean;
  latestSummaryIndex?: number;
}

export default memo(function StepContainer(props: StepContainerProps) {
  const dispatch = useAppDispatch();
  const [isTruncated, setIsTruncated] = useState(false);
  const isStreaming = useAppSelector((state) => state.session.isStreaming);
  const uiConfig = useAppSelector(selectUIConfig);

  // Calculate dimming and indicator state based on latest summary index
  const latestSummaryIndex = props.latestSummaryIndex ?? -1;
  const isBeforeLatestSummary =
    latestSummaryIndex !== -1 && props.index <= latestSummaryIndex;

  // role のみを購読: ストリーミング中の content 変化で再描画しないよう最小化
  const nextItemRole = useAppSelector(
    (state) => state.session.history[props.index + 1]?.message.role,
  );
  const showResponseActions =
    (props.isLast || nextItemRole === "user") &&
    !(props.isLast && (isStreaming || props.item.toolCallStates));

  useEffect(() => {
    if (!isStreaming) {
      const content = renderChatMessage(props.item.message).trim();
      const endingPunctuation = [".", "?", "!", "```", ":"];

      // If not ending in punctuation or emoji, we assume the response got truncated
      if (
        content.trim() !== "" &&
        !(
          endingPunctuation.some((p) => content.endsWith(p)) ||
          /\p{Emoji}/u.test(content.slice(-2))
        )
      ) {
        setIsTruncated(true);
      } else {
        setIsTruncated(false);
      }
    }
    // message 全体を renderChatMessage へ渡すため、content ではなく message 参照を追跡する
  }, [props.item.message, isStreaming]);

  function onDelete() {
    dispatch(deleteMessage(props.index));
  }

  async function onContinueGeneration() {
    // 末尾の assistant メッセージなら user ターンを追加せず
    // assistant prefill でそのまま続行させる。
    const result = await dispatch(
      continueAssistantTurn({ index: props.index }),
    );
    if (result.meta.requestStatus === "fulfilled" && result.payload === true) {
      return;
    }

    // 末尾ではない/tool call 込み/provider 非対応などの場合は
    // 従来どおり「続き」の user ターンを追加する。
    window.postMessage(
      {
        messageType: "userInput",
        data: {
          input: "続き",
        },
      },
      "*",
    );
  }

  return (
    <div>
      <div
        className={`bg-background ${isBeforeLatestSummary ? "opacity-35" : ""}`}
      >
        {uiConfig?.displayRawMarkdown ? (
          <pre className="max-w-full wrap-break-word whitespace-pre-wrap">
            {renderChatMessage(props.item.message)}
          </pre>
        ) : (
          <>
            <StyledMarkdownPreview
              isRenderingInStepContainer
              source={stripImages(props.item.message.content)}
              itemIndex={props.index}
            />
          </>
        )}
        {props.isLast && <ThinkingIndicator historyItem={props.item} />}
      </div>

      {showResponseActions && (
        <div
          className={`transition-opacity duration-300 ease-in-out ${isBeforeLatestSummary || isStreaming ? "opacity-35" : ""} ${isStreaming && "pointer-events-none cursor-not-allowed"}`}
        >
          <ResponseActions
            isTruncated={isTruncated}
            onDelete={onDelete}
            onContinueGeneration={() => void onContinueGeneration()}
            index={props.index}
            item={props.item}
            isLast={props.isLast}
          />
        </div>
      )}

      {/* ConversationSummary is outside the dimmed container so it's always at full opacity */}
      <div>
        <ConversationSummary
          item={props.item}
          index={props.index}
          latestSummaryIndex={latestSummaryIndex}
        />
      </div>
    </div>
  );
});
