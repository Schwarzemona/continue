---
name: continueignoreの否定行の挙動解明と設定是正
copyright: © 2026 Schwarzemona All rights reserved.
---

# continueignoreの否定行の挙動解明と設定是正

## テーマの目的

`.continueignore` の `!`（否定行）が、索引・ツール検索・リモート検索の 3 経路で
それぞれどう扱われるかを完全に解明し、リポジトリ内の `.continueignore` 設定と
既存ナレッジの記述を実測事実に合わせて是正する。

「同一の `.continueignore` が経路ごとに別物として振る舞う」状態を、
either 統一する / either 経路ごとに明文化する、のいずれかへ着地させる。

## テーマのコンテキスト（2026-12-23 実測）

- 起点: テーマ「リントチェックの段階的厳格化」ステージ 1-24 `no-shadow`（コミット `cd120fee2`）で
  `VsCodeIde.getFileResults` の shadow 実バグを是正した際、`!` 否定行の扱いが
  経路ごとに異なることを発見した。
- 3 経路と除外の仕組み:

  | 経路                           | 実装箇所                                                                          | 除外の仕組み                                 | `!` 否定             |
  | :----------------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------- | :------------------- |
  | 索引（walkDir / shouldIgnore） | `core/indexing/walkDir.ts` の `getIgnoreContext`、`core/indexing/shouldIgnore.ts` | npm `ignore@7.0.18`（gitignore 意味論）      | 有効（優先順位次第） |
  | `file_glob_search` ローカル    | `extensions/vscode/src/VsCodeIde.ts` の `getFileResults` 末尾分岐                 | ripgrep 15.0.0                               | 無効                 |
  | `file_glob_search` リモート    | 同 `getFileResults` 冒頭分岐（`vscode.env.remoteName` 有り）                      | `vscode.workspace.findFiles` の exclude glob | 意図的に破棄         |

- 索引経路の優先順位（`walkDir.ts` の `getIgnoreContext`、コメント `// Note precedence here!`）:
  `.gitignore` → `defaultAndGlobalIgnores`（`DEFAULT_IGNORES` + グローバル `.continueignore`）→ 直下 `.continueignore`。後者ほど勝つ。
- 既定 ignore の `.continue/` は `ADDITIONAL_INDEXING_IGNORE_FILETYPES` の末尾
  （`// Application specific` 下、`core/indexing/ignore.ts`）に定義されており、
  `DEFAULT_IGNORE_FILETYPES` → `DEFAULT_IGNORES` → `defaultIgnoresGlob` へ伝播する。
- 設置中の `.continueignore`（`node_modules` 配下を除く実測一覧）:

  | 箇所                        | 内容                                                                                                      |
  | :-------------------------- | :-------------------------------------------------------------------------------------------------------- |
  | ルート                      | `!.continue/adrs/` `!.continue/knowledge/` `!.continue/logs/` `!.continue/themes/` `!node_modules` `!out` |
  | `core/`                     | `!node_modules`                                                                                           |
  | `gui/`                      | `!node_modules`                                                                                           |
  | `extensions/vscode/`        | `!node_modules` `!out`                                                                                    |
  | `core/test/.continue-test/` | （空）                                                                                                    |

- ナレッジ `.continue/knowledge/2026-12-18-continueignoreの否定行でnode_modulesを検索対象にする.md` は
  「索引・ツール検索(grep_search / file_glob_search)の除外規則で、`!` 付きの行は検索対象に含める」と記す。
  → ripgrep 経路では実測と矛盾している。
- 直近の関連コミット: `cd120fee2`（`getFileResults` の filter を `pattern` → `line` へ修正）。
- 作業ツリー: `Branch_main`、ステージ 1-24 までコミット済み。

## テーマの作業計画

1. 索引経路の `!` を実測で確定させる。`ignore@7.0.18` の単体挙動ではなく、
   `walkDir` / `shouldIgnore` を経由させた vitest を追加して検証する。
   - `node_modules/`（既定）+ `!node_modules`（直下）で再包含されるか
   - `.continue/`（既定）+ `!.continue/themes/`（直下）で再包含されるか
2. ripgrep 経路の `!` 無効を、ripgrep の優先順位（CLI glob > ignore file、
   除外ディレクトリへ降りない）として文書化する。実測ログをテーマへ残す。
3. 是正方針をユーザーが選ぶ。
   - 案 A: 設定の是正。`.continueignore` の `!.continue/*` 行を削除するか、
     既定 ignore 側から `.continue/` を外す（索引意図との整合を取る）
   - 案 B: 経路別の明文化。ナレッジを書き換え、「`!` は索引専用」と明記する
   - 案 C: コードの是正。ripgrep 経路で `--ignore-file` の否定が働く形へ
     `defaultIgnoresGlob` の組み立てを変える等（影響範囲は大きい）
