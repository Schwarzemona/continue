---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 109: CLI推論強度は初期値mediumの単一のつまみでnoneは強制OFF

## 状態

受理済み（2026-12-30）

## 背景

CLI には推論強度の選択手段が無かった。導入当初は「yaml 既定 > セッション上書き > 未設定(送らない)」の多層構造とし、`none` は「何も送らない(サーバー既定尊重)」としていたが、GUI(core)の推論 OFF が llama.cpp に対し `enable_thinking:false` を強制送信するため、CLI と GUI で OFF の意味がズレた。また「未設定」「reset で yaml 既定へ復帰」という概念が運用上不要になってきた。

## 決定

- `/reasoning_effort <none|minimal|low|medium|high|xhigh|max>` の単一のつまみに統一。コマンド名は送信フィールド `reasoning_effort` に対応させる
- `ModelServiceState.reasoningEffort` の初期値を `"medium"` とし、null・未設定・`reset` 概念を廃止する(型は `CliReasoningEffort`)
- 送信 body は常に `reasoning_effort` を含む。yaml 読み取りは ModelService 未準備時のフォールバックのみ(`reasoning:false → "none"`)
- `none` は GUI と同じ**強制OFF**。アダプタが provider 固有の無効化フィールドへ変換する(llama.cpp: `enable_thinking:false` / Anthropic: `thinking:{type:"disabled"}` / Gemini: `thinkingBudget:0`)
- provider 固有変換はアダプタ責任(llama.cpp 専用 `LlamaCppApi` を openai-adapters に追加)、一覧は core の provider 別静的マップ+前置 none(ADR 039 の方針を継続)

## 影響

- プラス: 強度の意味が CLI/GUI で一致し、「送らない=OFF ではない」誤解が消える
- プラス: 状態が 4 値(強度/none)だけで説明可能。UI 表示も常に具体値
- プラス: llama.cpp の thinking 既定が ON のモデル(Qwen3 等)でも `none` で確実に止められる
- マイナス: 「サーバー既定に完全に委ねる」状態は CLI から選べなくなる(GUI 側の reasoning トグル相当)
- マイナス: Anthropic は core 側が `thinking` 未送信で adaptive 既定に従うため、CLI の `disabled` 送信との間に OFF の強弱差が残る
