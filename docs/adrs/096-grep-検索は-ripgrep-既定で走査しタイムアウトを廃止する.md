---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 096: grep 検索は ripgrep 既定で走査しタイムアウトを廃止する

## 状態

受理済み（2026-12-28）。ADR 092・094 を置き換える。ADR 088 の「検索対象は索引より広く」方針もここで終了。

## 背景

ADR 092・094 は `--no-ignore --hidden` を維持し、膨張した走査を5秒タイムアウトと部分結果警告で抑える設計だった。しかし実際の運用で結果が Ripgrep の常識と合わず、`.continue` 配下や `node_modules` が無差別に混ざって精度が落ちた。

本リポジトリでの実測（bundled rg、ヒットなしクエリの全文走査）:

| 構成                                     | 検索可能ファイル | ヒットなし走査          | `.continue` docs |
| ---------------------------------------- | ---------------- | ----------------------- | ---------------- |
| 旧: `--no-ignore --hidden` + `!.git/` 等 | 187,207          | 38.4秒（5秒で打ち切り） | 357件            |
| 新: ripgrep 既定 + セキュリティ glob     | 2,509            | 0.3秒                   | 0件              |

`--hidden` を外した時点で `.git`/`.hg`/`.svn` は隠しディレクトリとして自動除外され、明示 glob は冗長になった。走査が0.3秒になったためタイムアウト機構自体が用済みである。

## 決定

1. `getFileResults` / `getSearchResults` から `--no-ignore`、`--hidden`、`--glob !.git/`・`!.hg/`・`!.svn/` を削除し、ripgrep 既定（.gitignore 尊重・隠しファイルスキップ）に委ねる。
2. タイムアウト機構を全削除する。`GREP_SEARCH_TIMEOUT_MS`、`GREP_SEARCH_TIMEOUT_MARKER`、`hasGrepSearchTimeoutMarker`、`stripGrepSearchTimeoutMarker`、`runRipgrepQuery` の `timeoutMs`/`timeoutMarker`、tool 側の「検索タイムアウト警告」ContextItem。
3. 維持する高速化: `-i`、`-l`、`killAfterLines`（上限100件で早期 kill）、`--fixed-strings`（リテラルクエリ）、`defaultSearchIgnoreGlobs`（secrets 等のセキュリティ既定）。
4. 無一致時の文言に検索範囲の案内を添える。`core/tools/implementations/searchScope.ts` の `SEARCH_SCOPE_NOTE` を grep/glob 両ツールが返し、VS Code 側の無一致文言も揃える。

## 影響

- プラス: ヒットなしでも0.3秒。タイムアウト・部分結果という半端な状態が消え、成否が明確になる。
- プラス: `node_modules`・`dist`・`out` が結果から消え、上限100件の枠が実ファイルで埋まる。検索可能ファイルは 187,207 → 2,509。
- マイナス: `.continue/adrs`・`knowledge`・`themes`（357件）と隠しディレクトリ（旧7,830件）が検索対象外。`ls`/`read_file` は無影響、`file_glob_search` は同じ flags を使うため同样に外れる。
- 回収手段: `dirPath` に除外規則より下の階層を明示すると走査される（`.continue` だけでは不可、`.continue/knowledge` は可、`extensions/vscode/out` は可）。無一致メッセージがこれを案内する。
- 関連: ナレッジ `2026-12-28-ripgrepはdirPathで明示した階層ならgitignore配下も走査する.md`。旧ナレッジ `2026-12-27-grep検索タイムアウトはマーカー行で部分打ち切りを伝える.md` は歴史記録。