4. 選んだ方針で実装し、`npm run lint` / `npm run tsc:check` / 関連テストで検証する。
5. ナレッジ `.continue/knowledge/2026-12-18-...md` を実測事実に合わせて更新する。
6. 決定事項が将来の判断材料になるなら ADR 化を検討する。

## テーマでの問題

### 未対応

- 検索経路から `ADDITIONAL_INDEXING_IGNORE_*` を外した結果の検索コストをどう受け止めるか。
  本リポジトリの検索対象は 2,027 件 → 136,159 件へ膨張し、内容検索は 12.5 秒を要した（2026-12-25 実測）。
  `node_modules/` と `.git/` を検索除外へ戻すと 3,948 件まで収束する（下方の「収束候補」参照）。

- ナレッジ「continueignoreの否定行でnode_modulesを検索対象にする」の「ツール検索で引っかからない状態を解消する」
  という目的記述が、ripgrep 経路では達成されていない。設置の意図と実効性が食い違っている。
- `core/test/.continue-test/.continueignore` が空。意図的か残骸か未確認。
  → 2026-12-24 確認: `core/.gitignore` の `test/.continue-test` で git 追跡外（`git ls-files` は空、`git check-ignore` が該当規則を返す）。
  テスト用の一時ツリーの残骸と判断できる。中身は `1/`〜`8/` の空ディレクトリのみ。

### 対応済み

- `VsCodeIde.getFileResults`（リモート経路）の filter がメソッド引数 `pattern` を参照していた実バグ。
  `line` 参照へ修正済み（`cd120fee2`）。
- 「索引経路で `.continue/`（既定）に対する `!.continue/themes/`（直下）が再包含に失敗」の区別。
  → **`ignore` パッケージの gitignore 意味論上の仕様**（除外済みディレクトリの配下へは再包含不可）と確定。
  設定の書き方で回避可能（後述の実測参照）。walkDir レベルの vitest を3件追加して実証済み。
- ripgrep 経路で `node_modules` を検索対象へ戻す回避策（2026-12-24 実測、コード変更なし）。
  → `dirPath` で対象を walk root へ指定すれば検索可能。`dirPath=core/node_modules/@modelcontextprotocol/sdk`
  での `**/README.md` はヒット。既定 ignore の `dist/` 配下は walk root に含めても除外されるが、
  `dist` 自体を walk root へ向ける
  （`dirPath=core/node_modules/@modelcontextprotocol/sdk/dist/cjs/shared`）と `**/protocol.js` はヒット。
- `shouldIgnore.vitest.ts` の override テスト名不整合（期待値 false に対し "should return true ..."）を是正。

## 問題に対し試行したこと

- `ignore@7.0.18` を `core/` の node_modules から直接 node で実行し、`ignores()` の戻り値で判定した。

  ```
  gitignore + default(node_modules/, dist/, .continue/) + local(!node_modules)
    => node_modules/foo/bar.js: false（再包含成功） / dist/x.js: true / .continue/themes/a.md: true
  default(.continue/adrs/ ... .continue/themes/) + local(!.continue/themes/)
    => .continue/themes/a.md: false（再包含成功） / .continue/adrs/x.md: true
  default(.continue/) + local(!.continue/themes/)
    => .continue/themes/a.md: true（再包含失敗）
  default(.continue/) + local(!.continue/themes/, !.continue/themes/**)
    => .continue/themes/a.md: true（再包含失敗）
  ```

- ripgrep 15.0.0（`extensions/vscode/node_modules/@vscode/ripgrep-win32-x64/bin/rg.exe`）で実測した。

  ```
  --no-ignore -g '**/protocol.js'                     => 3 件
  --no-ignore -g '!**/node_modules/**' -g '**/protocol.js' => 0 件（後続の包含 glob で再包含不可）
  --ignore-file .continueignore（!node_modules を含む）     => 0 件（自動検出の .gitignore に勝てない）
  --ignore-file .continueignore --ignore-file .gitignore --glob '!{node_modules/,dist/,*.env}' => 0 件
  ```

- `--iglob` が `--glob` に無視されている疑いは否定した。
  `--iglob "**/*.md"` 単独 26 件、`+ --glob '!node_modules/'` でも 26 件で AND として機能している。
- 実ツール経由でも確認した。`file_glob_search("**/protocol.js")` → 0 件、
  `file_glob_search(".continue/themes/*.md")` → 0 件。
