// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  AssistantChatMessage,
  ChatMessage,
  LLMInteractionCancel,
  LLMInteractionChunk,
  LLMInteractionError,
  LLMInteractionItem,
  LLMInteractionMessage,
  LLMInteractionStartChat,
  LLMInteractionStartComplete,
  LLMInteractionStartFim,
  LLMInteractionSuccess,
  MessageContent,
  ThinkingChatMessage,
} from "core";
import { useEffect, useReducer } from "react";
import { v4 as uuidv4 } from "uuid";
import { mergeToolCallDeltas } from "../util/toolCallState";

declare const vscode: {
  postMessage: (message: unknown) => void;
};

export type LLMResult = LLMInteractionMessage | LLMInteractionChunk;

const MAX_GROUP_LENGTH = 32;

interface ToConsoleViewInit {
  type: "init";
  uuid: string;
  items: LLMInteractionItem[];
}

interface ToConsoleViewItem {
  type: "item";
  uuid: string;
  item: LLMInteractionItem;
}

interface ToConsoleViewRemove {
  type: "remove";
  uuid: string;
  interactionId: string;
}

interface ToConsoleViewClear {
  type: "clear";
  uuid: string;
}

type ToConsoleView =
  | ToConsoleViewInit
  | ToConsoleViewItem
  | ToConsoleViewRemove
  | ToConsoleViewClear;

/**
 * Represents a linear list of LLMInteractionItem, transformed into
 * a form that is more convenient for rendering.
 */
export interface LLMInteraction {
  start?:
    | LLMInteractionStartChat
    | LLMInteractionStartComplete
    | LLMInteractionStartFim;

  // We use an array-of-arrays for efficiency when rendering a streamed result
  // with lots and lots of separate tokens; instead of having a linear list
  // of 1024 Result components, we have 32 ResultGroup components each rendering
  // 32 Results.
  //
  // Inline content can split between one group and the next - we'll let the
  // browser engine sort that out.
  results: LLMResult[][];

  end?: LLMInteractionSuccess | LLMInteractionError | LLMInteractionCancel;
}

export interface LLMLog {
  loading: boolean;
  interactions: Map<string, LLMInteraction>;
  order: string[];
}

/**
 * Appends a new result item (chunk or message) to an interaction,
 * existing iteractions must already have been copied with
 * copyInteractionForMutation().
 */
function appendItemToInteractionResult(
  interaction: LLMInteraction,
  item: LLMInteractionMessage | LLMInteractionChunk,
) {
  // 空配列では undefined になる（型上は要素型のため明示する）
  const lastGroup = interaction.results[interaction.results.length - 1] as
    LLMResult[] | null | undefined;

  if (lastGroup == null || lastGroup.length === MAX_GROUP_LENGTH) {
    interaction.results.push([item]);
  } else {
    lastGroup.push(item);
  }
}

/**
 * Makes a copy of an interaction that can be mutated without changing
 * any objects/arrays that are part of the old state. We always make
 * a copy of the last (open) result group, so that we can simply append
 * to it or replace its last item (tool call delta merging); this is
 * very slightly inefficient for the case where we're handling a single
 * end item with no results, but makes things simpler.
 */
function copyInteractionForMutation(oldInteraction: LLMInteraction) {
  const oldResults = oldInteraction.results;
  if (oldResults.length === 0) {
    return { ...oldInteraction, results: [] };
  }

  const newResults = oldResults.slice(0, -1);
  newResults.push([...oldResults[oldResults.length - 1]]);

  return { ...oldInteraction, results: newResults };
}

/**
 * tool call delta を保持しうるロールのメッセージに絞る型ガード。
 */
function isToolCallCapableMessage(
  message: ChatMessage,
): message is AssistantChatMessage | ThinkingChatMessage {
  return message.role === "assistant" || message.role === "thinking";
}

/**
 * ストリームで分割されたメッセージの content を連結する。
 * 画像 part を含むなど連結できない場合は新しい側の content を採用する。
 */
function mergeMessageContent(
  previous: MessageContent,
  next: MessageContent,
): MessageContent {
  if (typeof previous === "string" && typeof next === "string") {
    return previous + next;
  }
  if (Array.isArray(previous) && Array.isArray(next)) {
    return [...previous, ...next];
  }
  return next;
}

/**
 * ストリームで分割された同一ロールの assistant/thinking メッセージを
 * 1 つのメッセージへ統合する。
 */
function mergeStreamedMessages<
  T extends AssistantChatMessage | ThinkingChatMessage,
>(previous: T, next: T): T {
  return {
    ...previous,
    ...next,
    content: mergeMessageContent(previous.content, next.content),
    toolCalls: mergeToolCallDeltas(
      previous.toolCalls ?? [],
      next.toolCalls ?? [],
    ),
  };
}

/**
 * message アイテムが、同一 interaction 内の直前の message アイテムと
 * 同一ロールで両方が tool call delta を含む場合、直前のアイテムへ
 * マージする。これにより delta ごとに「ツール呼び出し」チャンクが
 * 個別表示されるのを防ぐ。マージした場合は true を返す。
 */
