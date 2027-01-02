---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 092: grep 検索は設計意図を維持した安全策で高速化する

## 状態

受理済み（2026-12-26）。ADR 088 の「未決定」のうち `!.git/` 相当を解消する。`!node_modules/` は意図的に除外しないまま。

**2026-12-28 に ADR 096 で置き換え済み**: ripgrep 既定採用へ切り替えたため、`--no-ignore`・`--hidden`・`!.git/` 等の明示 glob は削除。`killAfterLines`・`--fixed-strings`・セキュリティ既定 glob は生存している。

## 背景

ADR 088 でツール検索はセキュリティ既定のみ除外する方針となり、検索対象は膨張した（本リポジトリ 2,027 → 136,159 件、内容検索 約 10 秒）。`getSearchResults` の引数は次のとおりで、走査コストが支配的だった。

```
rg -i --no-ignore --hidden -l --glob '!<セキュリティ既定>' -m <maxResults> -e <query> .
```

- `--hidden` と `--no-ignore` の合わせ技で `.git/` object ストアまで走査する。
- `-m <maxResults>` は `-l` 併用でファイル単位の上限になり総数を抑えない（無効）。
- 複数ワークスペース root は逐次 `for … await` で直列。
- 純リテラル検索でも正規表現エンジンで走査する。

抜本策（`--no-ignore` を外して `.gitignore` を尊重する等）は ADR 088 の「検索は索引より広い」方針に反するため採用できない。方針を維持したままの効果的な高速化が望まれた。

## 決定

`extensions/vscode/src/VsCodeIde.ts` と `core/util/regexValidator.ts` で、設計意図を損なわない 4 措置を採る。

1. VCS ストア除外: 検索 glob へ `--glob '!.git/' '!.hg/' '!.svn/'` を追加する。
2. 総一致数での早期停止: `runRipgrepQuery` に `killAfterLines` を追加し、`-l` の 1 一致 = 1 行の性質で上限行到達時にプロセスを kill する。総件数の上限フラグが ripgrep に無いことへの対策。
3. 複数 root 並列化: `getSearchResults` の root 間走査を `Promise.all` にする。
4. 純リテラル高速化: `isLiteralQuery` で正規表現メタ文字を含まないクエリを判定し、`--fixed-strings` を付ける。
5. 併せて無効だった `-m` を除去する。

`node_modules/` は除外しない（ADR 088 の副目的＝依存ソースの glob 検索を優先）。

## 影響

- プラス: `.git/` 走査が消え、大きいリポジトリで単体の効果が高い。総一致数が上限で打ち切られ、ヒット後の不要走査が消える。複数 root で直列待ちが消える。リテラル検索は高速マッチャを使う。
- プラス: 「検索は索引より広い」方針（ADR 088）と、依存ソースを glob 検索で引く能力をそのまま維持する。
- マイナス: `.git/` 内の内容（コミットメッセージや gitignore された痕跡）は検索不能になる。ただしソース検索で有用なことはなく、損失は実質ゼロ。
- マイナス: kill による打ち切りは stdout を行で数える実装依存で、`-l` 以外の出力モードでは成立しない（現状 `-l` 固定）。
- 据え置き: `!node_modules/` を戻すか（3,948 件への収束）は ADR 088 の残課題として未決定のまま。