- 「`.continueignore` の `!` で `.gitignore` を打ち消せるか」を `ignore@7` 単体＋walkDir 経由で実測。
  単体（`getIgnoreContext` と同じ gitignore→既定→local の順で単一 ignore に合成）:

  ```
  gitignore(secret.txt) + local(!secret.txt)                  => included（打ち消し成功）
  gitignore(docs/) + local(!docs/)                            => docs 配下 included（除外ディレクトリ自体を否定すれば成功）
  gitignore(**/node_modules) + local(!node_modules)           => included（成功）
  gitignore(.continue/) + local(!.continue/themes/)           => IGNORED（親が残ると失敗）
  gitignore(.continue/) + local(!.continue/)                  => included（親自体を否定すれば成功）
  既定(.continue/) + gitignore(.continue/themes/) + local(!.continue/themes/) => IGNORED
  既定(.continue/) + gitignore(.continue/themes/) + local(!.continue/, !.continue/themes/, .continue/logs/)
    => themes included / logs IGNORED（多段の否定＋後続除外も後勝ちで機能）
  ```

  walkDir レベルでは `core/indexing/walkDir.vitest.ts` に 3 テストを追加して実証（20 passed, 1 skipped）:
  「.continueignore の ! が .gitignore 除外を打ち消す」「除外残り親配下は再包含不可」「除外ディレクトリ自体の否定で再包含＋後続行で部分再除外」。

- `grep_search` 想定コマンド（`core/util/grepSearch.ts` のコメント:
  `rg -i --ignore-file .continueignore --ignore-file .gitignore -C 2 --heading -m 100 -e <query> .`）で
  `.continue/themes` 固有語を検索 → 0 件。`.continueignore` を外しても 0 件（`.gitignore` が同一除外）。
- 「gitignore で除外されたフォルダを検索対象にするには grep から gitignore を外すしかないか」を
  隔離ディレクトリ（`.gitignore: secret/`）で rg 15.0.0 実測:

  ```
  素の rg --files                                      => secret 不可視（自動検出）
  .rgignore に !secret/                                => secret 再包含成功（.gitignore より .rgignore 優先）
  .ignore に !secret/                                  => 同上（成功）
  --glob 'secret/'（CLI 包含 glob 単独）                => 0 件（CLI glob は ignore 決定を上書きしない）
  --glob '!secret/' --glob 'secret/'（後勝ち実験）       => 0 件（CLI glob 間の順序でも救済不可）
  --ignore-file .gitignore --glob '!{secret/,...}' --glob 'secret/'（案 C の素朴形） => 0 件
  --no-ignore                                          => secret 検索可能
  --no-ignore --glob '!{secret/,node_modules/,dist/}'  => glob 側の除外は有効（既定のみ除外の再構成が可能）
  内容検索: --ignore-file .gitignore + .rgignore(!secret/) で "found-a" => ヒット
  ```

- 「gitignore を既定 ignore（grep の ignore 入力）から外せばいいでは」という案を
  実リポジトリ（対象 `.continue/themes/*`、`**/protocol.js`）で rg 実測:

  ```
  G1 現状ツール相当                                      => 0 件
  G2 --ignore-file .gitignore を削除                     => 0 件（自動検出されるためフラグ除去は無効）
  G3 --no-ignore + 既定 glob 維持                        => 0 件（glob の壁が別）
  G4b --no-ignore --hidden + 既定 glob から .continue/ 除去 => ヒット
  I1/I2 .rgignore 無し（--hidden 有り、包含 glob 付き）     => 0 件
  I3/I4 .rgignore(!.continue/themes/) + 包含 glob + --hidden => ヒット（CLI 既定 glob 維持でも貫通）
  J1  実ツール再現（--hidden 無し）+ .rgignore             => 0 件（hidden の壁）
  J2/J3 node_modules + .rgignore(!node_modules/)          => 0 件（包含 glob にディレクトリ接頭辞が無い）
  ```

- 「`--ignore-file .continueignore --hidden` を渡せばいいでは」案を実測:

  ```
  K1 現状 + --hidden（continueignore は既に渡っている）      => 0 件
  K2 --ignore-file の順序入れ替え（gitignore 先）          => 0 件
  K3 --ignore-file .continueignore のみ（自動検出のみ）    => 0 件
    ⇒ rg では --ignore-file の ! 行は自動検出 .gitignore に勝てない（索引経路と逆）
  M1 --no-ignore --hidden --ignore-file merged + 包含 glob => ヒット
  M2 同上 node_modules（!node_modules 再包含）              => ヒット
  M3 同上で全リポジトリ内容検索                            => 2 分タイムアウト（node_modules 再包含のコスト爆発）
  N2 同上、ASCII 語・内容検索（包含 glob 無し、.continue 限定） => ヒット
  N3 日本語・ignore 無しでも 0 件                        ⇒ pwsh 経由の日本語クエリはエンコーディングで壊れる（実測の交絡）
  O1 grep_search 相当 + --hidden + .rgignore + 既定 glob 維持（検索パス=.continue 指定） => ヒット
    ⇒ 検索パス（walk root）に指定したディレクトリ自体は hidden/glob/ignore の pruning 対象にならない
  P1/P2 cwd=.continue/themes から実ツール同一フラグ          => ヒット（.continueignore/.gitignore 不在は警告のみで継続）
  P3 仓库根から同一 glob                                    => 0 件（対照）
  Q1 仓库根からの内容検索: --hidden + .rgignore(!.continue/themes/) + 既定 glob 維持 => ヒット
  Q2 同上 glob 検索                                        => ヒット
    ⇒ .rgignore 否定 + --hidden は仓库根起点でも内容/glob 両検索で CLI 既定 glob の壁を貫通できる
    （--hidden で .git 内容も検索対象になるが、実 defaultIgnoresGlob は .git/ を含むため実ツールでは除外される）
  ```

