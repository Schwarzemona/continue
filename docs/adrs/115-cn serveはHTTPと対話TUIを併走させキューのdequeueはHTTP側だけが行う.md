---
name: cn serveはHTTPと対話TUIを併走させキューのdequeueはHTTP側だけが行う
copyright: © 2026 Schwarzemona All rights reserved.
---

# cn serveはHTTPと対話TUIを併走させキューのdequeueはHTTP側だけが行う

## 状態

受理済み

## 背景

`cn serve` は従来HTTPサーバーのみだったが、ローカルルール・セッション・モデル選択を操作できる対話TUIを同じプロセスで提供する必要が生じた。HTTPとTUIはMessageQueue、session、ChatHistoryService、モデル状態、shutdownを共有するため、双方が同じキューを処理すると二重実行や状態の上書きが起きる。

## 決定

- TTYがある場合だけTUIを起動し、TTY-lessではserver-only動作を維持する。
- `serve` のサービスは `headless: false` で初期化し、`skipOnboarding: true` を維持する。
- MessageQueueのdequeueはHTTP側の `processMessages()` だけが行う。
- TUIのserveモードはdequeueせず、`messageProcessing` / `messageProcessed` イベントだけからUI状態を更新する。
- 処理所有者は `AbortController` で照合し、異なるストリームの終了callbackで現在状態を上書きしない。
- `serve` はTUI起動前にsessionとChatHistoryServiceを初期化し、TUI側ではserveモードの再初期化をスキップする。
- `/exit`、非アクティブshutdown、SIGINTではTUIをunmountしてからHTTPサーバーを停止する。

## 影響

- HTTP APIと対話TUIが同じsession・履歴・モデル・キュー状態を共有できる。
- キューの二重処理と、TUIのローカル状態がserve処理へ及ぼす競合を減らせる。
- serveモードの状態同期はcallbackとイベントの順序に依存するため、回帰テストが必要になる。
- TUI単体ではHTTPキューを進行できないため、HTTP処理の所有者は常にserve側である。
