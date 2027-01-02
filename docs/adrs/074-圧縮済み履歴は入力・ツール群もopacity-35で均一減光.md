---
name: ADR-074 圧縮済み履歴は入力・ツール群もopacity-35で均一減光
copyright: © 2026 Schwarzemona All rights reserved.
---

# 074 - 圧縮済み履歴は入力・ツール群もopacity-35で均一減光

## 状態

受理済み(2026-12-22)

## 背景

会話圧縮後、assistant 本文 (`opacity-35`) と thinking (`opacity-50`) のみが減光され、
ユーザー入力・「Nつのルールを適用中」・ツール/ツールグループは濃いまま残っていた。
圧縮済みブロックと現役ブロックの視覚的境目が分かりにくいうえ、
減光境界も StepContainer は `index <= latestSummaryIndex`、thinking は `<` と不統一だった。

## 決定

「圧縮済みブロックはロールに関わらず同一の濃さで減光する」を描画規則とし、

1. ユーザー入力（`ContinueInputBox` 全体＝ルール適用中・コンテキスト一覧を含む）と
   ツール群（`ToolCallDiv` の単一/グループ双方）を assistant 本文と同じ `opacity-35` で減光する。
2. 境界は cutoff 自身を含む `index <= latestSummaryIndex` に統一する
   （cutoff も圧縮済みブロックの一部。要約ボックス・区切り線は減光しない）。
3. thinking の既存値 (`opacity-50` / `<` 境界) はこの決定では変更しない。統一は将来の検討事項。

## 影響

- プラス: 圧縮済み領域が一続きの薄いブロックとして知覚され、要約から後の現役会話の
  範囲が一目で分かる。減光境界の二重定義が入力・ツール側に増えず StepContainer と共有規則になる。
- マイナス: 圧縮済み履歴のツール行・入力の可読性が下がる（クリック操作は可能のまま）。
  thinking だけ濃度・境界が異なる例外が残るため、完全統一には thinking の値変更を要する。
