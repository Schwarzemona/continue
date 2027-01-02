---
name: GUI から core のトークン計測 module を実行時 import すると BPE 語彙がバンドルに混入する
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUI から core のトークン計測 module を実行時 import すると BPE 語彙がバンドルに混入する

## 事実

- `gui/src/util/compactionCutoff.ts` で `core/llm/countTokens` を import したところ、GUI のビルド成果物が `dist/assets/index.js` **9,533 kB / gzip 3,958 kB** まで膨張した。import 除去後は **3,234 kB**
- 原因は型 import ではなく**実行時（ESM）import** であること。Vite(rolldown) は実行時 import を追跡するため、`js-tiktoken` の BPE ボキャブラリと `llamaTokenizer` が GUI バンドルへまるごと取り込まれる
- core 側は正しいトークン数を持っている。`llm/compileChat` の response に `contextPerToken`(= contextUsage)が既に載っており、GUI は `state.session.contextPerToken[index]` として保持している

## 手順・パターン

- GUI で「トークン数」が必要な場面は **core が返す数値（`contextPercentage`）に委譲**する。GUI 側にトークナイザを持ち込まない
- core の安全バッファ定数（`MIN_RESPONSE_TOKENS` など）を GUI で使いたい場合は、**同じ値をローカルにミラー**し、コメントで「core の〇〇と同期対象」と明記する。同期はテストでなくレビューで守る前提
- 手動と自動で cutoff を決める式は**同一ヘルパー**（`selectCompactionCutoffIndex`）に寄せる。見積もり関数（文字数ベース: 全角 1 文字=1 トークン、半角 4 文字=1 トークン）は精度より単調性重視で足りる

## 副次知見

- `contextLength` を持たないモデルでは `contextPercentage` が返らないため、自動圧縮は発動しない。これは欠陥ではなく設計上の前提
- バンドル肥大の検知は diff レビューではなく `npm run build` の kB 出力比較で行う。GUI は `file:` 依存で core を参照するため、core の純粋な型 import と実行時 import の切り分けに注意

関連: ADR 028 `028-auto-compaction-cutoff-is-visible-assistant-step.md`