- 案 D（「Continue の除外は `.continueignore` に書く」仕様。ツール検索は `.gitignore` を読まない）を実測:

  ```
  R3/R5 現状 2,033 件 → 案D 142,453 件（+140,420 件。node_modules 大量漏れ）
  T1 --no-ignore --glob '!node_modules/'（単純形）           => 3,391 件（除外成功）
  T4 --no-ignore --glob '!{node_modules/,dist/}'（実 form）  => 135,456 件（node_modules 漏れ）
  T5 同 T4 + .gitignore 自動検出                             => 2,033 件（gitignore が隠蔽）
  U1 --glob '!node_modules/' --glob '!dist/'（個別指定）     => 2,615 件（全除外）
  U2 --glob '!{node_modules,dist}'（スラッシュ無しブレース）   => 2,615 件（全除外）
  U3 U1 + --hidden + !.git/                                 => 3,105 件（pruning 正常）
  ```

- 案 D 完全版（索引も検索も .gitignore を読まない仕様）のノイズ実測:

  ```
  V1 現行索引近似（既定+.gitignore、hidden 見込む） => 2,075 件
  V2 案D 索引近似（既定のみ）                       => 2,078 件
  V3 増分は e2e.log x2、.eslintcache の 3 件のみ（*.log は実既定に含まれるため実増分はさらに小さい）
    ⇒ 本リポジトリでは .gitignore と既定 ignore の重複が大部分で、増分はほぼゼロ
  ```

## このテーマで分かった情報

- **索引経路の挙動**: `ignore` パッケージによる gitignore 意味論に基づいた判定が行われる。`core/indexing/ignore.ts` の `gitIgArrayFromFile` はコメント行と空行を除去するのみであり、否定行（`!`）はそのまま判定ロジックに渡される。
- **索引経路の既存テスト**:
  - `core/indexing/walkDir.vitest.ts` の 「should handle negation patterns in gitignore」テストで否定行が検証されている。
  - `core/indexing/shouldIgnore.vitest.ts` の override テストでは、`.gitignore: override-file.txt` と `.continueignore: !override-file.txt` の組み合わせで `shouldIgnore` が `false`（包含）を返すことが確認できる。ただし、テスト名が "should return true ..." となっており、期待値（false）と名称に不整合がある。
- **ripgrep の制限**: ripgrep では CLI の glob 引数が ignore ファイルより優先され、かつ除外済みディレクトリへの再進入を禁止しているため、否定行による救済が構造的に不可能である。`defaultIgnoresGlob` が CLI の `--glob` として渡されている限り、`.continueignore` に `!node_modules` と記述しても `file_glob_search` では効果がない。
- **リモート経路の挙動**: VS Code の `findFiles` API の glob は否定表現をサポートしていないため、否定行（`!`）を事前に破棄して除外 glob 集合へ混入させない現在の実装が正解である。
- **二重除外の構造**: `node_modules` は `.gitignore` (`**/node_modules`) と既定 ignore の両方で除外される二重構造となっている。同様に `.continue/` 配下も `.gitignore` (`.continue/themes/` 等) と既定 ignore (`.continue/`) の二重構造である。
- **索引経路における否定行の有効性**: 索引経路では `.continueignore` の否定行で `.gitignore` の規則を打ち消すことが可能である。これは `getIgnoreContext` が 「gitignore $\rightarrow$ 既定 $\rightarrow$ local `.continueignore`」 の順で同一の ignore インスタンスに合成し、後勝ちのルールを適用するためである。ただし、以下の gitignore 意味論の制約を受ける:
  - **親ディレクトリの除外**: 除外されたディレクトリの「配下のみ」を否定行で救済することは不可（ripgrep や git 同様）。救済するには、除外パターンそのものを否定する必要がある（例: `node_modules/` には `!node_modules`、`.continue/` には `!.continue/`）。
  - **多層除外の解消**: 複数の層で除外されている場合（例: 既定の `.continue/` ＋ gitignore の `.continue/themes/`）、否定行もそれぞれの層に対して記述する必要がある（`!.continue/` と `!.continue/themes/` の両方が必要）。
  - **局所的な再除外**: local `.continueignore` 内でも後続の行が優先されるため、親を再包含した後に特定のサブディレクトリ（例: `.continue/logs/`）を再度除外することが可能である。
