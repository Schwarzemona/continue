# ChildProcess の close は kill で code が null・Windows では killed で中止を見る

2026-11-29 時点、`core/tools/implementations/runTerminalCommand.ts` と `core/util/processTerminalStates.ts`。Windows 10 / pwsh 7.5.4 / Node（core 実行系）での実測。ADR 027、テーマ `run_terminal_commandのタイムアウト処理の確認.md`。

## 事実

- `childProc.on("close", (code, signal) => ...)` において、**kill 由来の終了では `code === null` / `signal = "SIGTERM"`** になる（`spawn pwsh` → 1 秒後 `kill("SIGTERM")` で `close code=null signal=SIGTERM` を実測）。通常の非ゼロ終了では `code` に値が入り `signal` は null
- したがって `if (!code || code === 0)` 形式の成功判定は **kill を成功として包含する**。これが「タイムアウトしたのに `Status: 実行完了`」の真因だった
- Windows の `ChildProcess.kill()` は TerminateProcess 相当で、**kill 後も非ゼロの終了コードが返る**（`code === null` にならない）。中止を検出するには `childProc.killed` を見る必要がある。ただし `killed` は「kill を呼んだか」だけを意味し、終了の確定は `close` / `exit` で行う
- `close` の終了コードだけでは「タイムアウト」「ユーザー中止」「単なる非ゼロ終了」を区別できない。停止系は呼び出し側でフラグ（`timedOut` 等）を持って記録するしかない
- shell プロセスだけを kill しても、その shell が起動した**孫プロセスは生存する**（pwsh 経由で起動した pwsh が 12 秒後にファイルを作成、`Test-Path` = True を実測）。Windows では `taskkill /PID <pid> /T /F` でツリー停止が必要
- ただし **taskkill は kill より先に発行する**。kill 先行で親を止めると taskkill はプロセスツリーを列挙できず `exit 128`、孫が生存した。taskkill 先行では `exit 0` で孫も停止した（`pwsh -File probe-parent.ps1` → 内含 `pwsh -File probe-grand.ps1`、2 秒後に停止する構成で実測）
- taskkill が競合に勝つと、その後の `childProc.kill()` は false を返し `killed` は立たない。`close` は `code=1 / signal=null / killed=false` となるため、**中止意図は自前で記録**する（WeakSet に保存し `isStopRequested(childProc)` で参照）
- POSIX では `detached: true` ＋負の PID kill が定石だが、本リポジトリの非 streaming 経路は `waitForCompletion` が false のときのみ detached。upstream はプロセスグループ停止を行わない

## 手順パターン

1. 終了処理は `close(code, signal)` の引数を受け取り、**単一の判定関数**（`getCompletionStatus`）で status を決める。優先順は `停止理由フラグ` → `code === null` → `killed` → `code === 0` → 非ゼロ失敗
2. kill が必要な箇所（タイムアウト、GUI の停止ボタン）は `killProcessTree(childProc, signal)` を使う。win32 では **taskkill を先に spawn し、その後で** `childProc.kill(signal)` を呼ぶ（kill を置き換えないのも、kill 先行にしないのも両方に理由がある）。taskkill の spawn 失敗で停止処理が落ちないよう `once("error", ...)` を付け、中止意図は WeakSet へ記録する
3. `processTerminalStates.ts` のように `const { process } = processInfo;` でグローバルを shadow するコードでは、`process.platform` を参照したい関数へ**既定引数として platform を渡す**設計にする（shadow された `process` を参照しない）
4. テストで kill を扱う際、`mockChildProc.pid` を設定しないと win32 の taskkill 分岐が走らない。spawn をモックしているテスト（`vi.mock("node:child_process")`）では taskkill も同じモックへ流れる
5. jest で書かれた既存テスト（`processTerminalStates.test.ts`）は実 PID へ taskkill を発行しかねないため `jest.mock("node:child_process", () => ({ spawn: jest.fn(() => ({ once: jest.fn() })) }))` で抑える。core の jest suite は基線から `Must use import to load ES Module: node-fetch` で実行不能であり、新規テストは `.vitest.ts` で書く

## 副次知見

- `DEFAULT_TOOL_TIMEOUT_MS = 600_000`（10 分）で、SIGTERM 後 5 秒後に SIGKILL へ escalate する。timeout の待機側は spawn 直後の同期コードで登録されるため、fake timer の `runOnlyPendingTimersAsync()` で即時発火できる
- `vi.advanceTimersByTimeAsync(1)` を挟むと、await を伴う spawn 経路のプロセス登録が完了してから停止操作を試せる（同期で `killTerminalProcess` を呼ぶとまだ登録されておらず待機が解けない）
- `runTerminalCommand.vitest.ts` の `should handle errors when executing invalid commands` は OS 表示言語依存の文言（日本語 PowerShell では「用語 ... は、... 認識されません」）に依存していた。コマンド名包含で判定する方が退行しにくい
