# 端末コマンドログのファイル名は単一固定（core/tools）

2026-11-26 時点の実装事実。詳細な決定の趣旨は ADR 018。

**2026-11-29 に撤回済み**: revert コミット `68cd5669f`・`afe83808d`（ADR 025）で `.continue/logs/` への書き出し自体が消え、`TERMINAL_LOG_FILENAME` も存在しない。以下は歴史記録。

## 事実

- ログ名の定義元は `core/tools/definitions/runTerminalCommand.ts` の `export const TERMINAL_LOG_FILENAME = "run_terminal_command.log"`。説明文言の組み立て（`LOG_LOCATION`）と実装（`core/tools/implementations/runTerminalCommand.ts`）がこの定数を使う
- ツールスキーマに `logFilename` は無い。モデルが `logFilename` を渡しても無視され、必ず `.continue/logs/run_terminal_command.log` へ書かれる
- `createTerminalLog(cwd, logFilename)` は空ファイル作成後に `fs.appendFileSync` する。そのため固定名でも実行のたびに `fs.writeFileSync(fsPath, "")` で切り詰められ、最新1コマ分が残る（追記ではない）
- `createTerminalLog` の `logFilename` 引数は温存している。空文字なら `TERMINAL_LOG_FILENAME`、`.log` 補記、絶対パスと `..` は `ContinueError(PathResolutionFailed)` で拒否。指定名を復活させるには definitions の `parameters` へ string を戻し、実装で `args.logFilename` を渡す
- ログ書き込みはベストエフォート。`fs.existsSync(cwd)` 偽、または mkdir/write の失敗（書き込み権限の無いフォールバック先）では `undefined` を返し、ANSI strip とコマンド実行は継続する
- 実行中のログ削除後も `append` は try/catch で握り、コマンド実行は継続する。変更前は try/catch の無い `appendFileSync` で、テストの afterAll が tempDir を削除した後に遅延した子プロセスが追記して vitest の unhandled ENOENT（3件）を起こしていた。shell の起動・完了が遅い環境で顕在化しやすい

## 使い方

- 実行結果の `content` に「ログ: .continue/logs/run_terminal_command.log」、`uri` に絶対 file URI が入る。内容を読むなら `read_file` / `read_file_range`
- 次コマンドを実行すると前のログは消える。見たい出力は同じターン内に読む。バックグラウンド実行中のログも次コマンドで切り詰められる
- テストは単一ログ基準。メインの実 spawn 系 `runTerminalCommand.vitest.ts` では `terminalLogPath()` = `<workspaceDir>/.continue/logs/TERMINAL_LOG_FILENAME` で読み、`fs.readdirSync(...logs)` が `[TERMINAL_LOG_FILENAME]` だけであることを検証している（agent が渡した `hallucinated.log` にもファイルを作らない）。mock/fake timers 系 `runTerminalCommand.timeout.vitest.ts` の `logPath()` も同定数
