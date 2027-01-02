---
name: 自動圧縮の全role cutoff化と要約systemプロンプト
copyright: © 2026 Schwarzemona All rights reserved.
---

# 自動圧縮の全role cutoff化と要約systemプロンプト

## テーマの目的

「assistant がずっと作業を続けている（沈黙の tool ループ）ときに自動圧縮が走らない」問題へ対処し、ツールロールでも要約が正常に目視できるように、cutoff の role 制限を撤廃する。あわせて要約生成に固定の system プロンプトを付与する。テーマ「自動圧縮の切れ目探索」（2026-12-02、ADR 031）の続編。

## テーマのコンテキスト

- ADR 031 で探索方向は反転済みだが、`isSelectableCutoff` は依然「assistant かつ直後が tool でない」を要求していた
- 調査により、role 制限の理由は **UI 上の都合**（`ConversationSummary` が `StepContainer` にしか描画されない）であると判明。context 整合性では role は本質でなく、唯一の本質制約は「cutoff の直後が tool だと tool 出力が要約にも context にも残らず失われる」ことだった（tool 出力は `toolCallStates` で保持され、tool history 項目は `constructMessages` でスキップされる）
- assistant+tool 連鎖が末尾まで続く history では前方探索も後退も predicate を通らず `-1`（圧縮中止）が続いていた

## テーマの作業計画

1. `isSelectableCutoff` から role 制限を撤廃し、「直後 ≠ tool」「末尾項目を cutoff にしない」だけ残す
2. `Chat.tsx` の user / tool / thinking 分岐に `ConversationSummary` を描画。区切り線を `StepContainer` から `ConversationSummary` 自身へ移行
3. 既存テストの期待を新契約へ更新し、tool 連鎖の回しテストを追加
4. 要約 system プロンプト（案 A: 固定）を `compactConversation` に追加
5. 再ビルドして実機で 90% 超えを待ち、発火を観測

## テーマでの問題

- 「silent tool loop のテスト」の期待値が role 制限撤廃で変化（assistant 境界 10 → tool 末尾 9）。トークン見積もりを再計算して更新した
- 「cutoff = 末尾項目」选ぶと保護末尾が 0 になる問題（ADR 031 が許容していた挙動）に、新ガード `index < history.length - 1` で対応した
- multi_edit の old_string が重複して失敗（末尾 `});` が一意でない）→ 文脈含めて再実行で解消

## 問題に対し試行したこと

- 実機検証は「context を 78% → 85% → 89% と積み增し、89% からの送信で発動観察」という対人テストを並行実施。cutoff は assistant 境界に付き（この会话は tool 連鎖で尽きていなかったため）、三人称・客観の要約が注入され会話が継続することを確認
- 空 thinking 項目が carrier になった取りこぼしを `Chat.tsx` 側で塞いだ

## このテーマで分かった情報

- 自動圧縮の cutoff は手動（assistant step 起点）と違い任意 role になり得る。UI の role 前提が選択 layer に漏れていた構造が根本原因
- `ConversationSummary` は summary も loading も無ければ null を返すため、全 role 分岐へ无条件で置いて見た目への影響は無い
- 要約 system プロンプト追加後、`conversationCompaction.vitest.ts` の capture テストで message 構成（system 先頭・compactionPrompt 末尾）を固定できる

## このテーマで新しく決めたこと

- **cutoff の role 制限は撤廃**。禁止は「直後が tool」「末尾項目」のみ（ADR 036、ADR 028 contract を置き換え）
- **要約 box・生成中 indicator・区切り線は全 role の cutoff に描画する**。区切り線は latest carrier 自身の `ConversationSummary` が付随描画
- **要約 system プロンプトはコード固定（案 A）**。設定項目は不作成（ADR 037）
- ADR 031 が許容した「cutoff = 末尾項目」は新ガードで不可にした

## 残課題

- tool ループ経路（`streamResponseAfterToolCall`）に閾値判定を置くかは未決のまま（前テーマから継続）
- 区切り線が tool step 间に出る見た目の直感性は、運用で違和感を観測したら再検討
- cutoff selection layer と表示 layer の結合（carrier 概念の独立化）は未着手
