# client編集ツールのapplyライフサイクルと実行時直列化キュー

## 編集ツールの完了シグナルは apply 状態の closed

`edit_existing_file` / `single_find_and_replace` / `multi_edit` は client 側実装（`gui/src/util/clientTools/*Impl.ts`）で呼ばれ、`{ respondImmediately: false }` を返す。つまり impl の return は「適用完了」ではなく、真正的な完了は VS Code 側の diff handler が送る `updateApplyState` の `closed` を待つ。

フロー:

1. `callToolById` が impl を実行 → `applyForEditTool` dispatch → `applyToFile` RPC
2. VS Code 側 `ApplyManager.applyToFile` → `VerticalDiffManager.instantApplyDiff`（search-and-replace 系は全ファイル書き戻しで即適用）
3. diff 適用後 `done`、accept 後に `closed` が GUI に届く
4. `handleApplyStateUpdate`（`gui/src/redux/thunks/handleApplyStateUpdate.ts`）が `closed` で `acceptToolCall` と `streamResponseAfterToolCall` を発火し、ここで初めて LLM へ再開が渡る

agent モードでツール設定が `allowedWithoutPermission` の場合、`done` 受理時に `acceptDiff` が自動で post される。

## 同一ターンのツール呼び出しは Promise.all で並列実行される

`streamNormalInput.ts` のツール実行ステップ（ステップ4）は、自動認可されたツール呼び出しを `Promise.all` で並列ディスパッチする。編集ツールをこのまま並列実行すると、各 impl が同じ古いファイル内容を読んで全ファイル書き戻しするため lost update が起きる（「編集に成功しました」で反映されない事故の実因）。

## 実行時直列化キュー（editToolQueue）

`gui/src/util/clientTools/editToolQueue.ts` が toolCallId キーの Promise チェーンキューで、編集ツールのみ直列化する。

- **acquire**: `callToolById` がツール実行前に取得（`setToolCallCalling` 後）
- **release**: `handleApplyStateUpdate` の `closed`、`cancelToolCallThunk`、即時応答（エラー）時の `callToolById` のいずれか
- キュー待機中にキャンセルされた場合、acquire 後に `status !== "calling"` を確認して解除・return する

これにより次の編集呼び出しの `readFile` は前編集の適用完了後内容を読む。

## 関連する落とし穴

- `preprocessToolCallArgs`（権限審査前の前処理）も編集前にファイルを読むが、審査で待ちが入るため正しさは impl 側の実行時再読み取りに依存する（`multiEditImpl.ts` のコメント参照）
- `ApplyManager` / `VerticalDiffManager` は `vscode.window.activeTextEditor` を後から取得するため、GUI 直列化の及ばない経路（code block apply 等）と編集ツールを同時進行させると混線しうる
- キューはモジュールレベルのグローバル状態。テストでは全 acquire の release を忘れず、テストファイル間は vitest の分離で隔離される
