---
name: run_terminal_commandのシェルフォールバックとバックグラウンド結果入手
copyright: © 2026 Schwarzemona All rights reserved.
---

# run_terminal_commandのシェルフォールバックとバックグラウンド結果入手

## テーマの目的

`run_terminal_command` について、次の2件を解決する。

1. Windows で `pwsh.exe` が存在しない環境でもコマンドを実行できるシェルへフォールバックさせる
2. `waitForCompletion: false` で始めたバックグラウンド実行の結果を、assistant が入手できる仕組みを決める

## テーマのコンテキスト

- 現行のシェルは `pwsh.exe` のハードコードで、PowerShell 7 未導入の Windows（Windows PowerShell 5.1 のみ）では spawn 段階で失敗する
- バックグラウンド実行は、開始直後に「コマンドはバックグラウンドで実行中……」を返したきり完了結果を assistant が得られない。GUI のカードに最終出力が反映されても、assistant が自発的に気づく経路が無い
- ADR 017・018（日志外部化）は ADR 025 で差し戻済み。全コマンドの出力をファイルへ逃がしてステータスだけ返す設計は不採用。フォアグラウンドの全文返却は維持する

## テーマの作業計画

### 1. シェル解決（実装）

- [x] `core/util/windowsShell.ts` を新規作成。`resolveWindowsShell(): string` を同期で実装
  - 候補順 `pwsh.exe` → `powershell.exe`
  - 判定は `process.env.PATH` 走査 + `fs.existsSync(path.join(dir, name))`
  - PATH にどちらも無い場合、`SystemRoot` 配下の `System32\WindowsPowerShell\v1.0\powershell.exe` を受け皿にする
  - 解決結果をモジュールスコープでキャッシュ（`resetWindowsShellCache` で再解決可）
  - どれも在しないなら `powershell.exe` を返す（upstream の既定動作）
- [x] `core/tools/implementations/runTerminalCommand.ts` の `getShellCommand()` を resolver 経由へ変更
- [x] `core/tools/definitions/runTerminalCommand.ts` の `getPreferredShell()` も同じ resolver を使い、`PLATFORM_INFO` の文言を実環境に一致させる
- [x] `windowsShell.vitest.ts` で候補選択・PATH 不在時の既定復帰を検証（platform と PATH をモック、実 spawn は行わない）→ 8/8 green

### 2. バックグラウンド結果の入手（設計のみ。実装は次フェーズ）

- [x] 方式の選定（案A：取得型ツール）
- [x] 詳細設計の確定
- [ ] 実装（本テーマでは行わない）→ 後続で実現済み: `get_terminal_output` はコミット `751a13782`（前テーマ「coreとCLIのツール相互移植」、2026-12-28）で core に追加。未チェックのまま残るのは「本テーマ内で実施していない」事実の記録

#### 2.1 現状の欠損3点

- streaming 経路は background 化後 `isProcessBackgrounded(toolCallId)` で early return し**出力を捨てる**。完走時 content は移動時点の凍結値
- 完走情報は partial output で GUI に流れるだけで、assistant は次ターン（ユーザーの発話）まで入力として得ない
- `waitForCompletion: false` の streaming 経路は `markProcessAsRunning` を呼ばないため停止ボタンが効かない

#### 2.2 core の状態モデル（`core/util/processTerminalStates.ts`）

```ts
interface BackgroundTerminalProcess {
  toolCallId: string; // 既存 process/markAsBackgrounded と同じキー
  command: string;
  childProc: ChildProcess;
  output: string; // 追記。上限超過で先頭から捨てる
  droppedFrontBytes: number;
  completion?: CommandCompletion; // close で確定
  startedAt: number;
  endedAt?: number;
}
```

- 既存の `Map<string, boolean>` をこの Map へ置換。`isProcessBackgrounded` は `map.has` のままで API 互換を保つ
- 追加 API: `appendBackgroundOutput` / `completeBackgroundProcess` / `getBackgroundProcess`。`markProcessAsBackgrounded` と `removeBackgroundedProcess` は既存名を維持
- 保持上限 `MAX_BACKGROUND_BUFFER_BYTES = 262_144`（256KB）。超過は先頭削除（`filterOutput` と同じ「末尾が重要」思想）
- 寿命は `endedAt` から30分。定期タイマーは作らず `get_terminal_output` 実行時に sweep

