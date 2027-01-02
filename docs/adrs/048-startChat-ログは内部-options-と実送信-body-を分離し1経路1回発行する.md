# ADR 048: startChat ログは内部 options と実送信 body を分離し1経路1回発行する

## 状態

受理済み（2026-12-06、実装コミット `7701e3131` / 訳語修正 `042a4d4a0`、実機(VS Code コンソール)確認済み）

## 背景

コンソールの「設定」欄が実際の送信内容と食い違って表示されるという報告があった。症状は2つ。

1. ツール定義が2組表示される
2. 送信されないはずの `systemMessageDescription` などの内部フィールドが表示される

原因はログ側にあった。

- 同名の `startChat` ログ項目が `streamChat` 内で複数回発行され、`gui/src/hooks/useLLMLog.ts` の reducer が `interaction.start = item` で後から発行されたもので上書きしていた
- 内部の `Tool[]` を含む `completionOptions` をそのまま記録していた
- adapter 側は実送信 body を `{ ...completionOptions, requestBody: body } as CompletionOptions` という型キャストを用いて同一のJSONに混在させていた

`toChatBody` は tools を `{ type, function: { name, description, parameters, strict } }` へ限定するため、`displayTitle` / `systemMessageDescription` 等は送信されない。すなわち「モデル仕様を勝手に拡張して送っている」のではなく、「内部定義が送信内容として誤って表示されていた」ことが判明した。

## 決定

1. `startChat` は**実際には送信する経路で1回のみ**発行する。クロージャ `logStartChat(requestBody?, requestNote?)` に集約し、try 直前の無条件発行と adapter 末尾の重複発行を廃止する
2. `LLMInteractionItem` に `toolNames?: string[]` / `requestBody?: unknown` / `requestNote?: string` を追加する。`options` には内部の `Tool[]` を記録しない（`tools: undefined`）
3. 実送信 body は openaiAdapter 経路のみ `requestBody` として記録する。`{ ...completionOptions, requestBody } as CompletionOptions` キャストは撤去する
4. Responses API 経路では body 形式が異なるため `requestNote` で「chat-completions 形式の参考値」であることを明示する
5. コンソール表示は「プロンプト / ツール (N) / 送信内容 / 内部設定」に分離する。同名ツールは `name ×N (重複)` で示し、body 未記録の経路は「送信内容は記録されません」を注記する
6. 訳語は「送信ペイロード」ではなく**「送信内容」**を用いる
7. 非 openaiAdapter 経路（Anthropic 等の独自変換）でプロバイダ変換後 body を記録する仕組み（案C）は**採用しない**。表示側は「記録されない」旨の明示に留める
8. 同名ツールの多重登録自体は `doLoadConfig` の警告に委ね、ログ・表示側では除去しない

## 影響

- プラス: 表示される tools と実際の送信 tools が一致し、ツール定義の二重表示が消える。internal 字段が「送信される内部フィールド」という誤解を生まない。`options` ログの JSON が小さくなる。`streamChat` の `complexity` が上限を下回り `eslint-disable-next-line complexity` を除去できた
- マイナス: Anthropic / Gemini など非 adapter 経路では実送信 body が記録されず、コンソールは内部設定のみを表示する（案Cを採用しなかった結果）。`requestBody` は `toChatBody` 後の chat 形式であり、プロバイダ最終形ではない。ログ項目が増えたぶん CLI ログの `JSON.stringify` の出力サイズも増える
- 検証: `core/llm/streamChatLogging.vitest.ts` 5件（単一発行 / `options.tools` undefined / `toolNames` 一致 / requestBody の keys `[type,function]` / 内部字段ゼロ / 非 adapter 経路は requestBody ゼロ / 重複保持）、`gui/src/components/console/Start.test.tsx` 3件

## 関連

- ナレッジ: `2026-12-06-llmログのstartChatは内部optionsと実送信bodyを分けて持つ.md`、`2026-12-05-chat-body生成はcoreとopenai-adaptersの二経路に分かれる.md`
- テーマファイル: `.continue/themes/archive/2026-12-06-コンソール表示と実送信内容の相違解消.md`
