---
name: ripgrepはdirPathで明示した階層ならgitignore配下も走査する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ripgrepはdirPathで明示した階層ならgitignore配下も走査する

## 事実（bundled rg での実測、本リポジトリ）

| 検索開始パス            | 得られたファイル                                              |
| ----------------------- | ------------------------------------------------------------- |
| `.`（既定）             | 2,509（`.continue` 配下は0）                                  |
| `.continue`             | `.continue/knowledge` は **0**（.gitignore が降下に効くため） |
| `.continue/knowledge`   | **153**                                                       |
| `.continue/adrs`        | **95**                                                        |
| `extensions/vscode/out` | **46**                                                        |

- .gitignore の除外は「親から降下する処理」に適用される。walk root として**明示指定したディレクトリ自体**は除外を通過し、隠し判定も explicit path では無効（`--hidden` なしで走査できた）。
- したがって除外対象を引きたいときは、上位ではなく**除外規則より下の階層を指定**する必要がある（`.continue` だけでは不可、`.continue/knowledge` は可）。

## 除外ルールの優先順位（実測）

- `.rgignore` は .gitignore より優先度が高い。`!.continue/knowledge/` を入れると 0 → 153 に復活した。
- `--ignore-file <file>` の否定指定は .gitignore に勝てない（同じ内容で 0 のまま）。
- `--glob '!.continue/'` 形式の glob は除外側。gitignore で無視された対象を glob の肯定指定で復活はできない。

## grep_search / file_glob_search での運用

- ripgrep 既定運用（ADR 096）では `.gitignore` 対象と隠しファイルが検索範囲外。`ls`・`read_file`・`read_file_range` は直接 FS を読むため無影響。
- 無一致時には `core/tools/implementations/searchScope.ts` の `SEARCH_SCOPE_NOTE` が案内として返る。
- 検索可能ファイル数は 187,207（`--no-ignore --hidden` 時代）→ 2,509（既定）。ヒットなしクエリの全文走査は 38.4秒 → 0.3秒。
