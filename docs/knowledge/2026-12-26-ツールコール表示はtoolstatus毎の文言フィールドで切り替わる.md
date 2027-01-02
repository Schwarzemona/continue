---
name: ツールコール表示はToolStatus毎の文言フィールドで切り替わる
copyright: © 2026 Schwarzemona All rights reserved.
---

# ツールコール表示はToolStatus毎の文言フィールドで切り替わる

## 事実

- チャット欄のツールコール見出しは `gui/src/pages/gui/ToolCallDiv/ToolCallStatusMessage.tsx` が
  `ToolStatus` と `Tool` の文言フィールドを見て決める。Mustache テンプレートへ `toolCallState.parsedArgs` を渡す。

| `ToolStatus`               | 文言フィールド                  | 未定義時のフォールバック   |
| :------------------------- | :------------------------------ | :------------------------- |
| `generating` / `generated` | `wouldLikeTo`(〜します)         | `〇〇ツールを使用`         |
| `calling`                  | `isCurrently`(〜中)             | `〇〇ツールを呼び出し中`   |
| `done`                     | `hasAlready`(〜に成功)          | `〇〇ツールの実行に成功`   |
| `errored`                  | `hasFailed`(〜に失敗)           | `〇〇ツールの実行に失敗`   |
| `canceled`                 | `hasCanceled`(〜を中止しました) | `〇〇ツールを中止しました` |

- `〇〇` は `tool.displayTitle ?? tool.function.name` に「ツール」を接尾した文字列。MCP・カスタムツールは
  完了系文言を持たないためフォールバックが現れる
- `errored` / `canceled` を設定するのは GUI 側の redux(`sessionSlice` / `streamResponseAfterToolCall`)。
  アイコンは `ToolCallDiv/utils.tsx` の `getStatusIcon` が担い、`done`=Check、`errored`/`canceled`=XMark、
  `generating`/`calling`=Spinner
- `displayTitle` は英語("Read File" 等)なので、フォールバック文言は英語名混じりになる
- 組み込みツール34本の定義は `core/tools/definitions/`。文言を追加する場合は34本すべてへの追記が必要
- 文言は config の `toolOverrides` で上書きできるが、`packages/config-yaml` の `toolOverrideSchema` は
  `description` / `displayTitle` / `wouldLikeTo` / `isCurrently` / `hasAlready` / `systemMessageDescription` /
  `disabled` のみ。`hasFailed` / `hasCanceled` は zod が strip するため設定できない。
  `applyToolOverrides` は `...tool` のスプレッドで既定値を保持するので、オーバーライド使用時も既定の完了系文言が出る
- 複数コールのグループ見出しは `getGroupActionVerb` が決め、`canceled` も `errored` と同じ「エラー」を返す

## 注意点

- Mustache の `{{{ filepath }}}` は `parsedArgs` にキーが無いと空文字になる。そのまま描画すると
  「の読み込みに失敗」のように破綻するため、`renderOrFallback` がテンプレートのプレースホルダを抽出し
  (`/\{\{\{\s*([\w.]+)\s*\}\}\}/g`)、解決不能ならツール名由来の文言へ倒す
- 中止は `generating` 途中でも起きるため、`hasCanceled` は `parsedArgs` を参照しない文言で定義する
  (例「ファイルの読み込みを中止しました」)
- `isInstant: true` のツール(readFile 等)も `calling` では `isCurrently` を表示する。
  2026-12-26 以前は `calling` で `hasAlready` を表示しており、進行中の文言が一瞬も出なかった
- `runTerminalCommand` の `hasAlready`(「コマンドの実行に成功」)は、`UnifiedTerminalCommand` 側の
  status ラベル(完了/失敗)と意味が重複する

## 検証

- `gui/src/pages/gui/ToolCallDiv/ToolCallStatusMessage.test.tsx`(10件)が状態ごとの文言と
  フォールバック・プレースホルダ解決不能ケースを固定している
- 決定経緯は ADR 090、実測ログはテーマ「ツールコール表示の成功・失敗文言への改訂」
