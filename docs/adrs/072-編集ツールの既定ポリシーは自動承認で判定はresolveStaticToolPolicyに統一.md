---
name: 編集ツールの既定ポリシーは自動承認で判定はresolveStaticToolPolicyに統一
copyright: © 2026 Schwarzemona All rights reserved.
---

# 072 - 編集ツールの既定ポリシーは自動承認で判定はresolveStaticToolPolicyに統一

## 状態

受理済み(2026-12-22)

## 背景

編集ツールは呼び出し段階で常に自動実行される(上流の `evaluateToolPolicy` が `isEditTool` をポリシー設定に関係なく `allowedWithoutPermission` で実行)一方、差分適用完了(done)時の自動 acceptDiff とツールバーの承認/却下表示は `ui.toolSettings[name] === "allowedWithoutPermission"` の単独参照で判定していた。`ui.toolSettings` は設定画面でしか初期化されないため通常は空であり、自動承認のはずの編集ツールで「承認」「却下」ボタンが残り、自動 accept 設定時もしばらく表示されたまま(ちらつき)だった。また `editFile` / `createNewFile` の `defaultToolPolicy` は自動承認へ変更済みだったが、`multiEdit` / `singleFindAndReplace` は `allowedWithPermission` のまま取り残され、フォーク内で不整合があった。

## 決定

- 編集4ツール(`edit_existing_file` / `single_find_and_replace` / `multi_edit` / `create_new_file`)の `defaultToolPolicy` はすべて `allowedWithoutPermission`(自動承認)を既定とする。差分レビューを望むユーザーは設定画面で「手動承認」へ変更する。
- 適用完了(done)時の自動 acceptDiff とツールバーの承認/却下表示は、`resolveStaticToolPolicy`(user設定 > ツールの `defaultToolPolicy` > `DEFAULT_TOOL_SETTING`)という単一の解決規則で判定する。`ui.toolSettings` 単独参照は禁止し、`selectActiveTools` / `evaluateToolPolicies` と同じ優先順位を保つ。
- ツールバー表示には `selectPendingManualApplyStates`(done のうち手動承認待ちのみ)を使う。送信時に全 pending を reject する `selectDoneApplyStates` は従来どおり別セレクタとする。
- キャンセル済みツール呼び出しに紐づく差分は自動 accept せず、ツールバーに承認/却下を残して手動解決の経路を維持する。

## 影響

### プラス

- 設定画面を開いたことのない環境でも編集ツールの適用が自動で完了し、承認/却下ボタンが表示されない。
- done→closed の往復中もツールバーにボタンがちらつかない。
- ポリシー解決が1関数に集約され、判定箇所間の不整合が再発しにくい。
- 4ツールの既定ポリシーが揃い、設定画面の表示(自動承認/手動承認)と実動作が一致する。

### マイナス

- 既定ではエージェントの編集がユーザーレビューなしで確定する。差分レビューには設定画面で明示的に「手動承認」へ変更する手順が必要。
- 「手動承認」設定でも呼び出し段階は自動実行される(上流バイパス維持)ため、手動制御は差分適用段階のみという設計を文書で理解する必要がある。
- 手動承認を前提とした既存テスト・ドキュメントは `setToolPolicy` でポリシー明示が必要(本テーマで `EditToolScenarios.test.tsx` を追従済み)。
