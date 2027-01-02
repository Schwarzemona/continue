# ADR 028: 自動コンテキスト圧縮の cutoff は表示可能な assistant step に限定し、assistant+tool 連鎖を分断しない

## 状態

受理済み（2026-11-30）。ただし**決定 1 と `isSelectableCutoff` の contract は ADR 031（探索方向）を経由して ADR 036 に置き換え済み**（role 制限は撤廃され、「直後が tool でない」「末尾項目を cutoff にしない」のみが残った）。決定 2・3は有効。

## 背景

自動圧縮（`gui/src/redux/thunks/streamNormalInput.ts` の `tryAutomaticCompaction`）は、`gui/src/util/compactionCutoff.ts` の `selectCompactionCutoffIndex` が token 予算で決めた index を cutoff にする。一方、会話圧縮の表示（要約ボックスと「以前の会話を圧縮」区切り線、生成中の box）は assistant item の `StepContainer` にしか乗らない。tool role は `Chat.tsx` で `null`、user は `ContinueInputBox` である。

実機で「89% 付近から context が下がって圧縮されたはずなのに、生成中の箱も生成後の要約も画面に見えない」という報告があった。調査の結果、**手動圧縮は `ResponseActions`（assistant step の UI）からしか呼ばれないため cutoff が常に assistant** であるのに対し、**自動圧縮の cutoff は任意の role になり得る**ことが真因だった。要約自体は `constructMessages` が index によらず注入するため機能しており、*表示だけが不可視*だった。

さらに cutoff item は summary carrier として compile 時に除外されるため、cutoff の直後に tool result が残ると parent assistant が除外され、**orphan tool result** が会話へ残る恐れもあった。

## 決定

### 1. cutoff は「表示可能で分断しない assistant」に限定する

`compactionCutoff.ts` に `isSelectableCutoff` を置き、予算計算で得た保護目処から該当 assistant へ寄せる（方向は ADR 031 で変更）。

```ts
function isSelectableCutoff(
  history: ChatHistoryItem[],
  index: number,
): boolean {
  return (
    history[index]?.message.role === "assistant" &&
    history[index + 1]?.message.role !== "tool"
  );
}
```

- ~~**前へ寄せる案は不採用**~~（ADR 031 で撤回）。predicate を通るので連鎖は分断せず、orphan tool も残らない
- 該当がなければ `-1`（圧縮スキップ）

### 2. 圧縮利得の判定は cutoff 確定後の実測で行う

後方寄せで保護末尾は増えるため、`MIN_USEFUL_COMPACT_RATIO` の判定は境界ループ途中の `tailTokens` ではなく、cutoff 確定後に `cutoff + 1` 以降を累積した `protectedTokens` で行う。

### 3. 履歴 fixture は user/assistant 交互

`compactionCutoff.test.ts` / `autoCompaction.test.ts` の履歴生成を user/assistant 交互に変更し、新規ケース「token 境界が assistant+tool 連鎖に落ちる場合、連鎖を保持して assistant 境界へ寄せる」を追加（cutoff は assistant、`cutoff + 1` は tool でない）。

## 影響

- プラス: 手動と自動で cutoff の意味論が一致し、区切り線と要約ボックスが必ず可視になる。orphan tool result の発生も同時に防止。表示条件が predicate として明示され、暗黙の role 前提が消える
- マイナス: 保護末尾が増えるぶん圧縮利得は小さくなる。短い session ではスキップ（`-1`）が増える。修正前に tool 位置へ保存された既存 session の要約は今後も箱として表示されず、migration は入れていない（`useDeleteCompaction` で削除して再圧縮が唯一の手当て）
- テスト: `compactionCutoff.test.ts` 8 件 + `autoCompaction.test.ts` 6 件が通過。表示 layer の条件を unit test が模倣している形なので、`Chat.tsx` の role 分岐を変えるときは同時に追う
