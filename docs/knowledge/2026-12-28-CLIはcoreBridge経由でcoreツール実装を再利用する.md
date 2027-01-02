---
name: CLIはcoreBridge経由でcoreツール実装を再利用する
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIはcoreBridge経由でcoreツール実装を再利用する

## 事実

- CLI (`extensions/cli`) は core のツール実装を `extensions/cli/src/coreBridge/` 経由で呼ぶ。
  - `cliIde.ts`: `core/util/filesystem.ts` の `FileSystemIde`（default export）を継承した `CliIde`。
    コンストラクタ引数は **URI 文字列**（`pathToFileURL(dir).href`）。補完したのは
    `getWorkspaceDirs` / `readRangeInFile`（0始まり・終端行含む）/ `getGitRootPath` /
    `getBranch` / `getSearchResults` / `getFileResults`。
  - `ripgrep.ts`: `VsCodeIde.runRipgrepQuery` と同じ契約を PATH 上の `rg` で再現。
    `getSearchResults` は `-i -l --glob <security globs> [--fixed-strings] -e <query> .` を
    `killAfterLines: maxResults` で実行し、**`./` 始まりの相対パス行**を返す
    （`core/util/grepSearch.ts` の `formatGrepSearchResults` がこの形式しか採用しない）。
  - `toolExtras.ts`: `ToolExtras` を最小構成で組み立てる。`config` は
    `selectedModelByRole` と `rules: []` だけ埋めて `as unknown as ContinueConfig`。
    `chat` を未設定にすると `throwIfFileExceedsReadTokenLimit` の token 制限はスキップされる
    （CLI 側の `truncateOutputFromEnd` が上限を担う）。`llm` には参照すると明示的に失敗する
    Proxy を入れ、未接続依存を隠さない。
  - `coreTool.ts`: `createCoreBackedTool({ coreTool, impl, name, description, preview?, ide? })` が
    core 定義の `function.parameters` を流用して CLI の `Tool` に変換し、
    `ContextItem[]` を `[name]` 見出し付き文字列へ平坦化して上限適用する。
- 名前は二体系のまま。core は snake_case（`read_file_range`）、CLI 公開名は PascalCase
  （`ReadRange`）。core 名はリネームせず内部実装名として維持する。
- CLI 側の承認判定はツール名基準（`src/permissions/defaultPolicies.ts`）。core 定義の
  `defaultToolPolicy` / `preprocessArgs` / `evaluateToolCallPolicy` は CLI では呼ばれないため、
  新規ツールの追加時は通常モードと `PLAN_MODE_POLICIES` の両方へ policy を書く必要がある。
- 登録箇所は4つ: `src/tools/<file>.ts`（builder + 既定 const）、`src/tools/allBuiltIns.ts`、
  `src/tools/builtInToolNames.ts`、`src/tools/index.tsx` の `BASE_BUILTIN_TOOLS`
  （capability 依存なら `BUILTIN_SEARCH_TOOLS` 等のゲート側）。

## 影響

- core のツール改善（ref 検証、セキュリティ無視リスト、エラー翻訳）が CLI へ自動的に効く。
  逆に core の `FileSystemIde` 挙動（`createDirectory` は非再帰など）も CLI にそのまま出る。
- ripgrep 非依存のツール（`ReadTail`, `GrepFile`, `ReadGrepFile`, git 系, ファイル系）は
  `rg` が無い環境でも動く。`Glob` は `Search` と同じ `checkIfRipgrepIsInstalled()` ゲート、
  git 系は `isGitWorkspace()` ゲートで登録される。
- 出力は文字列になるため GUI のような click-to-open（`uri`）は失われる。
  行範囲ヘッダ（`a.txt (2-3)`）は文字列として残る。

## テスト

- `extensions/cli/src/coreBridge/cliIde.test.ts`（ripgrep は capability スキップ）
- `extensions/cli/src/coreBridge/toolExtras.test.ts`
- `extensions/cli/src/tools/coreBackedTools.test.ts`（builder に一時 workspace の `CliIde` を注入）
- `extensions/cli/src/tools/gitTools.test.ts`（一時 git repo。`GIT_AUTHOR_*`/`GIT_COMMITTER_*` を
  `process.env` へ設定しないと core の `subprocess` 経由の commit が失敗する）
