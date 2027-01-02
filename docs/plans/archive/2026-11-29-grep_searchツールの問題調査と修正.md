---
name: grep_searchツールの問題調査と修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# grep_searchツールの問題調査と修正

## テーマの目的

`grep_search` ツールの誤解を招くエラー・機能しない dirPath・握り潰される警告を修正し、エラー時の挙動を実態に沿ったものにする。

## テーマのコンテキスト

- エージェントモードの `grep_search` は `core/tools/implementations/grepSearch.ts` → `ide.getSearchResults` → `extensions/vscode/src/VsCodeIde.ts` の `runRipgrepQuery`（ripgrep 15.0.0, `@vscode/ripgrep-win32-x64`）で実行される
- `runRipgrepQuery` は spawn の `cwd` に dirUri を渡し、検索 root は `"."`（glob 検索も同じ前提）。つまり出力の `.\` プレフィックスは cwd 依存であり、検索パスを絶対パスへ変えると `formatGrepSearchResults` / `splitGrepResultsByFile` の前提が壊れる
- `resolveInputPath`（`core/util/pathResolver.ts`）は絶対パス・チルダパスを存在確認せず URI 化する（`isWithinWorkspace` は計算されるのみ）。read/create/move 等のツールは存在しないパスを扱うため、この挙動自体は正しい

## テーマの作業計画

1. `grepSearchImpl` で dirPath の解決後に `ide.fileExists` を検証し、存在しなければ `DirectoryNotFound` に統一する
2. `runRipgrepQuery` で検索対象が実在するディレクトリかを事前検証し、ripgrep の stderr をエラーメッセージへ反映する
3. `grepSearchImpl` の exit code 2 → 「無効な正規表現」の断定を、stderr の `regex parse error` 判定へ置き換える
4. 未使用だった `prepareQueryForRipgrep` の warning を出力へ反映する
5. `core/tools/implementations/grepSearch.vitest.ts` に回帰テストを追加し、`npx vitest run` と `npm run tsc:check` で検証する

## テーマでの問題

- ワークスペース外の絶対パス／チルダパスで `spawn ...rg.exe ENOENT` となる（実体は cwd が存在しない／ディレクトリでないだけ。rg.exe は実在する）
- `dirPath` にファイルパスを渡しても同じ ENOENT
- ripgrep の exit code 2 を「無効な正規表現パターン」と断定しており、ホーム DIR 検索時の IO/権限エラーでも同じ誤表示になる
- クエリ sanitization の warning が `contextItems` へ一切 push されていなかった（デッドコード）
- 未確定: ワークスペース外の存在する large DIR（`D:/Documents`）で「ツール出力なし」。大きな DIR 検索は端末側でもハングするため追試は避ける

## 問題に対し試行したこと

1. `grepSearchImpl` の dirPath 解決後に `ide.fileExists(resolved.uri)` を検証し、存在しなければ既存の `DirectoryNotFound` 文言へ統一（`resolveInputPath` は存在しないパスを返してよい契約なので変更しない）
2. `runRipgrepQuery` を `async` にし、spawn 前に `fs.existsSync` + `statSync().isDirectory()` で検証。失敗時は「dirPath は存在するディレクトリである必要があります: <path>」
3. `runRipgrepQuery` で stderr を蓄積し、0/1 以外の終了コードでは `stderr.trim() || "Process exited with code N"` を reject するよう変更
4. 「無効な正規表現」判定を `"Process exited with code 2"` 一致から `"regex parse error"` 一致へ変更（rg.exe が stderr へ `rg: regex parse error:` を出し exit=2 を実測）
5. 未使用の `warnings` 配列を廃し、`queryWarning` を ContextItem として不一致時・結果あり時両方に返すようにした
6. `core/tools/implementations/grepSearch.vitest.ts` に 4 テスト追加（存在しない絶対/チルダ dirPath、regex parse error、IO エラーの非誤認、クエリ警告の伝播）。計 7 件成功。`util/grepSearch.vitest.ts` 9 件・`util/regexValidator.vitest.ts` 43 件も成功

## テーマでの落とし穴: 保存が後延ばしになりディスクが旧内容だった

- `core/tools/implementations/grepSearch.ts` への multi_edit は「編集に成功しました」と返し、`read_file` / `get_errors` も新内容を返したが、少しの間ディスクは旧内容のままだった（LastWriteTime 変化なし）
- **原因: VS Code 拡張側のリンター（保存時実行）が保存を後延ばしにするため**。編集ツールの失敗ではなく、単に書き出しが遅れていただけ
- そのため vitest が旧コードで走り 3 テストが失敗した
- 正しい対処: 編集後は稍待ってから再確認する。端末でソースを直接書き換える回避策は不要かつ危険（リポジトリ直下へ一時ログを作るのも user 方針に反する）
- 検証は `git diff` / `git status --short`（ディスク実体）で行う。`run_terminal_command` の出力は ADR 025 のとおりツール結果へ直接返す運用で、`*>` でログファイルへ逃がす手当ては不要だった（実際 `logs/grep-fix-test.log` を作ってしまい削除した）

## このテーマで分かった情報

- ripgrep の exit code は 0=一致あり / 1=一致なし / 2=エラー（正規表現だけでなく IO・権限エラーも含む）
- `--ignore-file .continueignore --ignore-file .gitignore` はファイルが無くても rg 15 ではエラーにならない（`core/util` で実測）
- クエリ先頭が `-` でも `-e` で渡しているためフラグ誤解釈は起きない（`--files-with-matches` で実測）
- 検索は `-i` で大小文字無視、`-m 100`（1ファイルあたり）、7500文字＋100件で切り詰め

## このテーマで新しく決めたこと

- 検索対象 DIR の存在検証は `resolveInputPath` ではなく、ツール実装（`grepSearchImpl`）と IDE 実装（`runRipgrepQuery`）の層で行う
- ripgrep の失敗理由は必ず stderr を伝播させ、終了コードのみから理由を推定しない
- 編集後は `git diff` でディスク反映を確認する。リンターによる保存遅延を前提に、反映が見えたら待って再確認し、ソースの直接書き換えは行わない
- 端末出力を退避した一時ログをリポジトリへ作らない（ADR 025）。確認には `git status --short` などの軽量コマンドのみ使う

## 再ビルド後の実機検証結果（agent モードの grep_search）

- `dirPath: core/util/Logger.ts`（ファイル指定）→ `dirPath は存在するディレクトリである必要があります: .../Logger.ts`（拡張側の新規セクションが動作＝再ビルド反映を確認）
- `dirPath: ~/definitely-missing-xyz`（存在しないチルダパス）→ `ディレクトリ「…」を解決できませんでした`（ENOENT 消失）
- `dirPath: D:/Documents/continue/core/does-not-exist-xyz`（Workspace 内の存在しない絶対パス）→ 同上
- `query: (unclosed` → `無効な正規表現パターンのため検索に失敗しました`（stderr 判定でも維持）
- `query: getMessage()` → 結果に加え `クエリを ripgrep 向けに調整しました: Warning: Unescaped brackets or parentheses`（従来握り潰されていた警告が表示された）
- `dirPath: ~/.vscode`（ワークスペース外の存在するディレクトリ）→ `一致する項目が見つかりませんでした`（旧版では空応答だった）
- 未検証（実機）: 権限エラー等による exit 2 の非誤認。単体テスト `other ripgrep failures are not misreported as an invalid pattern` で担保

## テーマの完了した作業

- `core/tools/implementations/grepSearch.ts`: dirPath の存在検証 / `regex parse error` 判定 / クエリ警告の出力反映（デッドコード除去）
- `extensions/vscode/src/VsCodeIde.ts`: `runRipgrepQuery` を async 化し、検索対象 DIR の事前検証と stderr 伝播を追加
- `core/tools/implementations/grepSearch.vitest.ts`: 回帰テスト 4 件追加
- 実機検証は再ビルド・リロード後に完了（上記「再ビルド後の実機検証結果」参照）。実機で未確認なのは権限エラー由来 exit 2 の非誤認のみ。単体テスト `other ripgrep failures are not misreported as an invalid pattern` で担保している
