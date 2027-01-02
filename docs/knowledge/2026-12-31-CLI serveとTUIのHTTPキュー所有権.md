---
name: CLI serveとTUIのHTTPキュー所有権
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLI serveとTUIのHTTPキュー所有権

## 構造

TTYがある場合、`cn serve` はHTTPサーバーと通常のInk TUIを同一プロセスで起動する。TTY-less環境ではserver-only動作を維持する。

サービス初期化は `headless: false`、`skipOnboarding: true` とする。これにより、対話用のツール権限・設定・システムメッセージ系を通常のTUIと同じ扱いにしつつ、起動済みサービスに対してTUI側の初期化が重複するのを防ぐ。

## キュー所有権

HTTPメッセージキューのdequeueは `serve` 側だけが行う。TUIのserveモードでは、次のイベントを受け取ってUI状態を反映するだけで、`messageQueue.getNextMessage()` を呼ばない。

- `messageProcessing`: 処理開始。TUI側はキュー表示から対象を除き、waiting状態にする
- `messageProcessed`: 処理完了。残キューの有無から次のUI状態を決める

HTTPストリームとTUIストリームの所有権は `AbortController` で照合する。`onStreamEnd` callbackは、現在のcontrollerと一致する場合だけserve側の処理状態を更新する。

## 履歴・セッション・モデル

`serve` はTUI起動前にsessionとChatHistoryServiceを初期化する。TUIはserveモードでChatHistoryServiceを再初期化せず、既存履歴の購読のみ行う。

セッション選択は次を同期する。

- `loadOrCreateSessionById()` でSessionManager上のセッションをactivateする
- `ChatHistoryService.initialize()` へ選択セッションを渡す
- TUIの現在session stateを更新する
- `serve` 側 callbackへ選択結果を返す

モデル選択は表示名だけでなく、`provider` と `model` identifierで現在モデルを照合する。`name` が空のlegacy形式でも現在モデルを正しく判定できる必要がある。

## 初期システムプロンプト

初期システムプロンプトはLLM履歴とHTTP `/state` に残す。serveモードのTUIだけ、最初のsystemメッセージを表示対象から除外する。後から追加される権限通知などのsystemメッセージは表示する。

## 主要ファイル

- `extensions/cli/src/commands/serve.ts`
- `extensions/cli/src/commands/serve.tui.ts`
- `extensions/cli/src/ui/hooks/useChat.ts`
- `extensions/cli/src/ui/sessionSelection.ts`
- `extensions/cli/src/ui/components/StaticChatContent.tsx`
