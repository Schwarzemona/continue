---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 036: 圧縮 cutoff の role 制限を撤廃し、要約表示を全 role に広げる

## 状態

受理済み（2026-12-03）。**ADR 028 の決定 1 と `isSelectableCutoff` の契約を置き換える**。ADR 031 の探索方向（予算目処から後ろへ進み、後退は退路）は有効なまま、その前提となる predicate が本 ADR へ差し替わる。

## 背景

ADR 031 の探索反転後も、`isSelectableCutoff` は「assistant かつ直後が tool でない」位置しか認めなかった。role 制限が存在した理由は** UI 上の都合**（要約ボックスと「以前の会話を圧縮」区切り線が assistant item の `StepContainer` にしか描画されず、tool は `Chat.tsx` で `null`、user は `ContinueInputBox`）にすぎない。

実運用の黙々の tool 作業では history 末尾が `assistant(toolCalls) → tool` の連鎖で尽きることが多く、この連鎖に隙間が無ければ**前方探索は末尾まで到達し、後退でも predicate を通る assistant がexists しない** → `-1`（圧縮スキップ）が続き、100% 近辺で要約が表示されない問題が残った。

一方、context 整合性の観点では role は本質でないことが確認できた:

- cutoff item は summary carrier として compile 時に除外されるが、`constructMessages` は role "tool" の history 項目を元々スキップし、tool 出力は**親 assistant の `toolCallStates`** から再注入する
- よって cutoff が tool 項目でも user 項目でも API は破綻しない。**唯一の本質的制約は「cutoff の直後が tool であってはならない」**（親 assistant が除外され、未包含の tool 出力が要約にも context にも残らず失われる）

## 決定

### 1. `isSelectableCutoff` から role 制限を撤廃する

```ts
function isSelectableCutoff(
  history: ChatHistoryItem[],
  index: number,
): boolean {
  return (
    history[index] !== undefined &&
    index < history.length - 1 &&
    history[index + 1]?.message.role !== "tool"
  );
}
```

禁止するのは 2 点のみ:

- **直後が tool**（tool 出力の二重喪失。唯一の本質的制約）
- **cutoff が末尾項目**（`index < history.length - 1`。protected tail が空になり全履歴が summary carrier の後ろに消えるのを防ぐ。ADR 031 が許容した「cutoff = 末尾 assistant」はこれで不可になった）

### 2. 要約表示（box・生成中 indicator・区切り線）を全 role に広げる

- `Chat.tsx`: user / tool / thinking の history 分岐でも `ConversationSummary` を描画する（summary も loading も無ければ同 component が `null` を返すので通常時の見た目は不変）。tool 分岐の `return null` は廃止
- 区切り線「以前の会話を圧縮」は `StepContainer` から `ConversationSummary` 自身へ移行し、`findLastIndex(summary 付き history)` で latest carrier 判定して付随描画する。role によらず境界線が cutoff 位置に出る

## 影響

- プラス: 黙々の tool 連鎖中でも tool 末尾（連鎖の切れ目）がそのまま cutoff になり、沈黙作業中の自動圧縮が機能する。「会話の要約を生成中」indicator も tool cutoff 位置で可視になる。2026-11-30 knowledge の「summary は assistant に添付されて初めて視界に入る」は不要になった
- マイナス: 圧縮深度が増す（沈黙作業 fixture の cutoff が assistant 境界 10 → tool 末尾 9 へ変化し、要約対象が 1 項目増える）。区切り線が assistant step の間でなく tool step 间に出るため、見た目の归属が直感的でなくなる場面があり得る
- 手動圧縮（`ResponseActions`）は従来どおり assistant step 起点。role 非対応になったことで手動/自動の cutoff がどこに付いても UI は破綻しない
- 実機検証済み（2026-12-03、89% からの送信で発動、cutoff は assistant 境界、三人称・客観の要約が注入され会話が継続）
- テスト: `compactionCutoff.test.ts` 9 件（沈黙作業ケースの期待を `role === "tool"` の cutoff へ更新）、`autoCompaction.test.ts` 7 件（新規: `[user, assistant(tc), tool] ×10` の tool 連鎖履歴で cutoff role "tool"・直後 assistant・圧縮発動をアサート）が通過
