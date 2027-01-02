# ripgrep 検索に総件数上限フラグは無い。早期停止は process.kill で行う

2026-12-26、`extensions/vscode/src/VsCodeIde.ts` の `runRipgrepQuery` / `getSearchResults`、rg 15.0.0 実装。テーマ `continueignoreの否定行の挙動解明と設定是正` 決定 5（コミット `eb0b5d4b1`）。kill 後の close code が null になる点は既出知識「ripgrep 検索は cwd 基準で exit2 は多義」を参照。

## 事実

- ripgrep には「N 件で打ち切る」総件数の上限フラグが存在しない。`-m N`（`--max-count`）は **1 ファイルあたり**の上限であり、ファイル総数を抑えない。
- `-l`（files-with-matches）は各ファイルを最初の一致で打ち切り、**出力は 1 一致 = 1 ファイルパス行**になる。したがって `-l` 併用時 `-m` は実質無効（1 ファイル 1 行なので 1 行上限と同じ）。
- 総一致数を上限で止める唯一の手段は、stdout を行単位で数え、上限行に到達した時点で `child_process` を `kill()` すること。`runRipgrepQuery` の `killAfterLines` 引数がこれを担う（到達で `killed` フラグを立て resolve、close code が null でも resolve する）。
- 純リテラル（正規表現メタ文字 `. ^ $ + * ? ( ) [ ] { } | \` を一切含まない）のクエリは、regex として渡すか `--fixed-strings` で渡すかで一致結果が同一。後者は ripgrep の高速リテラルマッチャを使うため内容検索が速い。判定は `core/util/regexValidator.ts` の `isLiteralQuery`。
- VCS object ストア（`.git/` `.hg/` `.svn/`）はソース検索で有用なことが二度となく、多くのリポジトリで単体最大のツリー。`--glob '!.git/'` 等は検索コスト上大きな効果がある。`node_modules/` は glob 検索で依存ソースを引く用途があるため、除外するかは用途トレードオフ（ADR 088）。
- ripgrep のスレッド並列は 1 回の呼び出し内だけで効く。複数ワークスペース root へ跨ぐと caller 側の逐次 `for … await` が直列ボトルネックになる。`getSearchResults` は root 間を `Promise.all` で並列化する。

## 手順パターン（適用済み）

1. 総一致数の上限を ripgrep に期待しない。caller 側で stdout 行数を数えて上限到達時に `kill()` する。
2. kill して打ち切った経路は、close code によらず解決済みとして扱う（`killed || code === 0` で resolve）。
3. クエリが純リテラルなら `--fixed-strings` を付ける（`isLiteralQuery` で判定）。
4. 検索 glob に VCS ストア除外（`!.git/` `!.hg/` `!.svn/`）を含める。
5. 複数 root 検索は `Promise.all` で並列化する。
