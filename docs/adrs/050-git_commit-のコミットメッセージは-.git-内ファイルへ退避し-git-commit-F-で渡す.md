# ADR 050: git_commit のコミットメッセージは .git 内ファイルへ退避し git commit -F で渡す

## 状態

受理済み(2026-12-07)

## 背景

`git_commit` ツールは当初 `git commit -m <message>` でメッセージをシェル引数として渡していた。git 実行は `ide.subprocess(command: string, cwd?)`（shell 経由の文字列コマンド）であり、`core/tools/implementations/git.ts` の `quoteGitArg` は注入防止のため**あらゆる引数から改行を拒否**する。cmd.exe では引用符内でも改行がコマンド区切りとして扱われるため、これは回避不能な制約である。

結果として、本 fork のコミットメッセージ規約（1行目=概要、空行、本文は40字以内の箇条書き）が `git_commit` では記述できなかった。実際の運用で最初のコミット作成時に `gitの引数に改行は使用できません` が返り、回避策として `run_terminal_command` + 一時ファイル + `git commit -F` を使うことになった（実証 2026-12-07）。

`quoteGitArg` の改行拒否自体は ref・path 指定の安全性に必要で外せない。

## 決定

- コミットメッセージは**シェル引数にしない**。`commitWithMessageFile()`（`core/tools/implementations/git.ts`）が `git rev-parse --absolute-git-dir` で `.git` を解決し、`.git/CONTINUE_COMMIT_MSG` へ `ide.writeFile` → `git commit -F <file>` → finally で `ide.removeFile` する
- `normalizeCommitMessage()` で CRLF→LF 正規化、空メッセージ拒否、改行**以外**の制御文字は拒否する
- ref・path などの引数に対する `quoteGitArg` の改行拒否はそのまま維持する
- メッセージの複数行化に合わせて definition の `message` description と `exampleArgs` に複数行例を反映する
- 「`-m` を複数回渡して段落化する」案は採用しない（git が段落間に空行を入れ、本文の箇条書き整形が壊れるため）

## 影響

- プラス: 日本語・`"`・`&`・`|`・`$()`・バッククォートを含む複数行メッセージが意図通りに送信される。実リポジトリの統合テストで `git log -1 --pretty=format:%B` が完全一致することを検証
- プラス: 一時ファイルを `.git` 内へ置くため作業ツリーも `git status` も汚れない。`.gitignore` の変更も不要
- プラス: メッセージがシェルコマンド文字列へ一切現れないことを単体テストで担保できる（`gitTestMocks.ts` の writeFile/removeFile モックで検証）
- マイナス: 書き込みに `ide.writeFile` / `ide.removeFile` が必要（IDE 実装側の依存が増える）。後片付けに失敗すると `.git/CONTINUE_COMMIT_MSG` が残る（次回上書きされ、git の状態には影響しない）
- 副作用: `git commit -F` の既定のクリーンアップは空白文字の除去であり、コメントアウト（`#` 行）は除去されない。コミットメッセージに `#` から始まる行を含めるとそのまま本文へ残る
- 関連: `.continue/knowledge/2026-12-07-git実行はide-subprocessで引用符とグローバル引数を統一する.md`、`.continue/themes/archive/2026-12-07-ツール追加.md`
