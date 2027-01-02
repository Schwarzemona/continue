---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 098: CLI は core のツール実装を coreBridge 経由で再利用し、公開名と承認判定は CLI 系を維持する

## 状態

受理済み（2026-12-28）。

## 背景

core の組み込みツール（`core/tools/implementations/*`）と CLI のツール（`extensions/cli/src/tools/*`）は
実装が二重化していた。CLI にも `Read`/`Write`/`Search` 等の独自実装があり、core 側で入れられた
セキュリティ除外・ref 検証・エラー翻訳・行範囲読みなどの改善が CLI に届かない。
一方で型の体系が異なる。

- core: `Tool { type:"function", function:{name,description,parameters}, displayTitle, wouldLikeTo…, defaultToolPolicy, preprocessArgs, evaluateToolCallPolicy }`、
  実装は `ToolImpl(args, extras: ToolExtras) => Promise<ContextItem[]>`
- CLI: `Tool { name, displayName, description, parameters, preprocess, run(args, ctx) => string, readonly, isBuiltIn }`

`ToolExtras` は `ide` / `config: ContinueConfig` / `llm` / `tool` を要求するが、CLI は core の
`ConfigHandler` を起動しておらず、`IDE` 実装も持たない。名前も core は snake_case
（`read_file_range`）、CLI は PascalCase（`Read`）で、`builtInToolNames.ts`・
`permissions/defaultPolicies.ts`・`allBuiltIns.ts` が名前に依存する。
统一リネームは既存 policy 設定と会話履歴（ツール名文字列）を壊す。

## 決定

1. **橋渡し層を CLI 側に置く**（`extensions/cli/src/coreBridge/`）。core 側は変更しない。
   - `CliIde`: `core/util/filesystem.ts` の `FileSystemIde`（default export）を継承し、
     `readRangeInFile` / `getWorkspaceDirs` / `getGitRootPath` / `getBranch` /
     `getSearchResults` / `getFileResults` だけを補う。新規 `IDE` 実装をゼロから書かない。
   - `runRipgrep`: `VsCodeIde.runRipgrepQuery` と同一契約（`./` 始まり相対パス、`killAfterLines`、
     exit code 1 は「一致なし」文言）を PATH 上の `rg` で再現する。
     `formatGrepSearchResults` が `./` 始まり行しか採用しないため、出力形式は必須条件である。
   - `createCoreToolExtras` / `createCliToolConfig`: `config` は `selectedModelByRole` と `rules` のみ。
     chat モデル未設定時は core の読み取り token 制限がスキップされ、CLI 側の出力上限が担当する。
     `llm` は参照時に明示的に失敗する Proxy を置き、未接続依存を黙って通さない。
   - `createCoreBackedTool`: core 定義の `function.parameters` を流用し、`ContextItem[]` を
     文字列へ平坦化（単件は本文のみ、複数件は `[name]` 見出し）して CLI の `Tool` にする。
2. **名前の統一は行わない**。core の snake_case 名は内部実装名として維持し、CLI 公開名は
   PascalCase で新規追加する（`ReadRange`, `CountLines`, `ReadTail`, `GrepFile`, `ReadGrepFile`,
   `Glob`, `CreateDir`, `RemoveFile`, `MoveFile`, `GitStatus` …）。
3. **承認判定は CLI 系（ツール名基準の `permissions/defaultPolicies.ts`）を正とする**。
   core 定義の `defaultToolPolicy` / `preprocessArgs` / `evaluateToolCallPolicy` は CLI では呼ばない。
   新規ツールは通常モードと `PLAN_MODE_POLICIES` の両方へ policy を追加する。
4. **capability で登録を分ける**。ripgrep 依存（`Glob`）は `Search` と同じゲート、
   git 系は `isGitWorkspace()` ゲートで登録する。

## 影響

- プラス: core のツール改善（ref 検証、セキュリティ無視リスト、porcelain 解析、エラー翻訳）が
  CLI へ自動的に伝播する。git・ファイル系の CLI 独自実装を新たに書かずに 18 機能を公開できた。
- プラス: core 側の `IDE` 実装を増やさず `FileSystemIde` 継承で済むため、保守面が狭い。
- マイナス: ツール名の二体系が残る。core の `Tool` が持つ UI 情報（`wouldLikeTo` 等の動詞、
  `toolCallIcon`、`uri`）は CLI 側で一部失われ、出力は文字列になる。
- マイナス: `ContinueConfig` への cast（`as unknown as ContinueConfig`）により、core が将来
  `extras.config` の別フィールドを読んだ時点で CLI 側が実行時に壊れる可能性がある。
  対応は `createCliToolConfig` 一箇所に集約される。
- マイナス: core の `FileSystemIde` 挙動が CLI の挙動になる（例: `createDirectory` は非再帰）。
  core 側の修正が CLI の挙動変更として表れる。
