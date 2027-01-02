---
name: ADR 053 - promptLanguage 言語 contributions を維持する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 053 - promptLanguage 言語 contributions を維持する

## 状態

受理済み（2026-12-07）

## 背景

コミット `fd2a3a274 chore(vscode): drop promptLanguage, sync lock v3.0.8, icons` において、「未使用」との判断から `extensions/vscode/package.json` の `contributes.languages` から `promptLanguage`（`.prompt` / "Prompt Language"）が削除された。その直後の push 後、VS Code の E2E テストにおいて以下の失敗が発生した。

```
AssertionError: expected '@cu ' to include '@currentFile'
  (e2e/_output/tests/PromptFile.test.js:51)
```

調査の結果、以下の依存関係が判明した。

- `extensions/vscode/src/lang-server/promptFileCompletions.ts` の 2 つの provider（`@` 補完と preamble の YAML キー補完）は language selector `"promptLanguage"` で登録されており、`VsCodeExtension.ts` から現在も登録されている
- core は `.prompt` ファイルをプロンプトとして読み込み続けている（`core/promptFiles/getPromptFiles.ts` の v1/v2 両フォルダ、および `~/.continue/prompts`）
- E2E `PromptFile.test.ts` は `Change Language Mode` → "Prompt Language" で言語を設定して IntelliSense を検証する

言語 ID が削除されると文書は plaintext のままとなり provider は発火しない。これはサイレントに機能が停止する形となり、VS Code 上の `.prompt` ファイルにおける補完支援のみが失われる。

## 決定

`promptLanguage` の言語 contributions を**維持する**。

- `extensions/vscode/package.json` の `contributes.languages` に `{ id: "promptLanguage", extensions: [".prompt"], aliases: ["Prompt Language"] }` を復元する
- 上流が持つ `"configuration": "./prompt-file-language-configuration.json"` は**付与しない**。このファイルは本リポジトリの履歴に存在せず（`94ee240df` は package.json のみ追加）、実在しないパスを宣言して起動時の警告が発生する要因を排除する
- 今後 language contributions を削除する際は、事前に (1) `src/` 内の language selector 文字列、(2) E2E テストの言語モード名文字列、(3) core 側の該当拡張子の読み込み、の 3 点を grep で確認する

## 影響

- プラス: `.prompt` のエディタ補完（`@` メンション・preamble キー）が復元され、E2E `PromptFile` が green になる（ローカルで `1 passing`、修正前に同様の失敗を再現済み）
- プラス: provider 登録コードと contributions の整合が取れ、デッドコードが残らない
- プラス: 実在しない language configuration 参照を含まないため、VS Code の起動時警告を増やさない
- マイナス: `.prompt` という稀な拡張子に言語を割り当てたままになる（fork が prompt file 機能を将来的に放棄する場合は、contributions・provider・E2E を同時に削除する必要がある）
- マイナス: 上流の package.json と `configuration` フィールドの差異が残り、上流同期時のマージ差分として残る
