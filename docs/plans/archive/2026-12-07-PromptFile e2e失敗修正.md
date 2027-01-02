---
name: PromptFile e2e失敗修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# PromptFile e2e失敗修正

## テーマの目的

- VS Code e2e の `Prompt file / Should display intellisense for default context providers and preamble` が失敗しているため、原因特定と修正を行う。

## テーマのコンテキスト

- 失敗出力: `AssertionError: expected '@cu ' to include '@currentFile'`（`e2e/_output/tests/PromptFile.test.js:51`）。
- `fd2a3a274 chore(vscode): drop promptLanguage, sync lock v3.0.8, icons` で `extensions/vscode/package.json` の `contributes.languages` から `promptLanguage` を削除していた。
- 削除は「promptLanguage は未使用」という判断に基づく。実際には
  - `extensions/vscode/src/lang-server/promptFileCompletions.ts` の2つの CompletionItemProvider（`@`補完・preamble YAMLキー補完）はいずれも language selector `"promptLanguage"` で登録されており、`VsCodeExtension.ts` から今も登録されている。
  - core 側は `.prompt`（v1/v2）を prompt として読み込み続けており（`core/promptFiles/getPromptFiles.ts`）、`.prompt` のエディタ支援は language contribution に依存する。
  - したがって e2e の `Change Language Mode` → "Prompt Language" が選択できなくなり、補完-provider が発火せず Tab が単なるタブ文字として挿入され、`@cu ` になっていた。
- 上流は `promptLanguage` に `"configuration": "./prompt-file-language-configuration.json"` を指定するが、そのファイルは履歴のどこにも存在しない（上流側の欠け）。

## テーマの作業計画

1. 失敗テストと provider 登録コードを調査し、依存関係を特定する。
2. `promptLanguage` の language contribution を `package.json` へ復元する（存在しない configuration ファイル参照は付けない）。
3. ローカル e2e（extest）で再現→修正の確認をする。
4. `before all` の 15s（`DEFAULT_TIMEOUT.MD`）を共通表の大きい値へ引き上げる。
5. 秒→ms 化以前の `* 1000` 等の残骸を正規化し、まとめてコミットする。

## テーマでの問題

- ローカル e2e 実行時の陷阱
  - エージェントのシェルには `ELECTRON_RUN_AS_NODE=1` が継承されており、`Code.exe --version` が node のバージョンを返して e2e が `Chrome failed to start: crashed` で落ちる。実行前に除去が必要。
  - `NODE_OPTIONS=--no-experimental-require-module` を付けると npm 自体が `ERR_REQUIRE_ESM` で死ぬ（extest 実行には不要）。
  - 初回起動は exthost の Continue activate に ~17s かかり、`before all`（15s）がタイムアウトする。2回目以降は ~3s で通り成功した。
  - ローカルインストール済み拡張は `<ユーザー名>.continue-3.0.0`（2026-12-02 ビルド）で陳腐化していた。

## 問題に対し試行したこと

- `e2e/.test-extensions/<ユーザー名>.continue-3.0.0/package.json`（exthost が実際に読む場所）の `contributes.languages` から `promptLanguage` を取り除いて再実行 → `expected '@cu ' to include '@currentFile'` を完全に再現（原因確定）。
- 元へ戻して再実行 → `✔ Should display intellisense for default context providers and preamble (37981ms)` / `1 passing`。
- 検証用に `.test-extensions/<ユーザー名>.continue-3.0.0/package.json`（拡張コピー）を一時改変したが、元へ復元済み。最終的な変更は `extensions/vscode/package.json` の1ファイルのみ（`git status` で確認）。
- ソース側の修正は `extensions/vscode/package.json` に `promptLanguage`（`.prompt` / `Prompt Language`）を復元する内容。`prettier --check` はパス。

## このテーマで分かった情報

