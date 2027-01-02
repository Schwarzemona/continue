---
copyright: © 2026 Schwarzemona All rights reserved.
---

# FeedbackDialogの表示条件と送信仕様

## 概要

`FeedbackDialog` は、メイン入力欄からの送信回数に応じて表示されるフィードバック依頼UIだった。
実際の名前やメールアドレスは送信・保存されず、礼文を表示するだけのモックだった。

## 表示条件

`Chat.tsx` の `sendInput` 内で `localStorage` の `mainTextEntryCounter` を参照していた。

- 1回目の送信: `mainTextEntryCounter` を `1` に設定
- 2回目以降の送信: 現在の値が `300` なら `FeedbackDialog` を表示し、`301` に更新
- 通常は 301回目の送信で表示される

```tsx
gui / src / pages / gui / Chat.tsx;
if (currentCount) {
  setLocalStorage("mainTextEntryCounter", currentCount + 1);
  if (currentCount === 300) {
    dispatch(setDialogMessage(<FeedbackDialog />));
    dispatch(setShowDialog(true));
  }
} else {
  setLocalStorage("mainTextEntryCounter", 1);
}
```

## 送信仕様

`FeedbackDialog.tsx` のフォーム送信は `e.preventDefault()` 後に礼文ダイアログへ切り替えるだけで、
`fetch`, `ideMessenger.post`, `core.invoke`, サーバーURLへの送信は行わない。

入力欄の `name` と `email` は読み取られず、そのまま破棄される。
