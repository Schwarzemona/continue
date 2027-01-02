---
name: ターミナル実行のbackground保持は待機放棄時とGUI操作の二経路で登録する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ターミナル実行のbackground保持は待機放棄時とGUI操作の二経路で登録する

## 事実

- `processTerminalStates` の保持マップ(`processTerminalBackgroundStates`)へ登録する経路は 2 つ。
  1. `waitForCompletion: false`(または `timeoutSeconds` が既定超)のとき、
     `runTerminalCommandImpl` が spawn 直後に `markProcessAsBackgrounded(toolCallId)` を呼ぶ
  2. GUI の「バックグラウンドへ」操作 → `process/markAsBackgrounded` プロトコル
     (`core.ts` のハンドラ)→ 同一関数。foreground 登録があれば出力ごとforeground から引き継ぐ
- 登録の有無は `isProcessBackgrounded(toolCallId)` が判定する唯一のスイッチで、
  `appendBackgroundOutput` / `completeBackgroundProcess` は登録済みでなければ no-op。
  未登録の実行は partial output(UI 配信)だけ動き、`get_terminal_output` は何も読めない。
- 2026-12-29 以前は経路 1 が実装されておらず(`markProcessAsBackgrounded` の import 自体が無かった)、
  `waitForCompletion: false` の実行が保持マップに何も残らなかった(b18dc3f09 で修正)。

## 影響

- 待機しない実行の検証は partial output の配信だけでは不十分で、
  `isProcessBackgrounded` → `getBackgroundProcess().completion` の保持マップ状態を
  アサートする必要がある(`runTerminalCommand.vitest.ts` の
  `should record waitForCompletion: false runs for get_terminal_output` 参照)。
- foreground 実行の取り消し(`killTerminalProcess`)は foreground マップしか見ないため、
  background 登録済みの実行は GUI 側キャンセル対象にならない。寿命は完走後 30 分の sweep に委ねられる。
