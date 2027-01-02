---
name: core直接インポートの修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# core直接インポートの修正

## テーマの目的

`gui` と `extensions/vscode` から `core` の TS ソースを直接 import している箇所を洗い出し、実行時コードを不用意にバンドルへ取り込む形を避ける。

## テーマのコンテキスト

- `gui` は Vite でバンドルされるため、`core` の実装を直接 import すると GUI 側に実行時コードが取り込まれやすい。
- `extensions/vscode` も esbuild でバンドルされるが、`core` は本来メッセージ通信経由で扱う想定がある。
- 相対パスで `core` を参照している箇所は特に問題が明確。
- `core/protocol` 由来の型 import は多いが、まずは相対 import と GUI の実装依存を減らす。

## テーマの作業計画

1. `gui` と `extensions/vscode` で `core` を直接 import している箇所を機械的に抽出する。
2. 相対 import を修正する。
3. GUI で実装依存が強い `MessageIde` を GUI 側へ移す。
4. GUI の `patchNestedMarkdown` が `core/util/markdownUtils` を直接 import している箇所を GUI ローカル util へ分離する。
5. 型チェックと該当テストを実行する。
6. 残った `from "core/..."` のうち、型-only import を `import type` へ機械的に寄せる。（完了）
7. 残った実行時 import を分類し、共有パッケージ化またはプロトコル化の候補を洗い出す。（完了）
8. VS Code 拡張の `Core` in-process 実行は別問題として後段で扱う。

## テーマでの問題

- `core/protocol` 由来の型 import は広範囲に存在し、一度に整理するのは大きい。
- 実装関数・クラス・定数の直接 import は、共有パッケージ化しない限り複製が必要になる。

## 問題に対し試行したこと

- `from "core/` と相対 `core` import を grep で検索し、GUI と VS Code 拡張の import 経路を棚卸しした。
- `extensions/vscode/src/webviewProtocol.ts` の相対 import を package 名経由の型 import に統一した。
- `MessageIde` が GUI 専用であることを確認し、`gui/src/context/MessageIde.ts` へ移して `core/protocol/messenger/messageIde.ts` を削除した。
- `patchNestedMarkdown` が使う `headerIsMarkdown` と `MarkdownBlockStateTracker` を GUI ローカル util へ分離し、`core/util/markdownUtils` への相対 import を解消した。
- 型 import を増やすことで、実行時コードのバンドル混入を抑える方向に寄せた。
- ESLint の `@typescript-eslint/consistent-type-imports` を CLI の `--rule` で一時適用し、GUI と VS Code 拡張の `src` に対して `--fix` を実行した。
- Prettier を `gui/src` と `extensions/vscode/src` に適用し、変更ファイルを整形した。

## 残った実行時 import の分類（暫定）

### 検出方法

- ESLint の `no-restricted-imports` を CLI の `--rule` で一時適用した。
- `allowTypeImports: true` を使い、`import type` になっている import を除外した。
- 結果として、GUI 側は 132 件、VS Code 拡張側は 82 件の実行時 `core/**` import を検出した。

### GUI 側で目立つ実行時 import

- `core/util/messageContent` (16)
- `core/tools/builtIn` (15)
- `core/util/uri` (10)
- `core/util/ideUtils` (6)
- `core/util` (6)
- `core/protocol/core` (6)
- `core/commands/util` (5)
- `core/util/errors` (5)
- `core/edit/searchAndReplace/performReplace` (4)
- `core/util/constants` (4)
- `core/llm/autodetect` (4)
- `core/llm/defaultSystemMessages` (4)

### VS Code 拡張側で目立つ実行時 import

- `core/util/constants` (8)
- `core/nextEdit/NextEditProvider` (8)
- `core/util/paths` (5)
- `core/diff/myers` (5)
- `core/util/uri` (4)
- `core/util` (4)
- `core/nextEdit/NextEditPrefetchQueue` (4)
- `core/nextEdit/NextEditLoggingService` (3)
- `core/indexing/ignore` (3)
- `core/nextEdit/NextEditEditableRegionCalculator` (2)
- `core/nextEdit/diff/diff` (2)
- `core/indexing/walkDir` (2)
- `core/edit/streamDiffLines` (2)
- `core/llm/countTokens` (2)
- `core/edit/applyAbortManager` (2)

### 分類の暫定見立て

1. 共有パッケージ候補
   - `core/util/constants`
   - `core/util/errors`
   - `core/util/messageContent`
   - `core/util/uri`
   - `core/tools/builtIn`
   - `core/edit/searchAndReplace/*`
   - `core/protocol/core` の `OnboardingModes` のような小さな enum

2. GUI client tool と Core の共有候補
   - `core/tools/builtIn`
   - `core/tools/constants`
   - `core/tools/definitions`
   - `core/edit/searchAndReplace/findAndReplaceUtils`
   - `core/edit/searchAndReplace/performReplace`
   - `core/edit/searchAndReplace/validateArgs`

3. LLM 系の共有候補
   - `core/llm/autodetect`
   - `core/llm/constants`
   - `core/llm/countTokens`
   - `core/llm/reasoningEfforts`
   - `core/llm/defaultSystemMessages`
   - ただし `autodetect` や `countTokens` は依存が大きく、移動コストは高め。

4. VS Code 拡張と Core の実行時連携
   - `core/core`
   - `core/protocol/messenger`
   - `core/nextEdit/*`
   - `core/autocomplete/*`
   - `core/indexing/*`
   - `core/diff/*`
   - これらは VS Code 拡張が Core を in-process で実行している問題と地続き。

5. テスト専用 import
   - `gui/src/**/*.test.*` や `extensions/vscode/src/**/*.vitest.ts` に含まれる `core/**` import。
   - 実行時バンドルには直接影響しないが、テストの依存整理としては残る。

## このテーマで分かった情報

- `gui` と `extensions/vscode` には `core` を package 名経由で import している箇所が広範囲にある。
- 型-only import は比較的多く、`import type` に寄せれば実行時依存を減らせる。
- `MessageIde` は GUI 専用で、Core 側は `ReverseMessageIde` を使っている。
- `patchNestedMarkdown` は GUI 専用だが、`MarkdownBlockStateTracker` は Core 側でも使われているため、GUI ローカル分離は重複を受け入れる形になった。
- `gui` の全テスト、`core` の markdownUtils テスト、GUI / VS Code / Core の型チェックと lint はこの修正後に通った。
- `import type` 変換後も GUI 全テスト (417件) と VS Code 拡張の Vitest (86件) が通った。
- Prettier 整形後も GUI 全テスト (417件) と VS Code 拡張の Vitest (86件) を再実行し、いずれも通った。
- ESLint の自動変換は import 順序を動かす場合があるが、型チェックとテストで破綻は確認されていない。

## このテーマで新しく決めたこと

- 直接 import のうち、まずは相対 import と GUI の実装クラス依存から修正する。
- `MessageIde` は GUI 側の実装として保持する。
- `patchNestedMarkdown` 用の Markdown 判定は、当面は GUI ローカル util に置く。
- 大規模な共有パッケージ化の前に、まずは `import type` 化で実行時依存の量を測る。
- VS Code 拡張の `Core` 直接 import は GUI 側の整理とは分けて扱う。
- 実行時 import の分類結果を踏まえ、次は共有パッケージ化候補から段階的に抽出する。
