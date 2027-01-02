# git 実行は ide.subprocess で引用符とグローバル引数を統一する

2026-12-07 実測（`git_*` ツール9種実装、テーマアーカイブ `2026-12-07-ツール追加.md`）。

## 実行経路

`core/protocol/ide.ts` の `subprocess(command: string, cwd?): Promise<[stdout, stderr]>` を使う。コマンドは**文字列**で渡されるため、各引数の引用符処理は呼び出し側（core）の責任である。VS Code 側は `node:child_process.exec`（shell 経由）で、`core/util/filesystem.ts` の `FileSystemIde`（CLI・テスト用）も同じ shell 経路に揃えてある。

- 失敗時も stdout/stderr を返すだけで throw しない。成否判定は git 側の stderr を見て core の `toGitError()` が行う
- shell 経由なので `execFileSync` 形式の引数配列安全化は効かない。AGENTS.md の `windowsHide: true`（遺跡プロセス防止）と `maxBuffer` 明示は実装済み（10MB）

## 引用符（`core/tools/implementations/git.ts` の `quoteGitArg`）

- `SAFE_TOKEN = /^[A-Za-z0-9._/:@+=,-]+$/` に収まる引数は無引用で通す（パス・ref・git キーはここに収まる）
- 改行は**どの引数でも throw**（shell で引用符内に改行を持てない／cmd.exe ではコマンド区切りになる）。よってコミットメッセージは引数にできない（ADR 050）
- POSIX: `'...'` で囲み、内部 `'` は `'\''` へ。`(whoami)`・`` ` ``・`;` 等はそのままリテラル化される
- Windows: cmd.exe 前提で `"..."`。git の引数パーサ向けに `"` は `\"` へ

期待値の具体形（`git.vitest.ts` より）:

```ts
buildGitCommand(["status", "--porcelain=v1"], false);
// GIT_TERMINAL_PROMPT=0 git --no-pager -c core.quotepath=false status --porcelain=v1
buildGitCommand(["commit", "-F", "D:/repo/.git/CONTINUE_COMMIT_MSG"], true);
// set "GIT_TERMINAL_PROMPT=0" && git --no-pager -c core.quotepath=false commit -F D:/repo/.git/CONTINUE_COMMIT_MSG
```

## ハング防止のグローバル引数

`GIT_GLOBAL_ARGS = ["--no-pager", "-c", "core.quotepath=false"]` を全コマンドへ付与し、env へ `GIT_TERMINAL_PROMPT=0` を入れる（Windows は `set "GIT_TERMINAL_PROMPT=0" && ...`、POSIX は `GIT_TERMINAL_PROMPT=0 ...`）。`--no-pager` を付けないと `git log` / `git diff` がページャ待ちで無限待ちになる。認証を要求するコマンド（`git pull` / `git push`）はプロンプトが出た時点で失敗するようになり、`GIT_ERROR_HINTS` が「認証が必要です。git の操作は user が手動で行ってください」へ翻訳する。

## ref と path の妥当性

`assertValidRef()`（`REF = /^[A-Za-z0-9_@][A-Za-z0-9._/@-]*(?:[~^]\d*)?$/`）で ref 指定は shell 特殊文字を最初に通さない。パスは `toRepoRelativePath()` でリポジトリ相対化し、POSIX 区切りに正規化してから pathspec として渡す。
