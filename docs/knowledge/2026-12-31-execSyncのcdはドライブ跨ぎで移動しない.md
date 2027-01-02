---
name: execSyncのcdはドライブ跨ぎで移動しない
copyright: © 2026 Schwarzemona All rights reserved.
---

# execSyncのcdはドライブ跨ぎで移動しない

## 事象

Windows の `execSync` は既定で `cmd.exe /c` 経由で実行される。このとき

```
cd <一時ディレクトリ>\someDir && git init && git add -A && git commit -m "..."
```

というコマンドは、プロセスの cwd が **別ドライブ（例 C:）** の場合、`cd` がドライブを切り替えないため移動に失敗する。

- `cd /d <path>` を使えば移動できる
- 引用符の有無、スラッシュ方向（`\` / `/`）は影響しない

## 罠: cd 失敗でも `&&` が続く

cmd.exe は内部コマンド `cd` の失敗を `&&` に伝搬させない。

| 条件                         | 結果                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------- |
| 移動先が存在するが別ドライブ | cd は失敗するが **exit code は 0 のまま後続が実行される**（cwd は元のまま）     |
| 移動先が存在しない           | `The system cannot find the path specified.` で exit code 1、後続は実行されない |

そのため「別ドライブへの cd + git 一連処理」は、**意図しない元の cwd で git が実行される**。

## 実害（core の CodebaseIndexer テスト）

`core/indexing/CodebaseIndexer.vitest.ts` の `cd ${TEST_DIR_PATH} && git ...` が、`TEST_DIR_PATH`（`<一時ディレクトリ>\...`）へ移動できず `core` で git を実行していた。

1. `git init` が **`core/.git` を新規作成**（メインのリポジトリとは別の入れ子リポジトリ）
2. `git add -A && git commit` は core のツリーに対して走る
3. 初回実行は `git init` 直後で変更があるため偶然成功し、2回目以降は「nothing to commit」で exit 1 → テスト失敗
4. 失敗の表示は `Error: Command failed: ...` + stderr の断片（`Reset branch 'main'` 等）だけで、原因が分かりにくい

## 対処

`execSync` の `cwd` オプションで明示的に作業ディレクトリを指定する。

```ts
execSync("git init -b main", { cwd: TEST_DIR_PATH });
execSync("git add -A", { cwd: TEST_DIR_PATH });
execSync('git commit -m "First commit"', { cwd: TEST_DIR_PATH });
```

`git init -b main` を使えば `git checkout -B main` も不要になる。

## 調査・復旧の手順

1. 失敗コマンドを `node -e` / `.cjs` スクリプトで単独再現し、`cd <path> && cd`（cmd の `cd` 単独は cwd 表示）で実際の cwd を確認する
2. 入れ子リポジトリの作成の有無を `git --git-dir=<path>/.git log` で確認する
3. 不要になった `.git` は `Remove-Item -Recurse -Force` で削除する
4. テスト用一時ディレクトリ（`<一時ディレクトリ>\testWorkspaceDir-*`）の残骸も掃除する

## 注意

- デバッグ用にテストファイルを一時的へ作成すると、`vitest` の実行そのものが git ツリーに影響を与えることがある（今回の再現スクリプトが誤って入れ子リポジトリへコミットした）。デバッグ用ファイルは `*.vitest.ts` 以外の名前にするか、即削除する
- `core/test/testDir.ts` と `core/test/vitest.setup.ts` は `VITEST_POOL_ID` でワーカー毎に一時ディレクトリ / `CONTINUE_GLOBAL_DIR` を分離しているため、ファイル単位並列実行自体は安全
