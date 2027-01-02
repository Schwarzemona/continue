# ADR 029: 停止済みなら後続の LLM 要求を発火しない（abort 済み signal を渡さない）

## 状態

受理済み（2026-11-30）。

## 背景

自動圧縮は送信前の逐次処理で、圧縮 LLM 呼び出しは `session.streamAborter.signal` を `conversation/compact` に渡して中断可能にしている。停止（`cancelStream`）は `setInactive()` + `abortStream()` でこの signal を abort する。

実機で「生成中止を押すと画面上は要約と回答が停止するが、API へのキャンセルは要約側にしか飛ばない」という挙動が確認された。原因は 2 段構えだった。

1. `tryAutomaticCompaction` は中断時に `false` を返すだけで、呼び出し側の `if (... && (await tryAutomaticCompaction(...)))` は短絡するだけ。**その後も回答生成の `llmStreamChat` がそのまま発火**していた
2. `IdeMessenger` の `streamRequest` は `cancelToken.addEventListener("abort", () => post("abort", undefined, messageId))` 方式のため、**すでに abort 済み**の signal を渡すとハンドラが発火せず、core へ `abort` が届かない

結果として GUI だけが止まり、core 側の `llm/streamChat` は走り続けてトークン課金だけが発生した。

## 決定

### 1. `compiled` 確定直後に停止ガードを置き、要求そのものを出さない

`streamNormalInput.ts` で、回答生成の `llmStreamChat` の直前（`compiledChatMessages` を取り出す直前）にガードを置く。

```ts
// 停止済みなら回答生成の API 要求自体を発火しない。
// abort 済み signal では IdeMessenger が "abort" を post できないため、
// 発火させると core 側の streamChat が走り続けて料金だけ発生する。
if (!getState().session.isStreaming) {
  return;
}
```

- 圧縮**成功**経路は `loadSession` が `isStreaming` を false に戻すため、`setActive()` で再有効化した**後に**ガードを通過する。圧縮**中断**は `isStreaming` が false のままなので return する
- 圧縮待機中の停止で `false` が返るケースと、コンパイル待機中の停止の両方をまとめて拾える位置に置く

### 2. `IdeMessenger` 側で aborted signal を即時 abort する案は不採用

`streamRequest` 内で `signal.aborted` を調べて即 `post("abort")` する防御も検討したが、**要求をそもそも発火しない**ほうが明快で、core 側に中止だけの空 turn を作らないため不採用とした。

## 影響

- プラス: 停止後の取り消し不能な orphan 要求が消える。実機で「生成中止時に notch のラベルが消え、回答が走り直さない」ことを確認。コンパイル中の停止にも効く
- プラス: 中断時は `loadSession` を呼ばず履歴は無傷（core も `isAbortError` で partial 要約を保存しない）。次の送信で改めて圧縮と生成が行われる
- マイナス: storm 防止は「同一回合で 1 回」であり、回合を跨がない。停止直後の送信では再度 90% 超になるため圧縮が再試行される（仕様）
- 未適用: tool loop 側の `streamResponseAfterToolCall` 経由の生成には同じガードを入れていない。同様の orphan 要求が起こり得る残課題
