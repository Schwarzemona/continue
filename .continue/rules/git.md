---
description:
  未コミットの変更を失わせる恐れがあるため、git reset --hard、git checkout -- path、git
  clean、git stash、git commit --amend
  を扱う際に適用する。作業ツリーに未コミット変更(アイコンや画像アセットを含む)が存在し得る状況、または HEAD が CI の release
  コミットである状況で特に重要。
alwaysApply: true
---

git の書き込み操作では、未コミット変更を失わせるコマンドを使ってはならない。

1. `git reset --hard`、`git checkout -- <path>`、`git restore <path>`、`git clean`、`git stash`(drop 含む) は、user の明示的な指示がなければ実行しない。実行が必要な場合は、まず `git status --porcelain` の結果を user に提示し、承認を得る。
2. `git commit --amend` は実行前に `git log -1 --format='%H %an %s'` と `git status -sb` を確認し、HEAD が自分作のコミットであることを検証する。HEAD に user の未コミット変更や CI/release コミットが含まれる場合は amend せず、通常コミットを作る。
3. 作業開始時とコミット前に `git status --porcelain` を確認し、自分の作業範囲外の変更(バイナリ・アセット含む)を検知したら触らず user へ報告する。
4. 失われた作業がある場合は、`git reflog`、`git fsck --lost-found`、`git stash list`、VS Code ローカルヒストリ(`%APPDATA%\Code\User\History`)、`.vsix`/インストール済み拡張内のコピーを探索してから、user へ結果を報告する。
