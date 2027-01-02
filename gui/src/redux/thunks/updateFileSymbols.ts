// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { ChatHistoryItem, ContextItemWithId } from "core";
import { CodeBlock } from "../../components/mainInput/TipTapEditor/extensions/CodeBlock/CodeBlock";
import { updateFileSymbols } from "../slices/sessionSlice";
import type { ThunkApiType } from "../store";

export function getContextItemsFromHistory(
  historyItems: ChatHistoryItem[],
  priorToIndex?: number,
) {
  const pastHistoryItems = historyItems.filter(
    (_, i) => i <= (priorToIndex ?? historyItems.length - 1),
  );

  const pastNormalContextItems = pastHistoryItems.flatMap((item) =>
    // 外側の `item`（履歴アイテム）を shadow しないため、contextItem と呼ぶ。
    item.contextItems.filter(
      (contextItem) =>
        contextItem.uri?.type === "file" && contextItem.uri.value !== "",
    ),
  );
  // editorState は core 型で any（TipTap の JSONContent 相当）のため、
  // unknown として辿り、CodeBlock ノードの attrs.item だけを取り出す
  const pastToolbarContextItems: ContextItemWithId[] = pastHistoryItems.flatMap(
    (item) => {
      const editorState: unknown = item.editorState;
      if (typeof editorState !== "object" || editorState === null) {
        return [];
      }
      const content: unknown = (editorState as Record<string, unknown>).content;
      if (!Array.isArray(content)) {
        return [];
      }
      return content.flatMap((node: unknown): ContextItemWithId[] => {
        if (typeof node !== "object" || node === null) {
          return [];
        }
        const nodeRecord = node as Record<string, unknown>;
        if (nodeRecord.type !== CodeBlock.name) {
          return [];
        }
        const attrs: unknown = nodeRecord.attrs;
        if (typeof attrs !== "object" || attrs === null) {
          return [];
        }
        const contextItem: unknown = (attrs as Record<string, unknown>).item;
        if (typeof contextItem !== "object" || contextItem === null) {
          return [];
        }
        const uri: unknown = (contextItem as Record<string, unknown>).uri;
        if (typeof uri !== "object" || uri === null) {
          return [];
        }
        const uriRecord = uri as Record<string, unknown>;
        if (
          uriRecord.type !== "file" ||
          typeof uriRecord.value !== "string" ||
          uriRecord.value === ""
        ) {
          return [];
        }
        return [contextItem as ContextItemWithId];
      });
    },
  );

  // ツール出力の実体は assistant アイテムの toolCallStates[].output に保存される。
  // role "tool" の履歴アイテムは streamResponseAfterToolCall で contextItems なしに
  // 後から作られるため、updateToolCallOutput の toolItem.contextItems 代入は空振りになる
  // （findChatHistoryItemByToolCallId がまだ該当アイテムを見つけられない）。
  // 消費側（ctxItemToRifWithContents / uri 収集）は name と uri のみしか見ないため、
  // id 欠落を許容する here-only キャストで混ぜる。
  const pastToolOutputItems: ContextItemWithId[] = pastHistoryItems
    .flatMap(
      (item) => item.toolCallStates?.flatMap((tc) => tc.output ?? []) ?? [],
    )
    .filter(
      (contextItem) =>
        contextItem.uri?.type === "file" && contextItem.uri.value !== "",
    ) as unknown as ContextItemWithId[];

  return [
    ...pastNormalContextItems,
    ...pastToolbarContextItems,
    ...pastToolOutputItems,
  ];
}

/*
    Get file symbols for given context items
    Overwrite symbols for existing file matches
*/
export const updateFileSymbolsFromFiles = createAsyncThunk<
  void,
  string[],
  ThunkApiType