function mergeToolCallMessageIntoInteraction(
  interaction: LLMInteraction,
  item: LLMInteractionMessage,
): boolean {
  if (
    !isToolCallCapableMessage(item.message) ||
    (item.message.toolCalls?.length ?? 0) === 0
  ) {
    return false;
  }

  const lastGroup = interaction.results[interaction.results.length - 1] as
    LLMResult[] | null | undefined;
  const lastItem = lastGroup?.[lastGroup.length - 1];
  if (
    lastGroup == null ||
    lastItem?.kind !== "message" ||
    !isToolCallCapableMessage(lastItem.message) ||
    (lastItem.message.toolCalls?.length ?? 0) === 0
  ) {
    return false;
  }

  let mergedMessage: AssistantChatMessage | ThinkingChatMessage;
  if (
    lastItem.message.role === "assistant" &&
    item.message.role === "assistant"
  ) {
    mergedMessage = mergeStreamedMessages(lastItem.message, item.message);
  } else if (
    lastItem.message.role === "thinking" &&
    item.message.role === "thinking"
  ) {
    mergedMessage = mergeStreamedMessages(lastItem.message, item.message);
  } else {
    return false;
  }

  // 最後のアイテムを新しいオブジェクトへ差し替える(copy-on-write)。
  // timestamp は最初の delta 時点のまま据え置き、初トークン時刻などの
  // 集計を壊さない。
  lastGroup[lastGroup.length - 1] = {
    ...lastItem,
    message: mergedMessage,
  };

  return true;
}

export function appendItemsToLLMLog(
  oldLog: LLMLog,
  items: LLMInteractionItem[],
): LLMLog {
  const oldInteractions = oldLog.interactions;
  const newInteractions = new Map<string, LLMInteraction>();
  let order = oldLog.order;
  let interactionsAdded = false;

  // Add the new items to the log, making mutable copies of old
  // LLMInteraction as necessary
  for (const item of items) {
    let interaction = newInteractions.get(item.interactionId);
    if (interaction === undefined) {
      const oldInteraction = oldInteractions.get(item.interactionId);
      if (oldInteraction) {
        interaction = copyInteractionForMutation(oldInteraction);
      } else {
        interaction = {
          results: [],
        };

        if (interactionsAdded) {
          order.push(item.interactionId);
        } else {
          order = [...order, item.interactionId];
          interactionsAdded = true;
        }
      }
      newInteractions.set(item.interactionId, interaction);
    }

    switch (item.kind) {
      case "startChat":
      case "startComplete":
      case "startFim":
        interaction.start = item;
        break;
      case "chunk":
        appendItemToInteractionResult(interaction, item);
        break;
      case "message":
        // 連続する tool call delta メッセージは1アイテムへ統合し、
        // delta ごとの個別チャンク表示を防ぐ
        if (!mergeToolCallMessageIntoInteraction(interaction, item)) {
          appendItemToInteractionResult(interaction, item);
        }
        break;
      case "success":
      case "error":
      case "cancel":
        interaction.end = item;
        break;
    }
  }

  // Copy over unchanged interactions
  for (const [interactionId, interaction] of oldInteractions) {
    if (!newInteractions.has(interactionId)) {
      newInteractions.set(interactionId, interaction);
    }
  }

  return {
    loading: false,
    interactions: newInteractions,
    order,
  };
}

function removeInteractionFromLLMLog(
  llmLog: LLMLog,
  interactionId: string,
): LLMLog {
  const newInteractions = new Map(llmLog.interactions);
  newInteractions.delete(interactionId);
  const newOrder = llmLog.order.filter((id) => id !== interactionId);

  return {
    loading: false,
    interactions: newInteractions,
    order: newOrder,
  };
}

/**
 * Hook to accumulate log data structures based on messages passed
 * from the core. Note that each call site will create an independent
 * data structure, so this should be only used once at a toplevel
 * component.
 * @returns currently log datastructure.
 */
export default function useLLMLog() {
  const [llmLog, dispatchLlmLog] = useReducer(
    // 外側の state `llmLog` を shadow しないため、currentLog と呼ぶ。
    (currentLog: LLMLog, message: ToConsoleView) => {
      switch (message.type) {
        case "init":
          return appendItemsToLLMLog(currentLog, message.items);
        case "item":
          return appendItemsToLLMLog(currentLog, [message.item]);
        case "remove":
          return removeInteractionFromLLMLog(currentLog, message.interactionId);
        case "clear":
          return {
            loading: false,
            interactions: new Map(),
            order: [],
          };
      }
    },
    {
      loading: true,
      interactions: new Map(),
      order: [],
    },
  );

  useEffect(() => {
    // The uuid here marks the "generation" when the webview is
    // reloaded, so we don't get confused if there are inflight
    // messages from the previous generation. In particular, this
    // avoids problems when React.StrictMode runs this effect
    // twice - we don't want to process two "init" messages.
    const uuid = uuidv4();
    const onMessage = (event: MessageEvent<ToConsoleView>) => {
      if (event.data.uuid !== uuid) {
        return;
      }

      dispatchLlmLog(event.data);
    };
    window.addEventListener("message", onMessage);
    vscode.postMessage({ type: "start", uuid });

    return () => {
      vscode.postMessage({ type: "stop", uuid });
      window.removeEventListener("message", onMessage);
    };
  }, []);

  return llmLog;
}