#### 2.3 収集と UI 通知（実装では統一配信へ変更）

当初案は background 化後に UI 配信を止める設計だったが、`waitForCompletion: false` と挙動がズレるため user 指示で統一した。実装は次のごとし（UI 配信は止めず、core 保持を加算する）。

```ts
const chunk = getDecodedOutput(data);
terminalOutput += chunk;
if (isProcessBackgrounded(toolCallId)) {
  appendBackgroundOutput(toolCallId, chunk); // core へも残す
}
// onPartialOutput は通常どおり送る（status は background 文言）
```

完走 close では completion を Map へ書き、GUI へ content と status の両方を resend する（`sendFinalPartialOutput`）。assistant の自動発話は起こさない（GUI のカード反映までに留める）。

#### 2.4 キーの提示

- 内部キーは `toolCallId`（既存のプロトコルが toolCallId ベースなので副索引を作らない）
- ただし LLM が自己の tool call id を把握する保証は provider 依存で、compaction でも消える。よって `run_terminal_command` が background 開始時の content へ terminalId を明記する

```
コマンドはバックグラウンドで実行中……
terminalId: call_abc123
結果は get_terminal_output で terminalId を指定して取得してください
```

#### 2.5 `get_terminal_output` のスキーマ

- `required: ["terminalId"]`、`optional: tailLines / maxOutputBytes / includePattern`
- 返却 ContextItem は `name: "端末"` / `description: "端末コマンド出力"`、status は ADR 027 の3値体系と同じ文言（実行中 / 実行完了 / 停止系）
- `readonly: true`、`defaultToolPolicy: "allowedWithoutPermission"`
- 絞込みは `filterOutput` を export して再利用し `DEFAULT_MAX_OUTPUT_BYTES = 8192` を共有

#### 2.6 停止の統一

- `killTerminalProcess` は foreground Map のみ参照。background Map も参照させ、`waitForCompletion: false` の停止不可を解消する
- background 登録は spawn 直後（`waitForCompletion: false`）、または `process/markAsBackgrounded` 時に foreground から移行（移行時点の `terminalOutput` を引き継ぐ）

#### 2.7 登録箇所

1. `core/tools/builtIn.ts` — `GetTerminalOutput = "get_terminal_output"`
2. `core/tools/definitions/getTerminalOutput.ts`（新規）
3. `core/tools/definitions/index.ts` — export
4. `core/tools/index.ts` — `getBaseToolDefinitions` へ追加
5. `core/tools/implementations/getTerminalOutput.ts`（新規）
6. `core/tools/callTool.ts` — `callBuiltInTool` の case
7. `core/util/processTerminalStates.ts` — 状態拡張
8. `core/tools/implementations/runTerminalCommand.ts` — 収集・登録・terminalId 提示
9. `gui/src/components/UnifiedTerminal/terminalStatus.ts` — 文言分流の追従
10. テスト: `getTerminalOutput.vitest.ts` 新規、`processTerminalStates.vitest.ts` / `runTerminalCommand.vitest.ts` 追記

#### 2.8 未決3点

- 保持寿命の既定（30分 / セッション終端）
- 未知 terminalId を返すときの status 文言（`TERMINAL_FAILED_STATUS = /失敗|タイムアウト|停止/` に乗せるか、正規表現自体を拡張するか）
- ~~完走時に GUI へ status のみ送ると、background 化後に増えた出力がカードへ出ない~~ → 6. で content と status の両方 resend する統一を採用し解消

### 3. background 化後の出力破棄修正（実装済み）

