# ADR 027: 端末コマンドの実行状態は core が日本語の3値で確定し、Windows の停止は kill＋taskkill の併走で行う

## 状態

受理済み（2026-11-29）。

## 背景

`run_terminal_command`（`core/tools/implementations/runTerminalCommand.ts`）の完了判定が streaming 経路で `if (!code || code === 0)` であった。Node の `ChildProcess` は kill 由来の終了で `close(code = null, signal = "SIGTERM")` を発火させる（Windows の pwsh で実測）。したがって `!code` が `null` を成功と誤認し、10 分タイムアウトした `npm run tsc:check` が `[タイムアウト: 10分経過しました]` と `[Status: 実行完了]` を**同時に**返した。非 streaming 待機経路は `code === 0` 厳密判定のため、同じ kill で `終了コードnullで失敗` という別文言になり、両経路で挙動が不一致だった。

GUI 側は status 文字列の一致で描画分流していたが、判定箇所が `gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.tsx`（wrapper）と `gui/src/components/UnifiedTerminal/UnifiedTerminal.tsx`（本体）の 2 箇所に分散していた。加えて ADR 025 の差し戻し（`afe83808d`）が、日志外部化コミット `4ee347287` に紛れていた wrapper の日本語判定 7 行を巻き戻したため、wrapper は英語判定（`includes("failed")` / `includes("background")`）に戻っていた。core の status は `コマンドが終了コード1で失敗` / `コマンドはバックグラウンドで実行中……` なので**永久に不一致**となり、wrapper の statusType は事実上 `completed` 固定。本体側が自力で `失敗` / `バックグラウンド` を再判定していたため、**タイムアウトと停止だけが取り零される**非対称な状態になっていた。

テスト面では `runTerminalCommand.timeout.vitest.ts` が content のマーカーのみを見て status を一切 assert しておらず、status 退行を検知できなかった。 さらに実測で、shell プロセスの kill では pwsh が起動した孫プロセスが生き残り `%TEMP%` へファイルを書き続けた（プロセスツリーが死なない）。

## 決定

### 1. 実行状態は core が日本語の3値で確定させる

`runTerminalCommand.ts` の `getCompletionStatus(code, signal, timedOut, stopped)` が単一の判定源となり、次の優先順で status を決める。

| 条件            | status                                 | 種別 |
| --------------- | -------------------------------------- | ---- |
| `timedOut`      | `コマンドが10分でタイムアウトして停止` | 停止 |
| `code === null` | `コマンドが信号 SIGTERM で停止`        | 停止 |
| `stopped`       | `コマンドが中止されて停止`             | 停止 |
| `code === 0`    | `実行完了`                             | 完了 |
| それ以外        | `コマンドが終了コードNで失敗`          | 失敗 |

- streaming／非 streaming の両経路、およびバックグラウンド完走通知（`\nバックグラウンド処理完了` / `\nバックグラウンド処理が…`)で同一の判定を使う。`timedOut` は待機有無の両経路で設定する
- 終了コードだけで判定しない。Windows では kill 後も非ゼロ終了コードが返るため、`code === null` に加え停止フラグで中止を検出す。`stopped` は `childProc.killed || isStopRequested(childProc)`（`isStopRequested` は `killProcessTree` が記録する WeakSet 参照）
- 既存のアサート互換を保つため、失敗時の文言（`コマンドが終了コードNで失敗`）は従来と同一文字列を維持する

### 2. GUI は core の日本語文言を共有定数で分流する

`gui/src/components/UnifiedTerminal/terminalStatus.ts`（新規）に `TERMINAL_FAILED_STATUS = /失敗|タイムアウト|停止/` と `TERMINAL_BACKGROUND_STATUS = "バックグラウンド"` を定義し、wrapper と本体の両方が import する。英文名の再導入は行わない。

