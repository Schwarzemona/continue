---
name: appliedRuleIndexはfull history基準でhistoryOffsetを加算する
copyright: © 2026 Schwarzemona All rights reserved.
---

# appliedRuleIndexはfull history基準でhistoryOffsetを加算する

## 事実

- `gui/src/redux/util/constructMessages.ts` の `constructMessages()` が返す `appliedRuleIndex` は、消費側 `setAppliedRulesAtIndex` で `state.history[index]` に直接書き込まれる。したがって **full history 基準の index** でなければならない
- 自動圧縮後は conversationSummary より後の履歴だけが `filteredHistory` に入ることがあり、そのまま `filteredHistory` 内の相対 index を返すとルールが古いメッセージに誤記録される。症状は「長い会話の後半で RulesPeek の『つのルールを適用中』表示が消える」で、原因は表示側 `RulesPeek.tsx` ではなく `constructMessages.ts` 側
- 修正形はオフセット加算:

```ts
// constructMessages.ts
const historyOffset = fullHistory.length - filteredHistory.length;
// ルール記録対象は filteredHistory 内の index + historyOffset
appliedRuleIndex = historyOffset + index;
```

## 手順・パターン

- 履歴をフィルタしてインデックスを返す関数を増やすときは、必ず「どの配列基準の index か」を返り値のドキュメントと型コメントに明記し、フル履歴基準へ正規化する
- 回帰テストは「要約ありの履歴で最新のユーザーメッセージにルールが付く」ケースを構造的に持つ（`gui/src/redux/util/constructMessages.test.ts` に例）

関連: テーマ `archive/2026-12-05-GUI違和感解消.md`（#11）、ナレッジ `2026-12-01-自動圧縮はtool連鎖でcutoffが遠のきskipされる.md`
