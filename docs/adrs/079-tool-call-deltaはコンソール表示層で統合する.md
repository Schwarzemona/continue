---
name: ADR-079 tool call deltaはコンソール表示層で統合する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 079 - tool call deltaはコンソール表示層で統合する

## 状態

受理済み(2026-12-22)。

## 背景

LLMログコンソールでは、ストリーミングのtool call deltaがdeltaごとに
「ツール呼び出し: {...}」の個別チャンクとして表示され、引数の断片が
数十ブロック並んで読みにくい。対策の候補は2つあった。

1. Coreのログ記録側でdeltaを統合し、生deltaを記録しない。
2. Coreの記録は生deltaのまま保ち、コンソールの表示(データ整形)層で統合する。

LLMログは実際のストリームを検証するためのデバッグ手段であり、
生データの忠実性には価値がある。

## 決定

Coreのログ記録(`processChatChunk` の `kind: "message"` 記録)は変更せず、
コンソール側のデータ層 `gui/src/hooks/useLLMLog.ts` の `appendItemsToLLMLog` で
統合する。

1. 同一interaction内で連続する同一ロールの `message` アイテムが双方 tool call を
   含む場合のみ、直前アイテムへマージする(ロール違い・tool callなしは統合しない)。
2. deltaマージは `gui/src/util/toolCallState.ts` の共通ユーティリティ
   `mergeToolCallDeltas` を使う(会話画面と同じ対応づけ規則)。
3. 統合後アイテムの timestamp は最初のdelta時点のまま据え置き、
   初トークン時刻などの集計を保護する。
4. 差し替えはcopy-on-writeで行い、`copyInteractionForMutation` は
   常に最終result groupをコピーする。

## 影響

- プラス: ログの生delta保持(デバッグ価値)を維持できる。プロトコル・Core変更が
  なく上流取り込みの衝突面が小さい。マージ規則は会話画面と共通化される。
  統合済みアイテムは1ブロックに収まり、ストリーミング中の表示も追随する。
- マイナス: コンソールのアイテム数は生ストリームと一致しなくなるため、
  「記録と表示が異なる」ことを理解しておく必要がある。copy-on-writeと
  timestamp保持の取り決めを崩すと集計値やmemo化描画が壊れる。
