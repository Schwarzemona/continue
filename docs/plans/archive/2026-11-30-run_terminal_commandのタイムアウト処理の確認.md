---
name: run_terminal_commandのタイムアウト処理の確認
copyright: © 2026 Schwarzemona All rights reserved.
---

# run_terminal_commandのタイムアウト処理の確認

## テーマの目的

`run_terminal_command` のタイムアウト処理に問題がないか検証する。特に「タイムアウトしたのに `Status: 実行完了` と返る」など、実行状態と返却文言が食い違う挙動の有無を特定する。

## テーマのコンテキスト

- 本セッションで `cd core; npm run tsc:check` を実行した際、ツールは `[タイムアウト: 10分経過しました]` と `[Status: 実行完了]` の**両方**を返した。tsc は続けて走っており、10分では完了していない
- 実装は `core/tools/implementations/runTerminalCommand.ts`。ADR 025 で端末ログ外部化は取り下げられ、完走時の stdout/stderr 全量と実行中の partial 出力を `ContextItem.content` で返す設計に戻っている
- 関連する既存知識: `2026-11-27-execa10のSubprocessはEventEmitterではない.md`、`2026-11-25-端末ログ外部化とバックグラウンド化時の受け継ぎの仕組み.md`、ADR 017・018・025
- ワークリングツリーにはユーザーの既存変更がある（`core/tools/definitions/runTerminalCommand.ts` など）。それを踏まえて現状のコードを読む

## テーマの作業計画

1. `runTerminalCommand.ts` と `core/tools/definitions/runTerminalCommand.ts` を読み、タイムアウト・完了判定・partial 出力のフローを把握する（完了）
2. プロセス管理側（`core/util/processTerminalStates.ts` / child_process）の終了検出とタイムアウトの実装を確認する（完了）
3. 怪しい挙動を再現テスト（kill 後の close 引数、孫プロセスの生存）で切り分ける（完了）
4. 問題を修正し、`core` の既存テスト（`runTerminalCommand.vitest.ts` 等）で回帰を担保する（完了: 1・3・4 ＋ 2 のツリー停止）
5. GUI 側の status 分流を共有定数へ一元化し、`displayLines` 依存で壊れた表示テストを明示値へ寄せる（完了）

## テーマでの問題

- **ステータス判定の差し戻し回归（本題）**: 2026-11-25 テーマで直した「GUI が英語 status 文字列で判定し core の日本語 status と龃龉している」修正が、ADR 025 の revert で消えて英語判定に戻っている
  - `4ee347287`（feat(tools): write terminal output to log files）の中に `RunTerminalCommand.tsx` の日本語化修正 `/失敗|タイムアウト|停止/` と `includes("バックグラウンド")` が入っていた
  - revert `afe83808d` がその 7 行を差し戻したため、現在の `gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.tsx` は `statusMessage?.includes("failed")` / `includes("background")` のまま。core の status は `コマンドが終了コード1で失敗` / `コマンドはバックグラウンドで実行中……` なので**両方とも永久に不一致**で、wrapper が渡す statusType は実質 `completed` 固定
  - ただし `UnifiedTerminal.tsx` 側が自分で `失敗` / `バックグラウンド` を再判定しているため、失敗とバックグラウンドは見た目上生き残っている。**タイムアウトと停止だけが取り零される**（core の `コマンドタイムアウト` は完了描画になる）
- **core のタイムアウト／kill 時に「実行完了」化（真因側）**: streaming 経路の完了判定が `if (!code || code === 0)`。Node は Windows で SIGTERM kill すると `close(code=null, signal=SIGTERM)` を出す（`node -e` で実測: `close code=null signal=SIGTERM`）。`!code` が null を成功と誤認し、status が `実行完了` になる。実機でも 10 分タイムアウトの `npm run tsc:check` が `[タイムアウト: 10分経過しました]` ＋ `[Status: 実行完了]` を返した
- **プロセスツリーが死なない**: kill は shell プロセスのみ。実測で、自 killing した pwsh の子（`Start-Process` した pwsh）は生存し `%TEMP%\continue-orphan-probe.txt` を書いた。timeout 後もビルド等の孫プロセスが走り続ける
- 非 streaming 待機経路は `code === 0` 厳密判定なので、kill 時は `終了コードnullで失敗` という分かりにくい文言になる（streaming 側とは挙動が異なる）
- `runTerminalCommand.timeout.vitest.ts` は 5 件 green だが、**status を一切 assert しておらず** `content` にマーカーが入るだけを見ている。既存の status 退行を検知できない

## 問題に対し試行したこと

