---
name: configSliceのupdateConfigはconfig全体置換で古いspreadの多重dispatchがoptimistic更新を消す
copyright: © 2026 Schwarzemona All rights reserved.
---

# configSliceのupdateConfigはconfig全体置換で古いspreadの多重dispatchがoptimistic更新を消す

## 事実(gui/src/redux/slices/configSlice.ts)

- `updateConfig` reducer は `state.config = payload` で config 全体を置換する(部分更新ではない)。
- コンポーネント内の `config` は `useAppSelector` による「その render 時点の値」であり、dispatch 後も同一クロージャ内では更新されない。
- そのため同じ render の `config` をスプレッドした dispatch を連続で送ると、後の dispatch が前の dispatch の更新(optimistic 更新)を古い値で上書きする。

## 実例(ToolsSection.tsx の onDisconnect)

1. `updateMCPServerStatus("disabled")` → `{...config, mcpServerStatuses: disabled}` を dispatch
2. `updateConfig({...config, tools: filter})` → 1つ目の dispatch 前の `config`(status="connected")をスプレッドしており、"disabled" が "connected" に書き戻された

core は `mcp/setServerEnabled(false)` 完了後に GUI へ config 更新を送らないため、この誤表示は自己修復されず、MCP の再接続が2回必要な問題の引き金になった。

## 対策

- optimistic 更新と、それと同じ config に対して行う関連更新(ツール除外など)は必ず単一の dispatch に統合する。
- `updateConfig` は関数更新( Immer の draft 更新)を受け付けないため、「現在の store 値に対する追記」型の更新は reducer 側を拡張しない限り使えない。
- core 側が変更後に再通知しないプロトコルメッセージ(`mcp/setServerEnabled(false)` 等)では、optimistic 更新の正確性が GUI 状態の正しさそのものになる。
