# ツールポリシーはresolveStaticToolPolicyの単一規則で判定する

## ui.toolSettingsは設定画面でしか初期化されない

`gui/src/redux/slices/uiSlice.ts` の `toolSettings` を書き込むのは設定画面の `ToolPolicyItem`(`addTool`)とポリシー変更(`setToolPolicy` / `toggleToolSetting`)のみ。エージェント実行フローは `toolSettings` を一切満たさない。新規環境では空 `{}` のまま(redux-persist の `createFilter("ui", ["toolSettings", ...])` で永続化されるのは「設定された後」だけ)。

そのため `toolSettings[name]` 単独参照はそのツールのポリシーを「未設定」と読み落とす。実際の解決は他の全箇所(`selectActiveTools`、`evaluateToolPolicies`)で次の優先順位を使っている。

```
toolSettings[name] ?? tool.defaultToolPolicy ?? DEFAULT_TOOL_SETTING(= allowedWithoutPermission)
```

このフォールバックを欠いた条件(旧 `handleApplyStateUpdate` の done 時 auto-accept 判定)が「自動承認でも承認/却下が出る」バグの本体だった。判定箇所は `gui/src/redux/selectors/selectToolCalls.ts` の **`resolveStaticToolPolicy(toolSettings, toolCallState)`** に一本化されており、新規のポリシー判定はこれを使う。`ToolCallState.tool`(= `setToolGenerated` で格納される Tool)に `defaultToolPolicy` があるため非同期なしで解決できる。

## 編集ツールの2段階(呼び出し/適用)と自動承認

- **呼び出し段階**: 上流の `evaluateToolPolicy` が `isEditTool`(edit_existing_file / single_find_and_replace / multi_edit)をポリシー設定に関係なく `allowedWithoutPermission` で即実行する。この評価結果は `toolSettings` に書き戻されない。
- **適用段階**: `handleApplyStateUpdate` が `applyState.status === "done"` で `resolveStaticToolPolicy === "allowedWithoutPermission"` を満たせば `acceptDiff` を自動送信し、VS Code 側が保存後に "closed" を返す("closed" の送出タイミングは 2026-12-18 のナレッジ参照)。
- 編集4ツール(`create_new_file` を含む)の `defaultToolPolicy` はすべて `allowedWithoutPermission` が既定。差分レビューを手動にしたい場合のみ設定画面で「手動承認」にする。

## ツールバー表示は selectPendingManualApplyStates

`LumpToolbar` は done 状態の適用があると `PendingApplyStatesToolbar`(承認/却下)を描画する。自動承認ツールは done→acceptDiff→closed の VS Code 往復中(保存秒数)だけ done が残るため、無対策だとボタンがちらつく。`selectPendingManualApplyStates` が「done のうち手動承認待ちだけ」を返し、次の例外は手動のまま残す。

- `toolCallId` なしの適用(チャットコードブロックの Apply)— 常に手動
- `canceled` のツール呼び出しに紐づく差分 — 自動 accept せず、ユーザーが却下できる経路を維持

`selectDoneApplyStates`(Chat.tsx が新規送信時に全 pending を rejectDiff するのに使用)は別物で、自動承認分も含めて従来どおり全 done を返す。両者を混同しない。

## e2eテストでのポリシー明示の定型

`EditToolScenarios.test.tsx` の ask-first シナリオのように「手動承認のボタン表示」を検証するには、`store.dispatch(setToolPolicy({ toolName, policy: "allowedWithPermission" }))` で明示する。既定が自動承認なので、既定状態に依存した ask-first テストは成立しない。`tools/evaluatePolicy` のモックは編集ツールには走らない(バイパスされる)ので効果がない。
