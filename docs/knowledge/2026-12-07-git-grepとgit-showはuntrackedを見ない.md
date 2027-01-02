# git grep と git show は untracked を見ない（改名波及は workspace 検索が要る）

2026-12-07 実測（`read_head_file` → `git_show` 改名時の波及調査）。

## 事実

- `git grep <term>` は**インデックス済み（追跡済み）ファイルのみ**検索する。新規追加直後の untracked ファイル（definitions / implementations / vitest）はヒットせず、改名の波及対象を取りこぼす
- `git show HEAD:<path>` は未追跡パスで `fatal: path '...' does not exist in 'HEAD'` を返す。HEAD に存在するかの確認は `git cat-file -e HEAD:<path>`（exit code で判定可）で行う
- 追跡済みファイルの内容比較が必要な場面（ベースライン検証）は `git grep -n <term> HEAD` / `git show HEAD:<path>` が有効。作業ツリーを壊さないため stash は不要

## 改名波及の実手順（実測8ファイル）

1. `git grep` で追跡済みの参照を拾う（`definitions/index.ts`, `tools/index.ts`, `callTool.ts`, `builtIn.ts` など）
2. workspace 全体の grep（`grep_search` / ripgrep）で untracked の新規ファイルを拾う（`gitShow.ts`, `gitShow.vitest.ts`, `git.integration.vitest.ts` など）
3. 定義ファイルの自己参照（`toolName` / `implementationName` / display / icon / `exampleArgs`）を definitions 側の実readで確認（grep の誤ネガ対策。日本語 description の中へツール名を書いた場合も要更新）