1. `git log --oneline -- core/tools/implementations/runTerminalCommand.ts` と `... UnifiedTerminal.tsx` で履歴を確認。`afe83808d` / `68cd5669f` の revert が両ファイルへ及んでいることを特定
2. `git show 4ee347287 -- gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.tsx` で、日本語 status 判定が日志外部化コミットに紛れていたことを特定。`git show afe83808d --stat` で revert が wrapper 7 行を戻したことを確認
3. Node 素の挙動を実測: `spawn pwsh` + 1 秒後に `kill('SIGTERM')` → `close code=null signal=SIGTERM`。これにより `!code` 誤判定がタイムアウト時の `実行完了` の原因だと確定
4. オーファン生存を実測: 外側 pwsh を `Stop-Process -Force` しても、先に起動した pwsh が 12 秒後にファイルを作成（`Test-Path` = True）。kill がツリー全体へ届いていない証拠
5. `npx vitest run tools/implementations/runTerminalCommand.vitest.ts .timeout.vitest.ts` で現状 36件中1件失敗（`should handle errors when executing invalid commands`）と timeout 5件 green を確認。timeout 側は status assertion が無いと診断

## このテーマで分かった情報

- Node の `ChildProcess.kill()` は Windows では TerminateProcess。`close` のコードはシグナル種別に依存し null になることがある（`killed` フラグも「kill を呼んだか」だけを意味する）
- status 文字列の契約は core が日本語、GUI は一部が英語という**二重の不一致**がある。GUI 内の判定箇所も wrapper と UnifiedTerminal の 2 箇所に分散しており、同一条件式を持たないと片方だけ正しくなる
- timeout の既定は `DEFAULT_TOOL_TIMEOUT_MS = 600_000`（10 分）で、GUI・ツールスキーマから変更できない
- `runTerminalCommand.timeout.vitest.ts` は `vi.runOnlyPendingTimersAsync()` で pending の 600秒タイマーを即時発火させており、120秒前提のコメントは旧名残

- Node の close で `code === null` を返すのは kill 由来。既存実装の `!code || code === 0` は kill を包含していた
- GUI の status 判定は wrapper(`RunTerminalCommand.tsx`)と本体(`UnifiedTerminal.tsx`)の 2 箇所。差し戻しで wrapper だけ英語判定へ戻り、本体は日本語判定という非対称になっていた
- `displayLines` 既定を 15→5 にしたユーザーの変更で、`UnifiedTerminal.test.tsx` の全行表示を前提とする3テストが失敗する
- 表示テキストと状態判定は分離されている。表示行は `{isRunning ? "実行中" : statusMessage}` で core の status 文言をそのまま描画し、失敗・停止の区別は `StatusIcon` の色（`failed` → `bg-error`、`completed` → `bg-success`）で示すため、画面に「失敗」という二字は出ない
- status 文言に種別を重ねるなら GUI 側の接頭辞（`失敗: …`）と core 側の文言変更（`失敗（信号 SIGTERM で停止）`）の2案があり、後者はモデルへ渡る `[Status: …]` にも影響する

## このテーマで新しく決めたこと

- status の判定は**日本語文言**を正とする。GUI 側は wrapper と UnifiedTerminal で同一の正規表現（`失敗|タイムアウト|停止` と `バックグラウンド`）を使う
- kill／タイムアウトは `コマンドが終了コード0で完了` ではなく**停止系の文言**で区別する（signal 名またはタイムアウト明記）
- Windows では kill を `taskkill /T /F` 相当のツリー停止に置き換える（shell 個体 kill では孫が残る）。実装済み: `killProcessTree` は taskkill を先に spawn し、その後に `childProc.kill(signal)` を呼ぶ（kill 先行だと taskkill が exit 128 となり孫が残る）
- 中止判定は `childProc.killed` だけでなく `isStopRequested(childProc)`（WeakSet）も用いる。Windows は kill 後も終了コードが返り、taskkill が競合に勝った場合は kill が false を返す
- 出力表示のテストはコンポーネント既定値に依存せず `displayLines` を明示して渡す（`UnifiedTerminal.test.tsx` は `EXAMPLE_OUTPUT_LINES` を使用）
- 表示テキストと色の分離は**現状維持**とする。画面には core の status 文言をそのまま出し、失敗・停止は赤い丸印で示す（`失敗: …` 接頭辞の付与、core 文言の種別化は不採用）

## 実施した修正（1・3・4）

- `core/tools/implementations/runTerminalCommand.ts` に `getCompletionStatus(code, signal, timedOut, stopped)` を追加し、完了判定を次の順へ
  - `timedOut` → status `コマンドが10分でタイムアウトして停止` / reason `タイムアウトして停止`
  - `code === null` → `コマンドが信号 SIGTERM で停止`（POSIX 系の kill 由来）
  - `stopped`（`childProc.killed || isStopRequested(childProc)`） → `コマンドが中止されて停止`（Windows は kill 後も終了コードが返るため）
  - `code === 0` → `実行完了`
  - それ以外 → `コマンドが終了コードNで失敗`
  - streaming 側は `close(code, signal)` を採用し、`waitForCompletion` の resolve とバックグラウンド完走通知（`\nバックグラウンド処理が…`）で同一判定を使用。`timedOut` は待機有無の両経路で設定
  - non-streaming 待機路も同じ判定へ統一（reject 文言が停止系になり、`コマンドが失敗しました: …` 経由でも GUI 側で failed に分流される）
