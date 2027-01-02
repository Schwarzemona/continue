---
name: get_terminal_output記録漏れ調査と修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# get_terminal_output記録漏れ調査と修正

## テーマの目的

get_terminal_output の動作確認を行い、バックグラウンド実行の出力が取得できない原因を特定・修正する。

## テーマのコンテキスト

- `run_terminal_command` を `waitForCompletion: false` で起動しても、`get_terminal_output` の一覧・ID 指定とも「記録なし」になることを実測で確認した。
- 関連実装: `core/tools/implementations/runTerminalCommand.ts`、`core/tools/implementations/getTerminalOutput.ts`、`core/util/processTerminalStates.ts`

## テーマの作業計画

1. 動作実測(一覧モード / ID 指定 / 完了後)
2. 実装調査で登録経路を特定
3. 修正と回帰テスト追加
4. 対象テスト・lint・型チェック実行

## テーマでの問題

- `markProcessAsBackgrounded` の呼び出し元は `core.ts` の `process/markAsBackgrounded` プロトコルハンドラ(GUI の「バックグラウンドへ」ボタン)のみだった。
- `runTerminalCommandImpl` の `waitForCompletion: false` 経路では、foreground 登録(`markProcessAsRunning`)も background 登録(`markProcessAsBackgrounded`)も行われない。
- そのため stdout/stderr ハンドラの `isProcessBackgrounded` 判定が常に false となり、`appendBackgroundOutput` / `completeBackgroundProcess` が実行されず、保持マップに何も残らなかった。
- 既存テストは partial output の配信しか検証しておらず、保持マップ登録を検証していなかったためバグが潜伏していた。

## 問題に対し試行したこと

- `waitForCompletion: false` の spawn 直後に `markProcessAsBackgrounded(toolCallId)` を呼ぶよう修正(foreground 登録は従来どおり true 時のみ)。
- 回帰テスト `should record waitForCompletion: false runs for get_terminal_output` を追加(spawn 後の background 登録、完走後の完了状態と出力保持を検証)。
- 再ビルド後に実機検証済み: 一覧モードで background ID 表示 / 実行中の ID 指定取得(部分出力) / 完走後の取得(状態=完了、全出力、経過 22 秒) / 存在しない ID でエラー時に保持中 ID を列挙、の全経路が正常動作。

## このテーマで分かった情報

- 保持マップ(`processTerminalBackgroundStates`)の寿命は完走後 30 分(`BACKGROUND_RETENTION_MS`)。
- GUI 経由の background 化(前面実行中にユーザー操作)は正常に動作していた。
- 非ストリーミング + 非待機の detached 経路は `stdio: "ignore"` で出力自体を保持しないため、close/error ハンドラの background クリーンアップは実質デッドコード(実害なし)。

## このテーマで新しく決めたこと

- 待機しない実行の検証は partial output だけでなく保持マップ状態(`isProcessBackgrounded` → `getBackgroundProcess().completion`)をアサートする。
- 詳細はナレッジ `2026-12-29-ターミナル実行のbackground保持は待機放棄時とGUI操作の二経路で登録する.md` に記録。ADR は該当なし。