- **現状の設定不備**: ルートの `.continueignore` に記述されている `!.continue/themes/` 等は、既定 ignore の `.continue/` を否定していないため、索引経路においても機能していない。これを機能させるには、`!.continue/` を記述した上で、除外したいサブディレクトリを再度列挙する形式にする必要がある。
- **ripgrep の優先順位**: 実測により、優先順位は **CLI `--glob` $>$ `.rgignore` $>$ `.ignore` $>$ `--ignore-file` / 自動検出 `.gitignore`** であることが判明した。ただし、CLI glob は「絞り込み・除外」として機能し、ignore ファイル由来の除外を包含 glob で上書き（再包含）することはできない（除外済みディレクトリへ降りないため）。CLI glob 間の後勝ちルールでも救済は不可である。
- **ripgrep 経路における「3つの壁」**: 検索対象となるには、以下のすべての壁を通過する必要がある:
  1. **hidden の壁**: ツールは `--hidden` を指定しないため、`.continue` 等の隠しディレクトリは自動的に除外される。包含 glob のホワイトリストを記述してもこの壁は貫通できない（J1 実測）。解決にはコード変更（`--hidden` の追加）が必須である。
  2. **ignore ファイルの壁**: 自動検出される `.gitignore` を含む。`--ignore-file .gitignore` を指定しなくても自動検出されるため、フラグの削除は無効である（G2 実測）。`.rgignore` / `.ignore` ファイルへの否定行記述、または `--no-ignore` フラグによってのみ突破可能である。
  3. **CLI `defaultIgnoresGlob` の壁**: ignore ファイル単独では突破できないが、**包含 glob (`-g` / `--iglob`) にディレクトリパス（例: `**/.continue/themes/*`）が含まれている場合、そのプレフィックスとなるディレクトリについては CLI glob の除外設定を貫通できる**（I3/I4 実測）。一方で、`**/protocol.js` のようにディレクトリ接頭辞を持たない glob では貫通できない（J2/J3 実測）。また、包含 glob を渡さない `grep_search` ではこの貫通手段は利用できない。
- **除外設定是正の困難さ**: 単に 「`.gitignore` を grep の ignore 入力から外す」だけでは不十分である:
  - フラグ削除は自動検出により無効である。`--no-ignore` を使用すれば無効化できるが、同時に `.continueignore` / `.rgignore` の否定行も失われ、かつ CLI glob の壁が残る（G3）。
  - 逆に `DEFAULT_IGNORES` から `.continue/` を外す案も、`.gitignore` 側の `.continue/themes/` 等の自動検出が残るため、ツール検索結果は 0 件のままである。既定 ignore の変更は、索引経路やセキュリティ既定（`defaultIgnoresGlob` は `DEFAULT_IGNORES` 由来）全体へ波及するため影響範囲が広く、リスクが高い。
  - 実測で機能すると確認できた最小構成は `--hidden` + `.rgignore` 否定（`file_glob_search` 系、glob にディレクトリ接頭辞がある場合）または `--no-ignore --hidden` + glob 再構成（G4b）である。
- **ripgrep における否定行の優先順位**: ripgrep では `--ignore-file` に記述された否定行（`!`）は、自動検出される `.gitignore` の規則に勝てない（K1〜K3）。記述順序を入れ替えても同様である。これは、同一の ignore インスタンスに合成して後勝ちを適用する索引経路（`ignore` パッケージ）とは優先順位の設計が根本的に異なる。
- **コード変更なしで利用可能な回避策**: 検索時の `dirPath` を除外ディレクトリの内側に向ける（P1/P2）。walk root 自体は hidden・glob・ignore の pruning 対象にならず、親ディレクトリの `.gitignore` も読み込まれないため、検索が可能となる。
  - 例: `grep_search(q, dirPath=".continue/themes")` や `file_glob_search(pat, dirPath=...)`。
  - `--ignore-file .continueignore` が存在しない場合は ripgrep が警告を出すが、検索自体は継続される。
  - **限定（2026-12-24 実測）**: walk root にしたディレクトリの「配下」は通常の glob / ignore / hidden 評価をそのまま受ける。
    `dirPath=core/node_modules/@modelcontextprotocol/sdk` では `**/README.md` はヒットするが、既定 ignore の `dist/` 配下の
    `**/protocol.js` は 0 件。`dist` 自体を walk root へ向けるとヒットする。
    → 回避策は「検索起点（walk root）を毎回ずらす」運用であり、既定 ignore ディレクトリ配下は root に含めても救済されない。
