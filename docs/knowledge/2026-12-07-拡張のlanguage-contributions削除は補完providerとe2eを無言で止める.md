# 拡張の language contributions 削除は補完 provider と e2e を無言で止める

テーマ「PromptFile e2e失敗修正」で確定した因果連鎖。削除した言語 ID が「使われていない」との判断だったが、実際は3箇所の依存があった。

## 根本原因の連鎖（PromptFile e2e の `expected '@cu ' to include '@currentFile'`）

1. `fd2a3a274` が `extensions/vscode/package.json` の `contributes.languages` から `promptLanguage` を削除。
2. 言語 ID が未登録になるため、無題テキストファイルに `Change Language Mode` → "Prompt Language" を適用できない（ピッカーに一致項目が無く、入力は黙って無効）。文書は plaintext のまま。
3. `extensions/vscode/src/lang-server/promptFileCompletions.ts` の2つの `CompletionItemProvider` は language selector `"promptLanguage"` で登録されており（登録自体は `VsCodeExtension.ts` から毎回実行される）、plaintext では**発火しない**。
4. → 補完ウィジェットが出ず `Key.TAB` はタブ文字の挿入になる。本文は `@cu` + tab のままなので、`expect(text).to.include("@currentFile")` が `expected '@cu ' to include ...` で失敗する。エラー通知もログも無い**サイレント失敗**。

## 言語 ID の依存を調べる手順（削除前に必須）

- `grep` for `registerCompletionItemProvider("<id>"` / `registerCodeLensProvider("<id>"` 等の **language selector 文字列**（`extensions/vscode/src/lang-server/**` に多い）
- `grep` for e2e テスト内の**言語モード名文字列**（この場合は `Prompt Language`。`e2e/tests/PromptFile.test.ts` の `Change Language Mode` 入力）
- core 側の該当拡張子の読み込み（`.prompt` は `core/promptFiles/getPromptFiles.ts` が v1/v2 両方とも読み続ける）。エディタ支援だけが消え、機能本体は残るので**気づけない**

## 上流 package.json の実在しない参照に注意

上流の `promptLanguage` entry は `"configuration": "./prompt-file-language-configuration.json"` を持つが、**そのファイルはこのリポジトリの履歴のどこにも存在しない**（`94ee240df "completions for prompt files"` は package.json だけを追加した）。復元時は `configuration` フィールドを付けないのが安全。

## 検証手法（決定的実験、両方向）

- `.test-extensions/schwarzemona.continue-*/package.json`（exthost が実際に読む場所）の `contributes.languages` から該当 entry を削除して再実行 → 同じ失敗メッセージを再現
- 同一コピーへ entry を戻して再実行 → `1 passing`
- ソースを触らずに「contributions 削除 → 失敗」の因果を1行に限定できる

## 参照

- コミット: `fd2a3a274`（原因）、`a0798e35e`（修正: contributions 復元）
- ADR: `.continue/adrs/053-keep-promptlanguage-language-contribution.md`
- 類似の無言失敗: `2026-12-03-vscode-e2eで拡張contributionsのdefault反転が無言失敗を起こす.md`
