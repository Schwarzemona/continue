---
name: 編集完了のツール出力はフォーマッタ差分を載せずautoFormatted真偽のみ
copyright: © 2026 Schwarzemona All rights reserved.
---

# 編集完了のツール出力はフォーマッタ差分を載せずautoFormatted真偽のみ

## 事実

- 編集ツール（`multi_edit` 等）の完了時、LLMへ渡る文字列は
  `updateToolCallOutput` が積む contextItem の **`content` のみ**。
  `constructMessages` が tool 履歴を `renderContextItems(output)` で作るため、
  `name` / `description` / `icon` / `hidden` は GUI 専用でトークンを消費しない
  （`hidden` は GUI 表示の可否だけを決めるフラグで、LLM除外には使えない）。
- 保存時にVS Codeのオートフォーマットがファイルを書き換えた検出は
  `ApplyState.autoFormatted: boolean`（旧 `autoFormattingDiff: string` から置換）。
  `extensions/vscode/src/diff/processDiff.ts` が pre/post save の
  `trim()` 比較で真偽のみを送り、`myersDiff` による差分生成は行わない。
- GUI側の通知文言は `handleApplyStateUpdate.ts` の固定値:
  `name: オートフォーマットが適用されました`（`hidden: false`）、
  LLMへは `編集に成功しました（オートフォーマット適用済み）` の24文字のみ。

## 影響

- 旧実装の差分文字列は変更なし行（` ` 前置）を含む myersDiff 全体であり、
  実質ファイル全体がツール結果に載っていた。大きなファイルで1行整形されるだけで
  ファイル行数分がLLMコンテキストへ流入していた。現在は固定長。
- 「再読み込みを推奨」の誘導は意図的に置かない。`multiEditImpl` 等は適用直前に
  毎回 `ide.readFile` で最新内容を読み直すため、フォーマッタで変わっていても
  `old_string` は新しい内容基準で解決される（直列化キューにより前編集の適用後も読む）。

## 注意点

- `core/config/types.ts` に `ApplyState` の旧コピーが残存し、`autoFormattingDiff?: string`
  のまま（`toolCallId` も無いレガシー重複でapply経路では未使用）。
  片方だけ変えると不整合なので、整理するなら同時に対処する。
- `sessionSlice.updateApplyState` は既存状態へ `status`/`numDiffs`/`filepath`/
  `fileContent`/`originalFileContent` しかマージしないため、`autoFormatted` は
  Reduxへ永続化されず `handleApplyStateUpdate` の引数でしか参照できない。