- **案 C (合成 ignore ファイル方式)**: `--no-ignore --hidden` を指定し、`ignore` パッケージを用いて 「gitignore $\rightarrow$ 既定 $\rightarrow$ `.continueignore`」 を合成した単一の ignore ファイルを動的に生成し、`--ignore-file` で渡す（M1/M2/N2 ヒット）。
  - 合成 ignore は実行時に生成される一時ファイルであり、ユーザー設定としての `.continueignore` はそのまま維持される。
  - 階層的な `.gitignore` / `.continueignore`（`core/` 等）をパス正規化（例: `foo/` $\rightarrow$ `core/**/foo/`）して単一ファイルに集約する実装が必要。
  - これにより、ツール検索においても索引経路と同一の「後勝ち」意味論を再現できる。
  - **課題**: `!node_modules` 等をそのまま適用すると、内容検索時のコストが爆発的に増加する（M3 実測で 2 分超過）。glob 検索のみ再包含を許可するなど、経路別の制限設計が必要である。
- **案 C の軽量代替案 ( `.rgignore` 活用方式)**: `--hidden` を追加し、ワークスペース直下の `.rgignore` へ `.continueignore` の否定行をコピー（または自動生成）する（Q1/Q2 実証）。これにより、リポジトリルート起点の内容検索でも CLI 既定 glob の壁を貫通できる。
  - **課題**: リポジトリに ripgrep 専用の管理ファイルが増えること、および索引経路の設定との二重管理が発生することがデメリットとなる。
- **上流実装バグの発見 (T/U 系)**: `defaultIgnoresGlob = !{...}` のブレース内に末尾スラッシュ付き項目（`node_modules/` 等）が含まれていると、パターン全体が `}` で終わるため、ignore パーサが末尾スラッシュを「ディレクトリ専用」と解釈しなくなる。その結果、globset 上で `node_modules/` がどのパスにも一致せず、**ディレクトリ除外 glob が機能しない**（T4 実測で 135,456 件ヒット）。
  - 単純な形式（T1）や末尾スラッシュのないブレース（U2）では正常に機能する。
  - 現状は `.gitignore` の自動検出がこの不備を偶然隠蔽している状態である。
  - **是正策**: 項目ごとに個別の `--glob` を指定するか、ブレース内から末尾スラッシュを除去することで解決可能である。
- **案 D ( .gitignore をツール検索から除外する仕様) の評価**:
  - 仕様自体は着地点になり得る（経路別明文化の変種）。`.continueignore` を「追加除外のみ」という単純な規約に統一し、否定行を廃止する方向である。
  - **必要なコード変更**: `--no-ignore`（自動検出の無効化）および `--hidden`（hidden の壁の突破）の追加。また、既定 glob の `.continue/` がある限り、ルート検索で `.continue` ディレクトリが永久に除外されるため、既定 glob 側の設計判断が必要となる。
  - **ノイズ実測**: 案 D 適用時のファイル数増分は +140,420 件であったが、主因は上述のブレースバグによる `node_modules` の漏れである。glob 設定を是正すれば、U3 実測相当（+約 1,000 件、主に hidden 由来）まで収束する見込みである。
  - **トレードオフ**: 索引経路は `.gitignore` を読み、ツール検索は読まないという乖離を許容することになる。「検索結果に索引外のファイルがヒットする」現象を受け入れられるかが判断基準となる。
- **実測時の交絡注意**: PowerShell (pwsh) 経由で日本語クエリを渡すと、エンコーディングの問題でクエリが壊れ、結果が 0 件になる（N3 実測）。テーマ前半の「日本語 grep_search が 0 件である」という結果は、glob 経路を除き再検証が必要である。なお、実ツールは `child_process` を直接起動（`runRipgrepQuery`）しているため、この問題は発生しない。
- **ripgrep 経路で gitignore 除外フォルダを検索可能にする手段**:
  - **既定 ignore 外のフォルダ**（`.gitignore` のみで除外されている場合）: ワークスペース直下に `.rgignore` または `.ignore` ファイルを作成し、`!folder/` と記述することで再包含できる。これはコード変更不要の回避策だが、ripgrep 固有の規約であり索引経路には影響せず、ユーザー自身の ripgrep 利用環境にも影響を与える。
  - **既定 ignore 内のフォルダ**（`node_modules` や `.continue/` 等）: `defaultIgnoresGlob` が CLI の `--glob` として最優先されるため、ignore ファイルによる救済は原理的に不可能である。解決には、`--no-ignore` で全ての ignore ファイルを無効化した上で、gitignore・既定・continueignore を合成した単一の ignore ファイルを生成して渡すなどのコード変更（案 C の変種）が必須となる。`--no-ignore --glob '!{...}'` の組み合わせで「既定のみ除外」を再現できることは実証済みである。

## このテーマで新しく決めたこと（ADR 化済み・2026-12-25 実装 コミット `9c3fc7662`）

### 決定 1: 検索経路の除外はセキュリティ既定のみ

