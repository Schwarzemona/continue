---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 038: 推論強度は GUI 限定でモデル単位に永続化し、強度対応 provider へ budget を送らない

## 状態

受理済み（2026-12-05）

## 背景

推論の ON/OFF は電球アイコンのトグル（`session.hasReasoningEnabled` + `ui.reasoningSettings`）で GUI 化されていたが、推論の深さを決める effort はコード内に `"medium"` へハードコードされていた（`BaseLLM.streamChat` の `modifyChatBody` 直前、`OpenAI._convertArgs`、`OpenAI._convertArgsResponses` の3箇所）。強度を調整できるようにするには設定の置き場所を決める必要がある。

`packages/config-yaml/src` に `reasoningEffort` は存在せず（grep で0件）、config.yaml へ項目を増やすと fork の上流乖離（divergence）とスキーマ変更を伴う。一方 `reasoningSettings` は `uiSlice` のモデル単位マップ + redux-persist で既に永続化の実装型がある。

また GUI は推論 ON時に `reasoningBudgetTokens` の既定 2048 を注入していたが、effort で深さを制御する provider へ budget と effort を同時に送るのは意味が重複する。

## 決定

### 1. 設定は GUI（ツールバー）のみ。config.yaml は変更しない

型は `core/index.d.ts` に置くが、`packages/config-yaml/src` のスキーマは追加しない。

```ts
// core/index.d.ts
export type ReasoningEffort =
  "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export interface BaseCompletionOptions {
  ...
  reasoningEffort?: ReasoningEffort;
}
```

### 2. セッション中の選択値は `sessionSlice`、モデル単位の保存値は `uiSlice`

- `sessionSlice`: `reasoningEffort?: ReasoningEffort` と `setReasoningEffort`
- `uiSlice`: `reasoningEffortSettings: { [modelTitle: string]: ReasoningEffort }` と `setReasoningEffortSetting({ modelTitle, effort })`
- `store.ts` の永続化フィルタへ `"reasoningEffortSettings"` を追加（`reasoningSettings` と同じ扱い）
- `ParallelListeners` がモデル選択時に保存値を復元し、対応一覧（ADR 039）に無い値は `undefined` に戻す

### 3. UI は電球トグルの直後に Listbox を置く

`InputToolbar` で `{hasReasoningEnabled && <ReasoningEffortSelect />}`。選択肢のラベルは provider の公式英文名そのまま（`minimal` 等）とし、ToolTip は `推論強度`。見た目はモデル選択（`ModelSelect`）に揃える（`ListboxButton` の既定背景を継承し `border-none` / `text-description` のみ上書き、文字サイズは `useFontSize(-2)`）。

### 4. 強度で制御する provider には budget を送らない

```ts
// gui/src/redux/thunks/streamNormalInput.ts
if (getSupportedReasoningEfforts(model).length) {
  // 強度で推論を制御する provider に budget を送らない。
  // 未設定であれば core 側で従来の "medium" になる。
  reasoningOptions.reasoningEffort = reasoningEffort;
} else if (model.underlyingProviderName !== "ollama") {
  reasoningOptions.reasoningBudgetTokens =
    model.completionOptions?.reasoningBudgetTokens ?? 2048;
}
```

- 強度対応（`openai` / `anthropic` / `gemini`）: effort のみ。既定値は core 側 `resolveReasoningEffort` が `"medium"` を返すため、従来挙動は保たれる
- ollama: 従来どおり budget を送らない
- 強度非対応 provider: 従来どおり budget 既定 2048

## 影響

- プラス: 設定の手順が「電球 ON → 強度を選ぶ」だけで、config.yaml の編集も再ビルドも不要。モデルごとに記憶され、モデルを切り替えるとそのモデルの値が復元される。`buildReasoningCompletionOptions` を export したことで、GUI 側で body 決定ロジックを直接テストできる（`streamNormalInput.test.ts` 6件）
- マイナス: 設定が UI 完結なので、headless / CLI / config 配布で強度を固定できない。fork 独自の UI 追加のため上流取り込み時に `InputToolbar.tsx` と `InputToolbar/` の乖離（divergence）が増える。budget 既定の撤回は強度非対応 provider 以外は挙動変更になる
- テスト: `gui` の `streamNormalInput.test.ts` 6件が通過（強度指定→effort のみ / 強度未設定→`reasoning: true` のみ / 非対応 provider→budget 2048 / ollama→budget なし / OFF→両方なし / 未設定セッション→options そのまま）

関連: ADR 039、ADR 040、ナレッジ `2026-12-05-guiのモデル単位設定はuislice-mapとpersist-filterで持つ.md`
