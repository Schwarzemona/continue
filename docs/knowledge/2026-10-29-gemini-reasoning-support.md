# Gemini 推論サポートの実装

## 概要

Gemini API (Flashモデル等) が提供する推論内容 (`part.thought: true`) を Continue の GUI で表示可能にするための実装。

## 実装内容

- `packages/openai-adapters/src/apis/Gemini.ts` の `processStreamResponse` メソッドに推論状態管理 (`isThinking`) を導入。
- `part.thought === true` のパーツが開始される際に `<think>` タグを、終了する際に `</think>` タグをストリームに挿入するように変更。
- これにより、Continue GUI (`sessionSlice.ts`) が既存の推論表示ロジック（`<think>` タグの検知）を用いて Gemini の推論内容を表示できるようになった。

## 技術的詳細

- Gemini API は推論内容を `parts` 配列内の個別のオブジェクトとして `thought: true` フラグと共に返却する。
- GUI 側は `<think>` タグを期待しているため、アダプター層でこの変換を行う必要がある。