「ツール検索（`grep_search` / `file_glob_search`）の除外は `defaultSearchIgnoreGlobs`
（`DEFAULT_SECURITY_IGNORE_FILETYPES` 39 項目 + `DEFAULT_SECURITY_IGNORE_DIRS` 20 項目 = 59 項目）のみとし、
索引専用の `ADDITIONAL_INDEXING_IGNORE_*` は適用しない」

- ripgrep には `--no-ignore --hidden` に加えて 59 項目を**個別の `--glob '!<pattern>'`** として渡す
  （`getFileResults` のローカル分岐・`getSearchResults` の両方）。
- `core/util/grepSearch.ts` の想定コマンドコメントも同形へ更新。
- 索引経路（`walkDir` / `shouldIgnore`）は従来どおり「既定 ignore 全体（147 項目）+ `.gitignore` + `.continueignore`」。
- 着地は**経路別の明文化**であり、統一ではない。
  - 索引: `.gitignore` と `.continueignore` が効く（既定 ignore 全体が効く）
  - 検索: `.gitignore` / `.continueignore` は無効。セキュリティ既定 glob だけが効く
  - リモート経路（`findFiles`）: VS Code が `.gitignore` を自動適用するため、この経路だけ `.gitignore` が残る。
    exclude にはセキュリティ既定のみ渡し、`!` 否定行は VS Code glob 非対応のため扱わない。
- 結果として「検索対象 ⊇ 索引対象」が仕様になった。`dist/` `out/` `build/` `node_modules/` `.continue/` `*.log` は
  索引されないが検索では引える。機密（`*.env` / `config.yaml` / `keys/` / `secrets/` 等）は検索でも除外を維持する。

### 決定 2: 本リポジトリから `.continueignore` を削除（4 箇所）

ルート / `core/` / `gui/` / `extensions/vscode/` の `.continueignore` を削除した。

- 「検索で `node_modules` を引きたい」目的の `!node_modules` は、検索経路から ignore ファイルが外れたため用済み。
- 索引で `node_modules` / `out` を再包含する必要性もない（索引不要なフォルダである）。
- `!.continue/*` 群は既定 ignore の `.continue/` を否定していないため、索引経路でも機能していなかった
  （walkDir テストで実証済み）。索引で `.continue/` 配下は不要という判断と整合させる。
- 索引経路の `!` 意味論（後勝ち・親除外の制約）はコードとして生き残っており、
  `walkDir.vitest.ts` の 3 テストと `shouldIgnore.vitest.ts` の override テストで固定している。

### 決定 3: ripgrep の glob は個別指定（上流バグの是正）

`defaultIgnoresGlob = !{...,node_modules/,...}` のブレース内末尾スラッシュにより、
ripgrep の globset がディレクトリ除外を無効化していた（実測 T4 で 135,456 件漏れ）。
項目ごとに個別の `--glob` へ展開する形へ置き換え、`ignore.vitest.ts` で回帰テスト化した。

### 実測コスト（2026-12-25・本リポジトリ）

```
--files（現行相当: 既定 glob 全適用 + gitignore 自動検出）      2,027 件
--no-ignore --hidden（glob なし）                              143,602 件
--no-ignore --hidden + セキュリティ既定 59 glob                136,159 件
  59 項目のうち実効は private/ 7,420 件のみ（node_modules 配下）
--no-ignore --hidden + 59 glob + !.git/                        131,601 件
--no-ignore --hidden + 59 glob + !.git/ + !node_modules/         3,948 件
内容検索 -e getFileResults -m 100                              9.9 秒（59 glob）/ 12.5 秒（+.git+node_modules）
glob 検索  -g **/protocol.js                                   17.9 秒（node_modules 配下を走査して 4 件）
glob 検索  -g **/config.yaml                                     0 件（セキュリティ既定で除外を維持）
glob 検索  -g **/e2e.log                                         2 件（索引されないログが検索で引える）
```

### 収束候補（未決定）

検索除外へ `!.git/` と `!node_modules/` の 2 項目だけを戻すと 3,948 件まで収束する。
ただし `node_modules` を除外すると決定 1 の副目的（`core/node_modules/@modelcontextprotocol/sdk/dist/cjs/shared/protocol.js`
のような依存ソースを glob 検索で引く）は dirPath 回避（walk root 指定）が必要になる。

### 案 D 完全版の実装可能性（検証済み・未決定）

「索引およびツール検索の両経路において `.gitignore` を参照せず、除外設定は `.continueignore` に集約する（追加除外のみとし、否定行は廃止する）」

- **索引経路への影響**: 実装の要所は `core/indexing/walkDir.ts` の `getIgnoreContext` 関数である。`shouldIgnore` はこの関数を再利用しているため、`.gitignore` の読み込み分岐を削除するだけで、索引とツール検索の両経路に適用される。
- **ツール検索への影響**: `--no-ignore --hidden` フラグを付与し、`--ignore-file .continueignore` を指定する。あわせて既定 glob のブレースバグを是正する。`core/util/grepSearch.ts` のフォールバック実装についても同様の修正を行う。
- **必要な検証と修正**:
  - **テストの改稿**: `core/indexing/walkDir.vitest.ts` の `.gitignore` 関連テスト群、および `shouldIgnore` の override テストの修正が必要である。
  - **設定の整理**: リポジトリ内の `.continueignore` から否定行（`!`）を削除し、関連ナレッジ（2026-12-18）を書き換える。
