---
name: runTerminalCommandタイムアウトテストの失敗修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# runTerminalCommandタイムアウトテストの失敗修正

## テーマの目的

`core/tools/implementations/runTerminalCommand.timeout.vitest.ts` の 6 件が失敗する報告を、原因特定と修正・テスト緑化まで持ち込む。

## テーマのコンテキスト

- 失敗は全て `TestTimeoutError`（テストがハングして 10 秒超過）で、失敗 6 件は「should kill process when timeout fires (streaming)」以降の streaming + waitForCompletion テスト
- 失敗 6 件は単独実行（`-t` フィルタ）ではパスし、ファイル全体実行でのみ失敗する
- 実行環境は win32、vitest v5.1.2（`core/vitest.config.ts` の `testTimeout: 10000`）

## テーマの作業計画

1. [x] テストをバックグラウンド実行して失敗ログを取得（実行そのものがツール側 30 秒タイムアウトで切れていたため、`waitForCompletion: false` で回す）
2. [x] 単独実行で通ることからテスト間汚染を疑い、`processTerminalStates.ts` のモジュールレベル登録マップを調査
3. [x] 原因確定: 全テストが共有する `toolCallId: "test-tool-call-id"` が `waitForCompletion: false` テストの `markProcessAsBackgrounded` で background 登録されたまま残り、後続テストの `close` ハンドラが background 分岐（`resolve` を呼ばない）に入り Promise が永久に pending になる
4. [x] `getTerminalOutput.vitest.ts` と同じ方針で `afterEach` に foreground/background 登録のクリアを追加
5. [x] 当該ファイル 11/11 パス、関連 3 ファイル（runTerminalCommand.vitest.ts / getTerminalOutput.vitest.ts / processTerminalStates.vitest.ts）89/89 パス、eslint・IDE エラーなしを確認

## テーマでの問題

- テストファイルがモジュールレベルの process 登録状態を初期化しておらず、`test-tool-call-id` の background 登録がテストを跨いで漏れていた（実装バグではなくテスト分離の問題）

## 問題に対し試行したこと

- `--reporter=basic` は vitest v5 で廃止済み（startup error）→ `dot` reporter で全失敗を確認
- `run_terminal_command` の同期実行は 30 秒で自身タイムアウトするため、タイムアウト表記（`[Status: コマンドが30秒でタイムアウトして停止]`）が出たら `waitForCompletion: false` のバックグラウンド実行 + `get_terminal_output` で待つ

## このテーマで分かった情報

- `processTerminalStates.ts` の `processTerminalBackgroundStates` / `processTerminalForegroundStates` はモジュールレベル共有。テストでクリーンアップが必要で、`clearAllBackgroundProcesses()` と `getAllRunningProcessIds()`+`removeRunningProcess()` の併用が確立パターン（`getTerminalOutput.vitest.ts` が先例）
- streaming の `close` ハンドラは `isProcessBackgrounded(toolCallId)` が true だと `resolve` せず background 完了扱いで return する。本番では GUI の `moveTerminalProcessToBackground` が stream を abort して tool call を accept するため、未解決 Promise は放棄される前提の設計

## このテーマで新しく決めたこと

- （なし）