- [x] `processTerminalStates.ts` の background 状態を `Map<string, BackgroundProcessInfo>` へ拡張
- [x] `markProcessAsBackgrounded` が foreground の `childProc` / `currentOutput` を引き継ぐ
- [x] `runTerminalCommand.ts` の stdout / stderr ハンドラで background 化後も UI へ流し、併せて core へ蓄積する（当初は UI 停止だったが、後続で統一）
- [x] close ハンドラで `completeBackgroundProcess` を呼び完走状態を保持（即削除をやめた）
- [x] 保持上限 262KB と保持期間 30分、期限切れの lazy sweep
- [x] `processTerminalStates.vitest.ts` へ8案、`runTerminalCommand.vitest.ts` へ回帰テスト1案追加

未実施（`get_terminal_output` 実装時に扱う非対称）: `waitForCompletion: false` で始めたコマンドは background Map へ登録しないため、出力が `terminalOutput`（ローカル変数）に留まり core へ残らない。6. で完走 resend を統一したので、spawn 直後に background 登録をしても通知経路は消えない（登録自体は `get_terminal_output` 実装時に併せて行う）→ 2026-12-29 コミット `b18dc3f09`（fix(core): runTerminalCommand の待機しない実行を保持マップへ登録）で解消済み

### 4. 既定値と上限の調整（実装済み）

- [x] `waitForCompletion` の既定を **false** へ変更（`getBooleanArg(args, "waitForCompletion") ?? false`）
- [x] 引数 description を「完了まで待機(デフォルトはfalse)。」へ変更（後半「falseはバックグラウンド実行します。」を削除）
- [x] 返却上限 `DEFAULT_MAX_OUTPUT_BYTES` を 65_536 → **8_192**
- [x] background 保持上限 `MAX_BACKGROUND_OUTPUT_BYTES` を 262_144 → **8_192**（返却上限と揃える）
- [x] スキーマは公開していない `maxOutputBytes` のコメント文言も 8192 へ追従
- [x] **partial output にも同じ上限を適用**（`sendPartialOutput` に集約し `applyOutputFilter` を通す）。data・stderr・timeout・完走 resend の全送信経路が対象

実測による訂正（assistant の結果入手経路）:

- 既定 false でも結果は失われない。streaming 経路（`extras.onPartialOutput` あり＝VS Code 連携時の通常動作）では data ごとに partial output が `content: terminalOutput`（現在の全出力）で送られ、GUI の `updateToolCallOutput` が `toolCallState.output` と history 上 tool メッセージの `content` を更新する。`constructMessages.ts` は `RunTerminalCommand` の tool メッセージを `renderContextItemsWithStatus(output)` で生成するため、**モデルは次ターンで実行結果を得る**。テストで実証済み（最終 partial output の content に完走後の出力が含まれる）
- assistant が結果を得られないのは GUI で「バックグラウンドへ」操作した場合のみ（partial output を送らない設計で content が凍結する）。core 側保持が効くのはこのケースと、compaction 等で history から出力が落ちた後の再取得
- description から「false はバックグラウンド実行」を削除したので LLM は既定の帰結を知らないが、結果は届くため致命的ではない
- `get_terminal_output` の位置づけは「結果を初めて届ける仕組み」ではなく「同一ターン内での参照」「凍結された background 出力の再取得」に変わる

### 6. GUI 操作後の配信統一（実装済み）

- [x] background 化後も partial output を送り続ける（`appendBackgroundOutput` と UI 配信を併存）
- [x] close の background 分岐で完走 status と content を resend。else 分岐と共通化するため `sendFinalPartialOutput` を抽出（impl が `max-lines-per-function` 500 超となったため）
- [x] background 化された待機実行の partial output status は「コマンドはバックグラウンドで実行中……」（待機しない実行と同じ）
- [x] `moveTerminalProcessToBackground.ts` の status 文言から「以降の出力は無視されます。」を削除し、コメントを新挙動へ更新
- [x] 回帰テスト: background 化後に partial output が増え、最終 content に `second line`、status に完走文言が入ること
- [x] partial output にも返却と同じ上限を適用（`sendPartialOutput` / `applyOutputFilter` へ集約。impl の `max-lines-per-function` 500 超への対処も兼ねる）
- [x] 回帰テスト `should cap partial output at maxOutputBytes while streaming`（partial output が全量に届かず切り捨てマーキングが入ること）