- **影響範囲の評価**: 本リポジトリにおける索引ノイズの増加は 3 件（V 系実測）に留まる。ただし、一般のリポジトリにおいては、これまで `.gitignore` で除外していた生成物や秘密鍵パスなどを、ユーザーが `.continueignore` で管理する責任を負うことになる。
- **制約事項**: リモート経路（`findFiles` API）は VS Code 側で `.gitignore` が処理されるため、この仕様から完全に外れることは困難である。結果として、一部の経路においてのみ `.gitignore` が効くという「経路別明文化」の状態が残る可能性がある。

### 決定 4: 内容検索の出力を `-l` のファイル一覧へ軽量化する（2026-12-26 実装 コミット `90ccca043`）

`grep_search` と `search` context provider の検索結果が重いため、ripgrep の `-C 2 --heading` をやめ、
`-l` で一致ファイルパスだけを返す方針へ変更した。

- `extensions/vscode/src/VsCodeIde.ts` の `getSearchResults` は `-l` を使う。
  - `-C`, `2`, `--heading` は削除。
  - 出力は 1 行 1 ファイルパス。
  - `maxResults` は行単位で切り詰める。
  - `./...` と `.\...` で始まる行だけを抽出し、重複を除いて上限まで返す。
- `core/util/grepSearch.ts` の `formatGrepSearchResults` はファイル一覧向けに簡素化した。
  - 非パス行、`--` 区切り、一致なしメッセージは無視する。
  - 重複パスは除外し、`numResults` は重複後のファイル数。
- `core/tools/implementations/grepSearch.ts` の `splitByFile` は、本文スニペットではなく
  ファイルパス項目を返す形へ修正した。Windows 形式のパスは `/` へ正規化する。
- テスト更新:
  - `core/util/grepSearch.vitest.ts` を `-l` 前提へ刷新。
  - `core/tools/implementations/grepSearch.vitest.ts` にファイル一覧出力と `splitByFile` の回帰テストを追加。
  - 2026-12-26 に `grepSearch` / `grepSearchImpl` 関連テスト 16 件、lint、tsc、Prettier を確認済み。

### 軽量化による副作用

- 検索結果はファイルパス一覧になるため、LLM は一致箇所を直接読むのではなく
  `read_file_range` / `read_grep_file` で中身を取得する必要がある。
- 検索コスト自体は減るが、`getSearchResults` は依然としてセキュリティ既定 glob だけしか除外しない。
  つまり `.continue/themes/**` などの索引外ファイルは、検索クエリに一致すればファイルパスとして返る。
- テーマファイルのパス名すら検索結果へ出したくない場合は、決定 1 のセキュリティ既定 glob を変更するか、
  検索側固有の除外を追加する設計変更が必要となる。

### 決定 5: grep_search の実行を安全策で高速化する（2026-12-26 実装 コミット `eb0b5d4b1`）

決定 1 の「検索は索引より広い」方針を維持したまま、設計意図を損なわない 4 措置で実行時間を短縮した。
`extensions/vscode/src/VsCodeIde.ts` の `getSearchResults` / `runRipgrepQuery`、`core/util/regexValidator.ts` を変更。

- **VCS ストアの除外**: 検索 glob へ `--glob '!.git/' '!.hg/' '!.svn/'` を追加。
  「収束候補」のうち `!.git/` 相当を正式採用した（object ストアは検索価値がなく最大のツリー）。
  `node_modules/` は決定 1 の副目的（依存ソースの glob 検索）を優先し、除外しないままとする。
- **総一致数での早期停止**: ripgrep には総件数の上限フラグが存在しない。`-l` は 1 一致 = 1 行である性質を使い、
  `maxResults` 行に到達した時点で `child_process` を kill する（`runRipgrepQuery` の `killAfterLines` 引数）。
  従来渡していた `-m` は `-l` 併用でファイル単位の上限にしかならず総数を抑えていなかったため除去した。
- **複数ルート並列化**: 複数ワークスペースの走査を逐次 `for … await` → `Promise.all` へ変更。
- **純リテラルの高速化**: 正規表現メタ文字を一切含まないクエリ（`isLiteralQuery`）では `--fixed-strings` を付け、
  ripgrep の高速リテラルマッチャを使う（リテラルは regex と一致結果が同一）。

検証: 拡張 `tsc --noEmit` pass、`core` の grepSearch(16) / regexValidator(45) テスト pass、eslint pass。
