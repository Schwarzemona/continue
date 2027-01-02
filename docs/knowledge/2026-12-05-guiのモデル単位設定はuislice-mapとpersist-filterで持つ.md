---
name: guiのモデル単位設定はuislice-mapとpersist-filterで持つ
copyright: © 2026 Schwarzemona All rights reserved.
---

# guiのモデル単位設定はuislice-mapとpersist-filterで持つ

## 事実

- モデル単位の UI 設定は `gui/src/redux/slices/uiSlice.ts` の `{ [modelTitle: string]: 値 }` マップで保持し、`gui/src/redux/store.ts` の永続化フィルタにキーを足すだけで localStorage へ載る

```ts
// uiSlice.ts
export type ReasoningSettings = { [modelTitle: string]: boolean };
export type ReasoningEffortSettings = { [modelTitle: string]: ReasoningEffort };

setReasoningEffortSetting: (
  state,
  action: PayloadAction<{ modelTitle: string; effort: ReasoningEffort }>,
) => {
  state.reasoningEffortSettings[action.payload.modelTitle] = action.payload.effort;
},
```

```ts
// store.ts の persist 対象
createFilter("ui", [
  "toolSettings",
  "toolGroupSettings",
  "ruleSettings",
  "reasoningSettings",
  "reasoningEffortSettings",
]),
```

- セッション有効中の「今選んでいる値」は `sessionSlice`（例: `session.reasoningEffort`）に置き、`uiSlice` のマップは**モデル単位の保存値**として分離する。復元は `gui/src/hooks/ParallelListeners.tsx` がモデル選択時に行う
- 復元時は対応する一覧と突合して、一覧に無い保存値は `undefined` に戻す（provider 変更・一覧変更で不正な値が復活しない）

```ts
// ParallelListeners.tsx
const supportedEfforts = getSupportedReasoningEfforts(chatModel);
const savedEffort = chatModel?.title
  ? reasoningEffortSettings[chatModel.title]
  : undefined;
dispatch(
  setReasoningEffort(
    savedEffort && supportedEfforts.includes(savedEffort)
      ? savedEffort
      : undefined,
  ),
);
```

- 復元 effect の依存配列に保存マップを含め忘れると、設定変更後に既存セッションへ反映されない

## 手順・パターン

- 新しいモデル単位設定を追加する順序: (1) `uiSlice` にマップと setter、(2) `store.ts` の `createFilter("ui", [...])` へキー追加、(3) 選択値を `sessionSlice`、(4) `ParallelListeners` で復元＋対応値突合、(5) 変更時にマップへ書き込むコンポーネント、(6) `renderWithProviders` に `ParallelListeners` が入った harness でテスト
- GUI の単体テストでモデルを注入するには `gui/src/util/test/render.tsx` の `addAndSelectChatModel({ title, provider, model, underlyingProviderName })` を使う（`setConfigResult` が `configSelectedModel` を導出するため、`updateConfigSelectedModel` を単独で呼んでも反映されない）

関連: ADR 038 `038-gui-persist-effort-selection-and-remove-default-budget.md`、ナレッジ `2026-11-30-GUIからcoreのトークン計測moduleを実行時importするとBPE語彙がバンドルに混入する.md`