- 順序は `isRunning` → failed → background を維持
- 表示テキストと状態判定は分離している。表示行は core の status 文言をそのまま描画し（`{isRunning ? "実行中" : statusMessage}`）、種別は `StatusIcon` の色（`failed` → `bg-error`、`completed` → `bg-success`）で示す。したがって「失敗」という二字は画面に出ず、赤い丸印が失敗の印となる。文言へ種別を重ねる（`失敗: …` 接頭辞や core 文言の変更）はまだ採用していない
- 共有定数は component モジュールではなく**別モジュール**へ置く。GUI テストは `vi.mock(".../UnifiedTerminal/UnifiedTerminal")` で component モジュールを差し替えるため、component 側に定義すると export が隠れて mock 側の `No ... export is defined` で全滅する

### 3. Windows の停止は kill と taskkill の併走

`core/util/processTerminalStates.ts` に `getTreeKillCommand(pid, platform)`（win32 のみ `taskkill /PID <pid> /T /F`）と `killProcessTree(childProc, signal)` を置く。`killProcessTree` は停止意図を WeakSet（`stopRequestedProcesses`）へ記録し、**taskkill を先に spawn してから** `childProc.kill(signal)` を呼ぶ。spawn 失敗は `once("error")` で握り潰し、停止処理を止めない。適用箇所は streaming／非 streaming のタイムアウト（SIGTERM と 5 秒後の SIGKILL）と `killTerminalProcess`。

順序は実測で確定させた。pwsh が `pwsh -File probe-grand.ps1` を起動した構成で、kill 先行だと親が即死して taskkill がプロセスツリーを列挙できず **exit 128、孫は生存**（marker が `done` へ更新された）。taskkill 先行では **exit 0、孫も停止**（marker は `running` のまま）した。taskkill が競合に勝つと `close` が `code=1 / signal=null / killed=false` で発火するため、中止判定には WeakSet の停止記録が必須である。

`childProc.kill()` を廃して taskkill へ置き換えない。既存テストが `childProc.kill` とそこから発火する `close` に依存しており、taskkill 単独ではモックの `close` が発火せず待機が解けないため、置き換えは mock 契約の破壊になる。

## 影響

- プラス: `[Status: 実行完了]` の偽称が消え、タイムアウト・ユーザー中止・非ゼロ終了が UI で区別される（wrapper と本体で分流が一致）。status を直接 assert した回帰テスト（core 側 status assert、GUI 側パラメータ化 5 件）で退行を検知できる。Windows で孫プロセスが残らなくなる
- マイナス: status が日本語 fixed 文言に依存する契約になる（GUI は文言変更と同時変更が必要）。Windows では kill と taskkill の二重停止になる。POSIX のプロセスグループ停止は未実装（upstream 動作を維持）
- `killProcessTree` は win32 で実プロセスへ taskkill を発行するため、`processTerminalStates.test.ts`（jest）には `jest.mock("node:child_process")` を追加した。実 PID への taskkill を防ぐためで、ツリー停止挙動自体は `processTerminalStates.vitest.ts` で検証する
- 検証: core `runTerminalCommand.vitest.ts` / `.timeout.vitest.ts` / `processTerminalStates.vitest.ts` で 52/52 green。gui `RunTerminalCommand.test.tsx` 11/11、`UnifiedTerminal.test.tsx` 13/13 green。prettier / eslint 通過。core の `tsc:check` は 10 分制限で完走不能のため `get_errors` で代替
- 実機（再ビルド＋リロード後）: `Write-Output` → `実行完了`、`exit 5` → `コマンドが終了コード5で失敗`、停止ボタン（90 秒待機）→ `コマンドが信号 SIGTERM で停止`（出力は空）。実機では `code=null / signal=SIGTERM` 経路で決着しており、`中止されて停止` は taskkill が先に親を止めた場合の受け皿である（両者とも停止系なので GUI 判定は同一）
- 関連: ADR 017・025（日志外部化とその差し戻し）、ナレッジ `2026-11-29-childprocessのcloseはkillでcodeがnullになりwindowsはkilledで見る.md`、テーマ `run_terminal_commandのタイムアウト処理の確認.md`