統一後の差異は「core に保持するか」のみ:

| 観点                       | `waitForCompletion: false` | GUI で「バックグラウンドへ」                  |
| :------------------------- | :------------------------- | :-------------------------------------------- |
| UI のライブ配信            | あり                       | あり                                          |
| 完走の UI 反映             | あり                       | あり                                          |
| LLM が次ターンで結果を見る | 見る                       | 見る                                          |
| core の Map 登録           | 無し                       | あり（8192B / 30分）                          |
| 停止                       | 不可（foreground 未登録）  | 移動前は可、移動後は不可                      |
| LLM の自動発話             | 無し                       | 操作時に `streamResponseAfterToolCall` がある |

### 7. テーマ完了時の手当て

- [x] ナレッジ `2026-12-01-このforkのテストランナー分担とWindowsで元々失敗するテスト.md` を書き換え済み。jest はコミット `9027de544` で撤去され全 dir が vitest 1本、include による拡張子分流、`core` の `maxWorkers: "50%"` 実測値、既知失敗リストの現ファイル名（`walkDir.vitest.ts` 等）を反映
- [x] テーマ完了（2026-12-29）: 持ち越した `get_terminal_output` 実装は前テーマで完了（`751a13782`）、待機しない実行の保持マップ登録漏れは `b18dc3f09` で解消。関連ナレッジ（`2026-12-28-ターミナル実行状態はcoreとcliで別レジストリでgetterminaloutputはcore側のみ読む.md`、`2026-12-29-ターミナル実行のbackground保持は待機放棄時とGUI操作の二経路で登録する.md`）と ADR 017・018・025・027 は既に作成済みの為、本完了時の新規作成は無し

## テーマでの問題

- バックグラウンド結果の届け方に3案あり、ADR 025 の差し戻し理由と衝突しないか検討が必要だった
- `pwsh.exe` の存在確認を `where.exe` で行う案は spawn 往復が増えテストの spawn モックも汚すため、採用可否が判断材料だった
- 既定値（何も見つからない場合の受け皿）を `pwsh.exe` と取り違えて実装した。ユーザーの指摘で upstream 調べを行った是正が必要だった
- 出力破棄の実効回帰テストを書こうとしたら、既存テストの assert 自体が壊れていて検知できなかった（下記3件）

## 問題に対し試行したこと

- 案A（取得型ツール）／案B（完了時に `streamResponseAfterToolCall` で自動発話）／案C（既存 `constructMessages` 経由の暗黙引き継ぎを明文化）を比較
- 案B は別作業中の自動発話と履歴膨張、案C は後述の「background 化後の出力破棄」で前提が壊れているため不適と判断
- PATH 走査と `where.exe` を比較し、同期・無副作用で Windows PowerShell 5.1 が既定 PATH に存在する実効性から PATH 走査を採択
- シェル解決の初版は `WINDOWS_SHELL_CANDIDATES.find((c) => existsInPath(c, PATH))` で書いたが、`Array.prototype.find` の戻り値は**候補名**であり絶対パスにならない欠陥があった。テスト4案が即捕捉し、`findShellFileInPath`（PATH 要素を map して存在するフルパスを返す）＋候補順で `map().find()` へ修正した

## このテーマで分かった情報

