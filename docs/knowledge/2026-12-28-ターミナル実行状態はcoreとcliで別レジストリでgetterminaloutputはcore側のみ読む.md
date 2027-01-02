---
name: ターミナル実行状態はcoreのprocessTerminalStatesとCLIのBackgroundJobServiceで別レジストリ
copyright: © 2026 Schwarzemona All rights reserved.
---

# ターミナル実行状態はcoreのprocessTerminalStatesとCLIのBackgroundJobServiceで別レジストリ

## 事実

- core 側: `run_terminal_command` が待機を放棄すると `core/util/processTerminalStates.ts` へ
  `BackgroundProcessInfo { toolCallId, childProc?, output, droppedFrontBytes, completion?, startedAt, endedAt? }`
  を登録する。参照経路は `getBackgroundProcess` / `getAllBackgroundedProcessIds` /
  `getAllRunningProcessIds` / `isProcessRunning`。出力保持は
  `MAX_BACKGROUND_OUTPUT_BYTES = 8_192`、生存は `BACKGROUND_RETENTION_MS = 30分`。
  2026-12-28 に `get_terminal_output`
  （`core/tools/implementations/getTerminalOutput.ts`、`BuiltInToolNames.GetTerminalOutput`）
  が追加され、base definitions に入ったため VS Code / GUI から参照できる。
- CLI 側: `Bash`（`extensions/cli/src/tools/runTerminalCommand.ts`）は
  `services/BackgroundJobService.ts`（`BackgroundJob { id, status, command, output, exitCode, startTime, endTime }`、
  `MAX_CONCURRENT_JOBS = 5`、`MAX_OUTPUT_LINES = 1000`）と `util/backgroundSignalManager.ts` を使う。
  確認ツールは `CheckBackgroundJob`（`job_id` 必須）。
- 両者は交差しない。`get_terminal_output` は CLI の job を読めず、`CheckBackgroundJob` は
  core の background プロセスを読まない。

## 影響

- CLI に core の `get_terminal_output` を登録すると「記録が見つかりません」になるため登録しない。
  CLI で背景ジョブを確認させるなら `CheckBackgroundJob` のまま使う。
- CLI の Bash を core 経由へ寄せる（`runTerminalCommandImpl` + `processTerminalStates` を共有する）
  には、TUI への partial output 配信・hooks・`emitBashToolStarted/Ended` の組み替えが必要で、
  job レジストリ統合は別テーマとして扱う。
- テストで foreground 実行を登録した場合、`clearAllBackgroundProcesses()` は foreground を消さない。
  `getAllRunningProcessIds()` + `removeRunningProcess(id)` で個別にクリアする
  （`core/tools/implementations/getTerminalOutput.vitest.ts` の `afterEach` 参照）。
