---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 031: 自動圧縮の cutoff 探索は assistant+tool 連鎖を抜けて後ろへ進む

## 状態

受理済み（2026-12-01）。**ADR 028 の決定 1（「前へ寄せる案は不採用」）を置き換える**。028 の決定 2・3 および `isSelectableCutoff` の契約は有効なまま。

## 背景

実運用で「assistant が黙々とツール作業を続けると、context が 100% に達しても自動圧縮が走らないことがある」という報告があった。原因は `selectCompactionCutoffIndex` の探索方向にあった。

- 末尾予算から得た保護目処 `protectedStart - 1` を初期値とし、**index を下げる方向**（より古い方）で `isSelectableCutoff` を満たす位置を探していた
- 黙々とツール作業を行うケースでは history が `assistant(toolCalls) → tool → assistant(toolCalls) → tool ...` の連鎖になる。`isSelectableCutoff` は「assistant かつ直後が tool でない」位置しか認めないため、連鎖の内部はすべて不適格で、探索は連鎖の手前まで大きく戻る
- 大きく戻れば保護末尾（`cutoff + 1` 以降）が膨張し、`MIN_USEFUL_COMPACT_RATIO`（0.6）の判定で `-1` となり**圧縮自体が中止**される。`MIN_ITEMS_BETWEEN_SUMMARY_AND_CUTOFF`（4）でも skip が増える
- つまり ADR 028 が「連鎖分断と orphan tool を防ぐ」として採用した後方（古い方）探索自体が、連鎖の長い session で圧縮の機会を潰していた

ユーザーの運用感「手動で要約するときは直近まで要約する」は、連鎖を跨いで cutoff を後ろへ取る動作そのものである。

## 決定

### 1. 探索は初期値から**後ろへ**（新しい方へ）進み、無ければ前へ戻る

```ts
let cutoffIndex = protectedStart - 1;
while (
  cutoffIndex < history.length - 1 &&
  !isSelectableCutoff(history, cutoffIndex)
) {
  cutoffIndex++;
}
if (!isSelectableCutoff(history, cutoffIndex)) {
  // 後ろに分断しない境界が無い場合のみ、前へ戻して探す
  while (cutoffIndex >= 0 && !isSelectableCutoff(history, cutoffIndex)) {
    cutoffIndex--;
  }
}
```

- 連鎖にぶつかったときは**保護末尾を詰める**方向を選ぶ。巨大な tool 出力であっても cutoff より前なら summary へ呑み込まれる
- 後退は「後ろに境界が1つもない」場合の退路として残す。ADR 028 で追加した「連鎖を保持して assistant 境界へ寄せる」ケースは退路側で維持され、テストも通る
- 定数（`AUTO_COMPACT_THRESHOLD` 0.9 / `TAIL_BUDGET_RATIO` 0.25 / `MIN_USEFUL_COMPACT_RATIO` 0.6 / `MIN_ITEMS_BETWEEN_SUMMARY_AND_CUTOFF` 4）は**変更しない**。下限などの新定数も追加しない

### 2. 分断防止は探索方向でなく predicate で担保する

`isSelectableCutoff` を両方向で適用するため、前方探索でも cutoff は「assistant かつ直後が tool でない」位置にしか落ちない。028 が前方探索を退けた理由（連鎖分断・orphan tool）は成立しない。

## 影響

- プラス: 黙々作業型 session（連鎖が末尾まで続く）で圧縮が走るようになる。末尾に巨大な tool 出力がある場合、保護末尾がそれを吞んで `-1` になる旧挙動が消え、1 回の圧縮で 1 万 token 規模の利得が出る。保護対象は「送信された直後の user メッセージ」など末尾の数項目に収まり、手動圧縮の感覚と一致する
- マイナス: 保護末尾が小さくなるため、**直近の数 step がそのまま（逐語的に）残らない**ことがある。要約の粒度が損失の支配的な要因になる。退路が発火した場合は旧来どおり保護末尾が膨らみ `-1` になり得る
- 契約変更: 「保護末尾単体が過大なら -1」は廃止し、`cutoff を後ろへ取り出力ごと要約へ含める` へ差し替えた（`compactionCutoff.test.ts` 9 件、`autoCompaction.test.ts` 6 件が通過、2026-12-01）
- 未観測: 後退発火の頻度、`MIN_ITEMS_BETWEEN_SUMMARY_AND_CUTOFF` による skip 率。実運用で観測してから次を決める