- LLM へ渡る tool メッセージの content は `gui/src/redux/util/constructMessages.ts:149` で `RunTerminalCommand` のみ `renderContextItemsWithStatus(output)` を通る。`updateToolCallOutput` は `toolCallState.output` と `toolItem.message.content` を同時に更新するため、core が partial output で送った完走結果は理屈上は次ターンの入力へ入る（ただし次ターンが来るまで供給されない）
- GUI の「バックグラウンドへ」操作は `moveTerminalProcessToBackground.ts` で行い、移動時点の content を history へ書き込み `acceptToolCall` で done にした上で `streamResponseAfterToolCall` を dispatch する（＝操作そのものが LLM を起こす）。変更前は core が `isProcessBackgrounded(toolCallId)` で early return し、以降の出力を破棄していた
- `waitForCompletion: false` の streaming 経路は `markProcessAsRunning` を呼ばず、停止ボタンが効かない
- `pwsh` のハードコードは impl の `getShellCommand()` と definitions の `getPreferredShell()` の2箇所のみ。`processTerminalStates.ts` の taskkill はシェル名非依存
- **upstream の既定は `powershell.exe` であり、fork のコミット `a5c66c58a`（日本語化）が `pwsh.exe` へ置き換えていた**（`git log -S pwsh` で判明）。つまり「従来動作」は pwsh ではなく powershell であり、既定の受け皿は Windows 標準に在る powershell 側でないと救えない
- `packages/terminal-security` の `pwsh` / `powershell` は `baseCommand` のスクリプト実行判定リストであり、シェル起動とは無関係（変更不要）
- `-NoLogo -ExecutionPolicy Bypass -Command` は pwsh 7 でも Windows PowerShell 5.1 でも有効。argv は共通化できる
- `moveTerminalProcessToBackground.ts` は既に `streamResponseAfterToolCall` を dispatch して LLM を再応答させており、案B と同じ仕組みが既存実装にある
- `gui/src/components/UnifiedTerminal/terminalStatus.ts` のコメントは `run_background_command` を参照するが、**その名前のツールは repo 中に存在しない**（`git log -S` では導入コミット `d5973e617` 以降コメントにのみ残る）。過去に同じ構想がコメントだけ残った形跡であり、新ツール導入時に実在名へ更新すべき
- 組み込みツールの登録は4箇所への追加が必要: `builtIn.ts` の enum、`definitions/index.ts` の export、`tools/index.ts` の `getBaseToolDefinitions`、`callTool.ts` の `callBuiltInTool` switch
- `toolDefinitions.vitest.ts` はツール数を assert していない。`definitions/index.ts` の全 export を走査し「required が properties に定義済みか」だけを検査するため、新定義を index へ足せば自動的に検査対象へ入る
- GUI 表示は `tool.toolCallIcon` が設定されると `ToolCallDiv/index.tsx` の `SimpleToolCallUI` 経路に乗り、専用コンポーネントは不要（`FunctionSpecificToolCallDiv` の switch を増やさなくて済む）
- Windows PowerShell 5.1 の実体は `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe` で、このディレクトリ自体は既定 PATH に含まれる。ただし既定 PATH を編集した環境に備え、`SystemRoot` 固定位置を第二の受け皿にした
- 既存の background テストには3つの欠陥があった（実効 assert を入れたことで露見した）
  - `expect(foundCompletionMessage || true).toBeTruthy()` は常に true で、実質 assert では無かった
  - 完走 status の assert が `"\nBackground command completed"`（英語文言）で、core の日本語文言と永久不一致だった（ADR 025 の差し戻しで巻き戻った名残）
  - PID ファイルパスを `node -e` の JS 文字列リテラルへ `${pidFile}` で埋めており、`一時ディレクトリ\...` の `\t` がタブとして解釈されて Windows では**コマンド自体が失敗していた**（node はスラッシュ区切りも受け付けるので正規化で解消）
