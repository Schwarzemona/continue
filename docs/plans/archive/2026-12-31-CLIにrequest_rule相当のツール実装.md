---
name: CLIにrequest_rule相当のツール実装
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIにrequest_rule相当のツール実装

## テーマの目的

`core/tools` の `request_rule` 相当のツールを `extensions/cli` に実装し、CLI でもエージェント指定ルール（`alwaysApply: false` かつ globs 無し）を取得できるようにする。

## テーマのコンテキスト

- core の定義は `core/tools/definitions/requestRule.ts`、実装は `core/tools/implementations/requestRule.ts`。定義は `rules` を受け取る `GetTool` で、利用可能なルール一覧を description に埋め込む。
- CLI にはルール読み込み（`ConfigService` の `AssistantUnrolled.rules`、`.continue/rules/` の `loadMarkdownRulesWithMetadata()`）はあるが、LLM がルールを要求するツールが無い。
- 既存の `Skills` は core の `read_skill` 定義・実装を再利用する動的ツール（`skillsTool()`）として実装済みで、同型の橋渡しが先例。
- core の `requestRuleImpl` は `extras.config.rules` から名前で検索し、`sourceFile` が無いルールは `RuleNotFound` を投げる。

## テーマの作業計画

1. CLI のルール（`string | RuleObject`）を core の `RuleWithSource[]` へ変換するヘルパーを作る。
2. `extensions/cli/src/tools/requestRule.ts` を新規作成し、core 定義・実装を再利用する動的ツール（公開名 `RequestRule`）を実装する。
3. `toolExtras` の `createCoreToolExtras` / `createCliToolConfig` に `rules` を渡せるようにする。
4. `allBuiltIns.ts`・`builtInToolNames.ts`・`index.tsx`・`defaultPolicies.ts`（通常/plan モード）へ登録する。
5. 単体テストと登録・権限チェックを追加し、型チェックとテストを実行する。

## テーマでの問題

- `AssistantUnrolled.rules` の要素型に `null` が含まれ、`toRuleWithSource` への直接受け渡しで型エラーになった。
- CLI の `loadMarkdownRulesWithMetadata()` は `alwaysApply` を未指定時でも `true`/`false` に具体化する（`invokable: true` のルールは `alwaysApply: false` になる）。core の `request_rule` 判定（`alwaysApply === false` かつ globs 無し）と整合するため、そのまま使えることを確認した。

## 問題に対し試行したこと

- `toRuleWithSource` の入力型に `null` を許容し、変換時に除外した。
- `createCoreToolExtras` は `rules` を受け取らないため、`CoreToolExtrasParams.rules` と `createCliToolConfig(tokenLimitModel, rules)` を追加した。

## このテーマで分かった情報

- core の `requestRuleImpl` は `extras.config.rules` から名前検索し、`sourceFile` が無いルールは `RuleNotFound` を投げる。CLI の名前付き `RuleObject` だけを変換対象にすれば core の一覧生成と実行がそのまま使える。
- `Skills` と同じく動的ツール（`requestRuleTool()`）＋静的 META（`ALL_BUILT_IN_TOOLS` 用）の二段構成が、登録・権限テストの両方を満たす。
- CLI の `typecheck` は `npm run typecheck`（`tsc:check` スクリプトは無い）。

## このテーマで新しく決めたこと

- 公開名は `RequestRule`（core 内部名 `request_rule` は公開しない）。
- 要求可能なルール（`alwaysApply === false` かつ globs 無し）が 1 件も無ければツールを公開しない。
- 権限は通常モード・plan モードともに `allow`（読み取り専用）。
