---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 108: CLIの推論文保存はcoreのthinkingアイテム慣習へ統一しreasoning_contentで往復する

## 状態

受理済み（2026-12-30）

## 背景

CLI は openai-adapters を直接使うため core の推論保持機構を通さず、llama.cpp 等が `delta.reasoning_content` で送る推論文を受信・保存・再送のいずれもしていなかった。llama.cpp は履歴 assistant に `reasoning_content` が無いと空 thinking ブロックを注入し、モデルは自身の推論を引き継げない。Anthropic は thinking ブロックの再送に signature を要求するため、単なるテキスト保存では往復にならない。

## 決定

- CLI の推論保存は core の慣習に揃える: 「`role:"thinking"` の ChatHistoryItem を assistant アイテムの直前に置き、送信時(`core/util/messageConversion.ts`)に後続 assistant へ `reasoning_content` としてマージする」。孤立 thinking は送信時破棄(core と同じ)
- signature は thinking アイテムの `signature` に保持し、送信時は assistant の拡張フィールド `reasoning_signature` として復元する。アダプタは signature 付きの場合のみ thinking ブロックを本文前列で再送し、無ければ strip する
- 受信は全 provider を OpenAI 形式の拡張チャンネルへ統一する: `delta.reasoning_content`(llama.cpp/Gemini/互換サーバー)、`delta.reasoning.content[{type:"reasoning_text"}]`(Responses ブリッジ)、Anthropic の `thinking_delta`/`signature_delta`→`reasoning_content`/`reasoning_signature`
- Anthropic の interleaved thinking(1ターン複数ブロック)は signature 完全往復に対応しない(複数時は signature なし=strip)。不正 signature 送信でツールループが壊れるのを防ぐため

## 影響

- プラス: 推論文がターンを跨いで往復し、llama.cpp で前ターン推論が引き継げる
- プラス: signature 往復により Anthropic thinking がツール使用と併用可能になる(core と同一の安全性)
- プラス: provider 差はアダプタ境界に閉じ、CLI の履歴モデルは平坦なまま
- マイナス: interleaved thinking の思考内容は signature 欠落により次ターンへ再送されない
- マイナス: 履歴アイテム数が増え、thinking 表示・SessionPreview・圧縮など表示層の扱いが各处に増える
