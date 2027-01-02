---
name: 自動圧縮が走らない主原因は context 量でなく cutoff 探索の方向（tool 連鎖で -1 になる）
copyright: © 2026 Schwarzemona All rights reserved.
---

# 自動圧縮が走らない主原因は context 量でなく cutoff 探索の方向

## 事実

- 自動圧縮の発動条件は 2 段階ある。`AUTO_COMPACT_THRESHOLD`（0.9）で `tryAutomaticCompaction` に入り、その後 `selectCompactionCutoffIndex` が `-1` を返すと**何も起きない**
- `selectCompactionCutoffIndex` は末尾予算で保護目処を決めたあと、`isSelectableCutoff`（assistant かつ直後が tool でない）を満たす位置へ**境界を寄せる**。assistant(toolCalls) と tool が交互に並ぶ連鎖では連鎖内部がすべて不適格なので、**選べる位置まで大きく戻る距離がそのまま保護末尾の増加**になる
- 増加した保護末尾が `MIN_USEFUL_COMPACT_RATIO`（available の 0.6）を越えると `-1`。つまり **tool 連鎖が長い session ほど「100% でも圧縮されない」**。context 量ではなく境界の所在が支配因子である
- 境界目処から**後ろへ**（新しい方へ）探すと、同じ連鎖でも保護末尾を詰めて圧縮が成立する。巨大な tool 出力（実測 11,250 token 規模）も cutoff より前なら summary へ呑み込まれ、末尾に保護されて圧縮不能だった旧来の一連の失敗が消える
- 再圧縮の間隔は `MIN_ITEMS_BETWEEN_SUMMARY_AND_CUTOFF`（4 項目）が担保している。毎ターンの summary 再生成は起きない
- 自動圧縮の呼び出しは `streamNormalInput.ts` の 1 本のみ（compile 後・生成要求直前）。`streamResponseAfterToolCall.ts` には無いので、**user ターンを伴わない tool loop 中は閾値超過でも圧縮が走るまで待たされる**。tool loop 中の超過は core 側の prune が吸収する

## 手順・パターン

- autoCompaction が発火しない session を解析するときの手順:
  1. `contextLength` と `contextPercentage`（core の `llm/compileChat` が返す実測）で発動条件を満たすか確認する
  2. 満たすのに圧縮されないなら `selectCompactionCutoffIndex` が `-1` を返している。どの guard（`history.length < 2` / 境界無し / 保護末尾 0.6 超過 / 再圧縮間隔 4 未満）で落ちたか切り分ける
  3. history の末尾 role 列（`assistant`/`tool` の並び）を確認し、`isSelectableCutoff` が通る index がどこに存在するか数える
- 境界選択系のテストで使う fixture は、role を index の偶奇で自動的に決める helper を**明示上書き**する。偶奇だけで期待 index を計算すると、意図しない role になって assert が別の原因で壊れる
- 末尾 budget を測るとき tool role の item は 0 計数（`constructMessages` が assistant の `toolCallStates` から再注入するため）。tool 出力の大きさは **parent assistant の `toolCallStates.output`** 側で計上される

## 関連

- ADR 028（cutoff は表示可能な assistant step／predicate による分断防止）
- ADR 031（境界探索は後ろへ進む。028 の決定 1 を置き換え）
- `gui/src/util/compactionCutoff.ts`、`gui/src/util/compactionCutoff.test.ts`、`gui/src/redux/thunks/autoCompaction.test.ts`
