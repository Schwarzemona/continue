---
name: processTerminalStatesのテスト間クリーンアップ
copyright: © 2026 Schwarzemona All rights reserved.
---

# processTerminalStatesのテスト間クリーンアップ

`core/util/processTerminalStates.ts` の foreground / background プロセス登録（`processTerminalForegroundStates` / `processTerminalBackgroundStates`）は**モジュールレベルの共有 Map** であり、テストファイル間でリセットされない。

## 汚染の症状

同一 `toolCallId` を使うテストファイルで、`waitForCompletion: false` の実行が `markProcessAsBackgrounded` を呼ぶと、その ID が background 登録として残る。後続の streaming + `waitForCompletion: true` テストでは `close` ハンドラが `isProcessBackgrounded(toolCallId)` 分岐（`completeBackgroundProcess` 後に `return` し **`resolve` を呼ばない**）へ入るため、返却 Promise が永久に pending となり `TestTimeoutError`（ハング）になる。

- 単独実行（`-t` フィルタ）では通り、ファイル全体実行でのみ失敗するのが特徴
- 失敗は background 登録を作るテストより後続の streaming テストに限定される

## 確立パターン（`getTerminalOutput.vitest.ts` が先例）

テスト `afterEach` で両登録を明示的にクリアする:

```ts
for (const id of getAllRunningProcessIds()) {
  removeRunningProcess(id);
}
clearAllBackgroundProcesses();
```

`clearAllBackgroundProcesses()` は background のみの対象なので、foreground は個別に消す必要がある。

## 設計メモ（本番での未解決 Promise）

streaming の `close` が background 分岐で `resolve` せず return するのは仕様。本番では GUI の `moveTerminalProcessToBackground` thunk が stream を abort し tool call を accept するため、core 側の未解決 Promise は放棄される前提の設計である。
