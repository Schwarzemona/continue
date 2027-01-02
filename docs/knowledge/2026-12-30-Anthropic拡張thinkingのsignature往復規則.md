---
name: Anthropic拡張thinkingのsignature往復規則
copyright: © 2026 Schwarzemona All rights reserved.
---

# Anthropic拡張thinkingのsignature往復規則

## signature 付き thinking ブロックしか再送できない

Anthropic は thinking ブロックに署名を付け、履歴再送時に検証する。ルール:

- thinking ブロックは assistant content の**本文ブロックより前**に置く
- 再送には `{type:"thinking", thinking, signature}` の signature が必須。**signature なしの thinking は strip される**(core `Anthropic.ts` の "Strip thinking that has no signature" と同慣習)。不正 signature はエラーになりうるため、signature が揃わない場合は送らないのが安全
- signature はブロック単位。1ターンに複数 thinking ブロック(interleaved thinking)がある場合、平坦な 1signature モデルでは完全往復できない → CLI は signature を 1 つしか保持できず、複数ブロック時は signature なし(=再送時に strip)とする

## ストリーミングイベント

- `content_block_start`(type `thinking`/`redacted_thinking`) → `thinking_delta`(思考テキスト) → `signature_delta`(署名) → `content_block_stop`
- openai-adapters の `AnthropicApi.handleStreamResponse` はこれ OpenAI 形式ブリッジへ変換し、`delta.reasoning_content` / `delta.reasoning_signature`(拡張フィールド)として送出する
- non-stream では `content[0]` が thinking ブロックになりうるので、最初の **text** ブロックを本文として選ぶ必要がある

## 強度と thinking の対応

5系列以降は `thinking:{type:"adaptive", display:"summarized"}` + `output_config:{effort}` が既定で、深さは effort が担う(budget_tokens 不要)。CLI の `none` は `thinking:{type:"disabled"}` で強制 OFF(core/GUI は `thinking` を送らず adaptive 既定に従う点で差異あり)。

## 関連

- ADR 041(Anthropic reasoning は adaptive + output_config)
- ADR 108(推論文の保存・往復方式)