- `updateToolCallOutput` は `contextItems` を**置換**する。stderr ハンドラは status を送らないため、stderr の配信で statusMessage が消える既存の不整合がある（background 実行中に「実行中」表示が落ちる）。本次元では直していない
- partial output の content に絞り込みを掛けると、切り捨てマーキング（「[出力が大きいため末尾を保持し先頭を切り捨て]」）が GUI のカードにも表示される。GUI 側の行数制限（`processedTerminalContent` の `hiddenLinesCount` / `isLimited`）とは別枠で二重に効く
- tempDir を cwd として spawn するテスト群は、完走直後のハンドル解放遅れで `afterAll` の `rmSync` が EPERM を返すことがある。リトライで解消（2026-12-01 の walkDir symlink EPERM とは別の事象）
- 実の子プロセスを使うテストは完了時刻が環境負荷でブレる。固定待ちは flaky の原因で、条件成立まで polling する（本テストファイルに `waitForCondition` / `waitForPartialItems` を追加）
- assistant が端末結果を得る主経路は core の保持ではなく GUI 経由の partial output。`Chat.tsx` の `toolCallPartialOutput` → `updateToolCallOutput` が `toolCallState.output` と history 上 tool メッセージの `content` を同時更新し、`constructMessages.ts:149` が `RunTerminalCommand` だけ `renderContextItemsWithStatus(output)` を通す。assistant は自発的に再取得できないが、次ターンの入力には既に入っている
- `powershell.exe -NoLogo -ExecutionPolicy Bypass -Command '...'` は PowerShell 5.1（実測 5.1.26100）で pwsh と同じ書式で動作した。ただし外側が pwsh のとき `-Command "..."` の二重引用符だと `$PSVersionTable` が先に展開されて壊れる（テスト時のコマンド記述の注意）
- `core` のテストはコミット `9027de544`（feat(core,packages): migrate Jest to Vitest）で jest から vitest へ移行済み。`core` の `*.test.ts` は0件で全177ファイルが `*.vitest.ts`、`core/package.json` に jest 依存も無い。`scripts.test` は `vitest run` で、`core/vitest.config.ts` の include は `**/*.vitest.ts`。ナレッジ `2026-12-01-このforkのテストランナー分担とWindowsで元々失敗するテスト.md` の「`core` の `*.test.ts` は jest（`npm test` = jest）」は移行で消滅した記述であり古い

## このテーマで新しく決めたこと

- バックグラウンド結果の入手は案A（`get_terminal_output` による取得型）を採用する。フォアグラウンドの全文返却契約は変更しない
- `get_terminal_output` の `defaultToolPolicy` は `allowedWithoutPermission`（読み取り専用）とする
- シェル解決は `core/util/windowsShell.ts` の単一 resolver に集約し、実装側と定義側の両方から参照する
- 完了 status の resend は GUI のカード反映までに留め、assistant の自動発話は起こさない
- GUI での「バックグラウンドへ」操作後も partial output を止めない（`waitForCompletion: false` と同一挙動）。GUI 側 thunk の「以降の出力は無視されます。」文言も実態に合わせて削除した
- `resolveWindowsShell()` の戻り値は **spawn へ渡せる絶対パス**とし、表示には `getWindowsShellLabel()`（`path.basename`）を使う。フルパスをツール説明文へ晒さない
- 既定値 `DEFAULT_WINDOWS_SHELL` は upstream と同じ **`powershell.exe`** にする。pwsh を優先する順序だけ fork の変更として残し、最終的な受け皿は Windows 標準の PowerShell に戻す
- シェル候補へ `cmd.exe` は含めない（構文が乖離しており `-ExecutionPolicy` 等の argv が成立しない）
- background 実行の core 側保持は上限 262KB・保持期間 30分・期限切れは登録と完走時に lazy sweep とする（extension host へ常駐タイマーを作らない）
- 実プロセスを使うテストは固定待ちを使わず polling ヘルパーで待ち、`afterAll` の tempDir 削除は EPERM のリトライを付ける
- 出力上限は 2 箇所ある。返却の `DEFAULT_MAX_OUTPUT_BYTES`（`runTerminalCommand.ts`）と background 保持の `MAX_BACKGROUND_OUTPUT_BYTES`（`processTerminalStates.ts`）。两者は同じ **8_192** に統一する
- history の tool メッセージへ入る経路（返却と partial output の全送信）は必ず `filterOutput` を通す。stderr 配信とタイムアウト配信も対象
- `waitForCompletion` の既定は false。完了待機を望む呼び出し側が true を明示する設計へ転換した
- 検証結果: `windowsShell.vitest.ts` 8/8、既存 `runTerminalCommand.vitest.ts` 44/44 と `runTerminalCommand.timeout.vitest.ts` 11/11、`toolDefinitions.vitest.ts` 1/1 green。`npm run lint`（max-warnings 0）と `npm run tsc:check` は通過
