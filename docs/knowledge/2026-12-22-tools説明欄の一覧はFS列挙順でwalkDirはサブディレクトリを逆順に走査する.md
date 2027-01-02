---
name: tools説明欄の一覧はFS列挙順でwalkDirはサブディレクトリを逆順に走査する
copyright: © 2026 Schwarzemona All rights reserved.
---

# tools説明欄の一覧はFS列挙順でwalkDirはサブディレクトリを逆順に走査する

## 事実

- `read_skill` / `request_rule` のツール説明欄は、`core/tools/definitions/readSkill.ts` と `requestRule.ts`（`getAvailableRules`）が配列をそのまま連結して作る。**この時点でのソートは無い**ため、並びは入力配列の由来であるファイルシステム列挙順を継承する。
- `listDir` は FS 順を素通しする。VS Code 側は `VsCodeIde.listDir` → `VsCodeIdeUtils.readDirectory` → `vscode.workspace.fs.readDirectory`、CLI/test 側は `FileSystemIde.listDir` → `fs.readdirSync` で、いずれもソートしない。
  - NTFS は名前の整列順を返すため Windows では「たまたま整列順」になる。ext4 等はハッシュ順で、ファイルの作成・削除でも変動しうる。
- `core/indexing/walkDir.ts` の `DFSWalker.walk()` は `stack.pop()`（LIFO）でサブディレクトリを処理するため、**サブディレクトリの処理順は列挙順の逆順**になる（同ディレクトリ内のファイルは列挙順のまま）。
- `Promise.all(...).flat()` は順序を保つため、走査が並列であること自体は並びを壊さない。`walkDirCache`（30 秒 TTL）もキャッシュヒット時に同じ順を返すので、非決定性の要因にはならない。
- 並びの決定式（skills）: ワークスペース `.continue/skills` → グローバル `.continue/skills` → ワークスペース `.claude/skills` → `~/.claude/skills`（`getAllDotContinueDefinitionFiles` の結果と `getClaudeSkillFiles` の連結順）。
- 並びの決定式（rules）: colocated `rules.md` → `.continue/rules` markdown（agent file が先頭）→ `.continuerc` → config.yaml rules。`loadRules` は `unshift` で連結し、`uniqueRulesBySourceFile` が sourceFile 単位で初出のみ残す。
- **ツール説明欄の再生成は config load 時のみ**（`doLoadConfig` → `getConfigDependentToolDefinitions`）。毎ターンの再生成は起きていない。
- config reload を誘発するもの: `.continue` 配下の `.yaml/.yml/.json`（`isContinueConfigRelatedUri`）、colocated `rules.md` の作成・削除（`files/created` / `files/deleted`）、`config/refreshProfiles`。**`SKILL.md` は一致しないため reload トリガーにならず、スキル一覧は stale のままになる**。
- 起動時は `core.ts` が `CodebaseRulesCache.refresh()` を走らせ、完了後 `reloadConfig("Initial codebase rules post-walkdir/load reload")` を実行する。待機構造を入れる前はこの時点で一覧が 1 回変わった。
- Anthropic 経路（`core/llm/llms/Anthropic.ts`）は `cache_control: {type:"ephemeral"}` を **`system` テキストにのみ**付与し、`tools` には breakpoint を付けない。Anthropic のキャッシュは `tools → system → messages` の接頭辞で効くため、**tools 説明欄が 1 バイト変わると system のキャッシュも失効する**。

## 実測値（修正前、`.continue/skills`）

```text
listDir raw   : bigger-picture-description, colors, docs-style, react-best-practices, typescript-coding, typescript-testing
walkDir order : typescript-testing, typescript-coding, react-best-practices, docs-style, colors, bigger-picture-description
```

- 実際のセッションで `read_skill` 説明欄に上記の降順で現れ、コード挙動と一致した。
- 同一環境・同一ファイル構成での連続 config load では順は安定（`stable: true`）。壊れる要因は環境差・FS 順の変化・colocated rules の非同期反映である。

## 順序が実際に効く消費側（truncation・出力順を伴う箇所）

| 箇所                                                   | 効き方                                                                                          |
| :----------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| `core/tools/implementations/lsTool.ts`                 | `entries.slice(0, MAX_LS_TOOL_LINES)` → どの N 件が LLM に見えるかが FS 順依存                  |
| `core/context/providers/FileContextProvider.ts`        | `results.flat().slice(-MAX_SUBMENU_ITEMS)`（**末尾** N 件）→ 取り込まれる集合が無作為           |
| `core/util/generateRepoMap.ts`                         | `allUris` 順に stream 出力し token budget で break → 出力内容が順序依存                         |
| `core/context/providers/FileTreeContextProvider.ts`    | 走査順でツリーを描画（ソートなし）                                                              |
| `core/context/mcp/json/loadJsonMcpConfigs.ts`          | MCP server 登録順 → **`tools` 配列の並び＝キャッシュ接頭辞**                                    |
| `core/promptFiles/getPromptFiles.ts`                   | walkDir 順で prompt を登録 → slash command の並び                                               |
| `core/indexing/CodebaseIndexer.ts` / `refreshIndex.ts` | `pathGroups` の Map/Set 差分。**正しさは順序非依存**（バッチ進行順が変わるのみで再 index 不要） |
| `core/indexing/shouldIgnore.ts` / `getIgnoreContext`   | 名前一致のみで順序非依存                                                                        |
| `extensions/vscode/src/util/FileSearch.ts`             | miniSearch のスコア順で順序非依存                                                               |
| ripgrep 経由の `getFileResults` / `getSearchResults`   | `listDir` を通らないため、listDir/walkDir 側の整備では安定化しない                              |

## 診断方法

- 並びの因果は静的読解だけでは断定しにくい。`FileSystemIde(localPathToUri(<workspace>))` で `listDir` 順・`walkDir` 順・`loadMarkdownSkills` 順を 2 回取得する**一時 probe テスト**（`core/config/markdown/probe*.vitest.ts`）を作ると、実環境で因果を確定できる（検証後に削除する）。
- `core/test/vitest.global-setup.ts` は `CONTINUE_GLOBAL_DIR` を `core/test/.continue-test` へ隔離するため、probe・テストで実 `~/.continue` は読まれない。グローバル側の検証は `CONTINUE_GLOBAL_DIR` 配下に意図的にファイルを作る。

## 対処

- 正規の整列順を出すには、`listDir` のソートだけでは不十分で **walkDir 側で entries を昇順ソートし、子ディレクトリは降順で push する**（pop 順が昇順になる）必要がある。
- 名前比較は `localeCompare` を避け、`toLowerCase()` を一次キー・生 name の codepoint 比較を二次キーにする（locale 依存は環境間非決定になる）。
- 一覧の件数を安定させる重複排除は、name を検索キーとするツール（`read_skill` / `request_rule`）では **name 単位・登録経路順の先頭 1 件残し**にすると、実装側の `find()` が返す 1 件と一覧が一致する。

## 留意点

- `core/indexing/walkDir.vitest.ts` の既存テストはすべて `files.sort()` 後に比較しており、走査順を変えても壊れない（順序を保証するテストは元々無かった）。
- `doLoadConfig.vitest.ts` は `CodebaseRulesCache` を部分モックしている。`CodebaseRulesCache` に公開メソッドを増やすと、このモック側で `... is not a function` になる。
