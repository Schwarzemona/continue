---
name: LLMへ返すtoolメッセージはtoolCallStates.outputから構築されresolve後のpartialで後続ターンが汚れる
copyright: © 2026 Schwarzemona All rights reserved.
---

# LLMへ返すtoolメッセージはtoolCallStates.outputから構築されresolve後のpartialで後続ターンが汚れる

## 事実

- LLM へ送る tool メッセージの本文は `gui/src/redux/util/constructMessages.ts` が **毎ターンの構築時に** `toolCallState.output` から生成する。`run_terminal_command` は特別扱いで `renderContextItemsWithStatus` を使い、`ContextItem.status` も本文へ `[Status: ...]` として結合される。
- core 側の `onPartialOutput`（`toolCallPartialOutput` → `sessionSlice.updateToolCallOutput`）は `toolCallState.output` を**毎回上書き**する。そのため resolve 後に流れ込むストリーミングや完走 partial output が、**既に完了済みの tool メッセージの後続ターン表示まで書き換える**。いつどのターンで文言が変わるかは構築タイミング次第で、LLM は考慮できない。

## 対策（この fork の実装）

- `ToolCallState.resolvedOutput`（resolve 時スナップショット）を追加。`acceptToolCall` reducer が「最初の accept 時のみ」`payload.resolvedOutput ?? output` を確定し、以後の partial output では不変。
- `constructMessages` は `run_terminal_command` の本文に `resolvedOutput ?? output` を使用する（旧セッション互換で output フォールバック）。
- `moveTerminalProcessToBackground` は `await markAsBackgrounded` の間にストリーミングが `output` を書き換える競合があるため、`acceptToolCall({ resolvedOutput })` で明示指定する。

## 影響

- UI 表示は従来どおり `output`（ライブストリーミング・完走 status 含む）。
- UI カードには resolve 直後に素のツールコール ID が写る隙間があるため、`RunTerminalCommand.tsx` の表示層で「background 状態かつ content === toolCallId → 空欄」としている。