- e2e の共通タイムアウトは `extensions/vscode/e2e/constants.ts` の `DEFAULT_TIMEOUT`（`BASELINE = 15_000` ms、単位は ms）。XS=3s, SM=7.5s, MD=15s, XL=75s, XXL=105s, XXLP=120s, XXXL=240s（XXXL は「CI でコールドスタートの Continue 拡張を待つテスト」用コメント）。上流は `BASELINE = 10_000` で、fork が 15_000 へ引き上げ済み。
- 同じ `disableNextEdit` を行う `before` フックは KeyboardShortcuts.test.ts では `XL` を使っており、PromptFile.test.ts の `MD`（15s）だけ孤立して小さい値だった。
- `e2e:compile` 直後の `_output` はエディタのディスク反映遅延で旧内容を読むことがある（`this.timeout` の実効値を疑う前に、コンパイル後の JS で確認する）。
- GUI.test.ts（`XL * 1000` 2箇所と `MD * 100` 1箇所）と KeyboardShortcuts.test.ts（`XL * 1000` 1箇所）に残る秒単位時代の掛け算は、実質 20 時間超級のタイムアウト（＝実質タイムアウトなし）。上流由来の残骸。

- `promptLanguage` は未使用ではなかった。削除すると VS Code 上 `.prompt` の IntelliSense（`@`補完・preamble キー補完）が黙って無効になり、e2e でしか気づけない。
- 上流が参照する `prompt-file-language-configuration.json` はこのリポジトリの履歴に存在しない。復元時は `configuration` フィールドを付けないことで実在しない参照を避けた。
- e2e のローカル実行手順（PowerShell）: `ELECTRON_RUN_AS_NODE` / 不要な `NODE_OPTIONS` を除去し、`CONTINUE_GLOBAL_DIR` は絶対パスで渡す。

## このテーマで新しく決めたこと

- 未使用判断で拡張 contributions を削る際は、`src/` 内の language selector 参照（`registerCompletionItemProvider("<id>", ...)` 等）と e2e テストの言語モード文字列（例 "Prompt Language"）を先に確認する。
- e2e の `DEFAULT_TIMEOUT` は ms 単位。`* 1000` 等形式で秒へ掛け直す値は使わない（新しい上限は XXL/XXLP/XXXL から選ぶ）。
- Continue activate を待つ `before` フックのタイムアウトは `DEFAULT_TIMEOUT.XL` 以上を使う（初回起動の activate に 17s 実測、15s では足りない）。

## 適用した修正（最終状態）

- `extensions/vscode/package.json`: `contributes.languages` へ `promptLanguage`（`.prompt` / `Prompt Language`）を復元。存在しない `prompt-file-language-configuration.json` 参照は付けない。
- `extensions/vscode/e2e/tests/PromptFile.test.ts`: `before` の `this.timeout(DEFAULT_TIMEOUT.MD)` → `DEFAULT_TIMEOUT.XL`（15s → 75s）。
- 残骸の正規化: GUI.test.ts の `XL * 1000` 2箇所 → `XXLP`（120s、long-running なメッセージ送列テスト）、`MD * 100` → `XL`、KeyboardShortcuts.test.ts の `afterEach` `XL * 1000` → `XXLP`。`e2e/constants.ts` に「単位は ms、掛け直し不要」のコメントを追記。
- コミット: `a0798e35e fix(vscode): restore promptLanguage contribution and fix e2e timeouts`（5ファイル）。未 push（`Branch_main` は origin より 2 コミット先行）。
- e2e 実行ログ等の一時ファイルは削除済み。変更は上記 2 ファイルのみ（`git status` 確認）。
- 検証: `PromptFile.test.js` 単独で 4 回実行（コールド起動再現のため `e2e/storage/settings` を削除した回を含む）。修正後は `1 passing (1m)`、`✔ Should display intellisense... (38061ms)`。`prettier --check` と `e2e:compile`（tsc）は通過。

## このテーマの成果物

- ナレッジ新設: `2026-12-07-拡張のlanguage-contributions削除は補完providerとe2eを無言で止める.md`、`2026-12-07-vscode-e2eの共通タイムアウトDEFAULT_TIMEOUTの使い方.md`
- ナレッジ更新: `2026-12-03-vscode-e2eローカル実行と診断の勘所.md`（`NODE_OPTIONS` は付けない、`ELECTRON_RUN_AS_NODE` の偽症状、activate 所要時間の測り方、contributions の両方向実証）
- ADR: `053-keep-promptlanguage-language-contribution.md`
- 未解決: `GUI.test.ts` の最上位 `describe.skip("GUI Test")` が意図的か未確認。push も未実施。