>(
  "symbols/updateFromContextItems",
  async (filepaths, { dispatch, extra, getState: _getState }) => {
    try {
      // Get unique file uris from context items
      const uniqueUris = Array.from(new Set(filepaths));

      // Update symbols for those files
      if (uniqueUris.length > 0) {
        const result = await extra.ideMessenger.request(
          "context/getSymbolsForFiles",
          { uris: uniqueUris },
        );
        if (result.status === "error") {
          throw new Error(result.error);
        }
        dispatch(updateFileSymbols(result.content));
      }
    } catch (e) {
      console.error("Error updating file symbols from filepaths", e, filepaths);
    }
  },
);

/*
    - Update file symbols for all context items in history
    - That don't already have symbols
*/
export const updateFileSymbolsFromHistory = createAsyncThunk<
  void,
  undefined,
  ThunkApiType
>("symbols/updateFromHistory", async (_, { dispatch, extra, getState }) => {
  try {
    const state = getState();

    // Get unique context item file uris from all history
    const contextItems = getContextItemsFromHistory(state.session.history);

    const uniqueUris = new Set(
      contextItems.flatMap((item) =>
        item.uri?.type === "file" && item.uri.value !== ""
          ? [item.uri.value]
          : [],
      ),
    );

    // Remove if already in symbols
    Object.keys(state.session.symbols).forEach((key) => {
      uniqueUris.delete(key);
    });

    const uriArray = Array.from(uniqueUris);

    // And then update symbols for those files
    if (uriArray.length > 0) {
      const result = await extra.ideMessenger.request(
        "context/getSymbolsForFiles",
        { uris: uriArray },
      );
      if (result.status === "error") {
        throw new Error(result.error);
      }
      dispatch(updateFileSymbols(result.content));
    }
  } catch (e) {
    // Catch all - don't want file symbols to break the chat experience for now
    console.error("Error updating file symbols from context items", e);
  }
});

// ツール出力由来のシンボル取得を 1 回につき最大 10 ファイルに制限する。
// grep/codebase ツールは数十ファイルの contextItems を返すため、
// tree-sitter でのシンボル抽出を毎回全部やるのは重すぎる。
// 上限を超えた分は次のツール出力トリガに持ち越される。
export const MAX_TOOL_OUTPUT_FILES_PER_UPDATE = 10;

/*
    セッション途中でツールが触れたファイルのシンボルを取得する。
    ツール出力の実体は assistant アイテムの toolCallStates[].output（ContextItem[]）。
    ファイル名リンクは getContextItemsFromHistory のツール出力追加で即機能し、
    セッション読込時の updateFileSymbolsFromHistory も同じ経路で拾うようになるが、
    セッション中の即時反映のためこの thunk をトリガ側（ParallelListeners）で発火する。
    既にシンボルを持つファイルはスキップし、新しいツール出力から優先して
    上限まで取得する。
*/
export const updateFileSymbolsFromToolOutputs = createAsyncThunk<
  void,
  undefined,
  ThunkApiType
>("symbols/updateFromToolOutputs", async (_, { dispatch, extra, getState }) => {
  try {
    const state = getState();

    // 履歴を新しい順に走査し、toolCallStates[].output のファイル uri を集める
    const uniqueUris = new Set<string>();
    for (let i = state.session.history.length - 1; i >= 0; i--) {
      for (const toolCallState of state.session.history[i].toolCallStates ??
        []) {
        for (const outputItem of toolCallState.output ?? []) {
          if (outputItem.uri?.type === "file" && outputItem.uri.value !== "") {
            if (!Object.hasOwn(state.session.symbols, outputItem.uri.value)) {
              uniqueUris.add(outputItem.uri.value);
            }
          }
        }
      }
    }

    const uriArray = Array.from(uniqueUris).slice(
      0,
      MAX_TOOL_OUTPUT_FILES_PER_UPDATE,
    );

    // And then update symbols for those files
    if (uriArray.length > 0) {
      const result = await extra.ideMessenger.request(
        "context/getSymbolsForFiles",
        { uris: uriArray },
      );
      if (result.status === "error") {
        throw new Error(result.error);
      }
      dispatch(updateFileSymbols(result.content));
    }
  } catch (e) {
    // Catch all - don't want file symbols to break the chat experience for now
    console.error("Error updating file symbols from tool outputs", e);
  }
});
