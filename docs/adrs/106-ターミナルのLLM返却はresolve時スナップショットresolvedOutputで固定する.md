---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 106: ターミナルのLLM返却はresolve時スナップショットresolvedOutputで固定する

## 状態

受理済み（2026-12-29）

## 背景

`run_terminal_command` のバックグラウンド実行（`waitForCompletion: false` または GUI の「バックグラウンドへ」）では、
core の返却値をツールコール ID のみにする設計とした。しかし LLM へ送る tool メッセージは
`constructMessages` が**毎ターン `toolCallState.output` から再構築**し、完走時の partial output
（全文出力＋「バックグラウンド処理完了」status）が同じ `output` を上書きするため、
ID のみの返却が実効を持たなかった。しかも書き戻しは構築タイミング次第で次ターン・次々ターンで
文言が変わり、LLM はそれを考慮できない。UI はライブ出力表示に同じ `output` を必要とし、
停止するわけにもいかなかった。

## 決定

- `ToolCallState`（`core/index.d.ts`）へ `resolvedOutput?: ContextItem[]` を追加し、
  **LLM 返却専用の resolve 時スナップショット**とする。`acceptToolCall` reducer が
  初回 accept 時のみ `payload.resolvedOutput ?? output` を確定し、以後の partial output では更新しない。
- `constructMessages` は `run_terminal_command` の tool メッセージに `resolvedOutput ?? output` を使う
  （旧セッションの互換のため output フォールバックを残す）。完走情報は `get_terminal_output` で
  取り出させる設計とし、LLM には ID ＋安定文言 `[Status: コマンドはバックグラウンドで実行中……]` のみ届ける。
- `moveTerminalProcessToBackground` は `await markAsBackgrounded` 中にストリーミングへ `output` が
  書き換わる競合があるため、`acceptToolCall` の payload で `resolvedOutput` を明示指定する。
- UI 側は `output`（ストリーミング込み）を従来どおり表示する。resolve 直後に素の ID が写る隙間は
  `RunTerminalCommand.tsx` の表示層で「background 状態かつ content === toolCallId → 空欄」で吸収する
  （書き込みを止めるとエラー表示経路へ波及するため、表示層対策に留める）。

## 影響

- プラス: バックグラウンド実行の tool メッセージがターンをまたいで安定し、LLM に ID のみが返る仕様どおりになる
- プラス: UI のライブ出力・完走 status 表示は無変更で維持される
- プラス: 「resolve 後の partial output が履歴の tool メッセージを書き換える」構造問題に対する再利用可能な切り分け（resolvedOutput）が確立した
- マイナス: `toolCallStates` の完全一致（`toEqual`）をアサーションする既存テストの期待値へ `resolvedOutput` の追加が必要になった
- マイナス: `ToolCallState` に UI 用 `output` と LLM 用 `resolvedOutput` の二重領域が増え、消費側の参照先意識が必要
- マイナス: `conversationCompaction` などの要約・token 計測は従来どおり `output` を参照しており、完走テキストが要約へ混入しうる（tool メッセージ本文には載らない）
