---
name: abort 済み AbortSignal を IdeMessenger に渡すと abort は post されない
copyright: © 2026 Schwarzemona All rights reserved.
---

# abort 済み AbortSignal を IdeMessenger に渡すと abort は post されない

## 事実

- `gui/src/context/IdeMessenger.tsx` の `request` / `streamRequest` / `llmStreamChat` は、`cancelToken.addEventListener("abort", () => this.post("abort", undefined, messageId))` で core へ中止を伝える
- **すでに aborted** な signal を渡すと、該当リスナーは将来発火しない。結果として GUI だけが止まり、core 側の `llm/streamChat` は走り続けて課金だけ発生する
- `cancelStream` は `setInactive()` + `abortStream()` で `session.streamAborter` を abort する。`loadSession`（`newSession` reducer）は `isStreaming` を false に戻し、`streamAborter` を再生成する
- core 側は `messageAbortControllers`（`messageId` → `AbortController`）で中止を受け、`addMessageAbortController` は既存 Controller を abort 後に再作成する。`conversationCompaction` は `isAbortError` を正常終了扱いとし、中断時は partial な要約を保存しない

## 手順・パターン

- 「停止したのに API が走る」系はまず **要求そのものが発火しているか**を見る。発火前なら `isStreaming` ガードで要求を出さないのが最短
  ```ts
  if (!getState().session.isStreaming) {
    return;
  }
  ```
- 圧縮→生成のような逐次処理では、ガードを**後続要求の直前**に置く。前段が `setActive()` で復帰させる成功経路は通過し、中断経路（`isStreaming` のまま false）だけが return する位置が正しい
- 中断判定を boolean 戻り値（true=圧縮成功 / false=スキップ・失敗・中断）に潰す場合、呼び出し側は `isStreaming` で中断を区別する。区別を厳密にしたいなら signal の `aborted` を直接評価する

## 副次知見

- 自動圧縮を中断すると履歴が変わらないため、次の送信で再度圧縮を試みる。storm 防止は「同一ターンで 1 回」であり、ターンを跨ぐ保証ではない
- `signal?` は `IIdeMessenger` インターフェースにも必要。実装だけ増やすと「2 個の引数が必要ですが、3 個指定されました」になる

関連: ADR 029 `029-do-not-fire-llm-request-after-stop.md`