- `gui/src/components/UnifiedTerminal/terminalStatus.ts`（新規）で `TERMINAL_FAILED_STATUS = /失敗|タイムアウト|停止/` と `TERMINAL_BACKGROUND_STATUS = "バックグラウンド"` を一元定義。`UnifiedTerminal.tsx` と `gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.tsx` が import
- `runTerminalCommand.vitest.ts` の `should handle errors when executing invalid commands` は、OS 表示言語依存の文言アサートをやめ、コマンド名包含で判定（日本語 PowerShell で常時失敗していた）
- テスト追加: `runTerminalCommand.timeout.vitest.ts` に4件（status を直接 assert: タイムアウト、kill による停止、non-streaming のタイムアウト、バックグラウンド完走通知）、`RunTerminalCommand.test.tsx` にパラメータ化5件（core 文言→UI statusType）
- 実行結果: core 52/52 green（`runTerminalCommand.vitest.ts` / `.timeout.vitest.ts` / `processTerminalStates.vitest.ts`）、gui は `RunTerminalCommand.test.tsx` 11/11、`UnifiedTerminal.test.tsx` 13/13 green。prettier/eslint は対象ファイルすべて通過

## 実施した修正（2: Windows のプロセスツリー停止）

- `core/util/processTerminalStates.ts` に `getTreeKillCommand(pid, platform)`（win32 のみ `taskkill /PID <pid> /T /F`）と `killProcessTree(childProc, signal)` を export
  - `killProcessTree` は停止意図を `stopRequestedProcesses`（WeakSet）へ記録し、**taskkill を先に spawn してから** `childProc.kill(signal)` を呼ぶ。taskkill 専用にしなかった理由は、既存テストが `childProc.kill` とそこから発火する `close` に依存しており、taskkill 単独ではモックの `close` が発火せず待機が解けないため
  - spawn 失敗（ENOENT 等、既に終った PID）で停止処理が落ちないよう `killer.once("error", () => {})` を付ける
- 順序の実測（`一時ディレクトリの probe-parent.ps1` が `pwsh -File probe-grand.ps1` を起動し、2 秒後に停止）
  - kill 先行: taskkill は `exit 128`、孫は `done` マーカーを書く（生存）
  - taskkill 先行: taskkill は `exit 0`、孫は `running` で止まる（停止）
  - taskkill が競合に勝つと `close code=1 signal=null killed=false` となり `childProc.kill()` は false を返す → 中止判定には WeakSet の記録が必須
- 適用箇所: `runTerminalCommand.ts` のストリーミング／非ストリーミング両タイムアウト（SIGTERM と 5 秒後の SIGKILL）、`processTerminalStates.ts` の `killTerminalProcess`
- `processTerminalStates` 内は `const { process } = processInfo;` がグローバルを shadow するため、`getTreeKillCommand` の既定引数を `process.platform` とし、shadow された `process` に依存させない実装にした
- テスト: `core/util/processTerminalStates.vitest.ts`（新規、6件）で win32 の taskkill 引数、非 win32 で spawn しない、`childProc.kill` が常に呼ばれる、**taskkill が kill より先**、`isStopRequested` の記録を検証
- `core/util/processTerminalStates.test.ts`（jest）には実 PID へ taskkill を浴びせないため `jest.mock("node:child_process")` を追加。この suite は基線から `Must use import to load ES Module: node-fetch` で実行不能（`util/uri.test.ts` でも同じ）

## 残務

- 実機確認（再ビルド＋リロード後）は完了
  - `Write-Output` → `[Status: 実行完了]`
  - `exit 5` → `[Status: コマンドが終了コード5で失敗]`（`cmd /c exit 7` は pwsh 経由で 1 になる）
  - 停止ボタン（90 秒待機）→ `[Status: コマンドが信号 SIGTERM で停止]`、出力は空。実機では `code=null / signal=SIGTERM` 経路で決着した（`中止されて停止` は taskkill が競合に勝った場合の受け皿で、UI 判定は同じ停止系）
- 10 分タイムアウトの実機確認は未実施（実機確認は任意とし、単体テストで担保）
- 空になった `logs/` は git 管理外（`git status` にも `.gitignore` にも現れない）のため物理削除だけの問題。テーマ完了時にそのまま残置した
- 実測残骸（`一時ディレクトリの probe-*.ps1`、`%TEMP%\continue-probe-*.txt` 等）は削除済み
- POSIX のプロセスグループ停止（detached ＋負 PID）は未実装

## 記録した知識・決定

- ADR 027 `027-terminal-status-three-state-and-windows-tree-kill.md`（status 3値・core 日本語文言と GUI 共有定数・kill＋taskkill 併走）
- ナレッジ `2026-11-29-childprocessのcloseはkillでcodeがnullになりwindowsはkilledで見る.md`
- ナレッジ `2026-11-30-端末卡片のstatus表示は文言でなくアイコン色で判別する.md`
