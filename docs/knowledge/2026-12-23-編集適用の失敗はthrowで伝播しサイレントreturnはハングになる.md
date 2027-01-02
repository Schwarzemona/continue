# 編集適用の失敗はthrowで伝播しサイレントreturnはハングになる

## 伝播契約

VS Code 側の webview メッセージハンドラ（`VsCodeMessenger.onWebview`）で例外が throw されると、`webviewProtocol.ts` がそれを捕捉して `status: "error"` の応答に変換する。GUI 側 `applyForEditTool`（`gui/src/redux/thunks/handleApplyStateUpdate.ts`）は error 応答を受けるとツール呼び出しを errored 化し、`handleApplyStateUpdate` 経由で `closed` を合成して **editToolQueue のロックを解除**する。

したがって `ApplyManager` / `VerticalDiffManager` の編集適用経路は、失敗時に**必ず throw する**ことが正しい完了処理を GUI に届ける唯一の道である。

## サイレントreturnの破滅性（2026-12-23 修正済み）

以下の箇所が失敗時に `return`（エラー応答も `updateApplyState` も出さない）していた。`applyToFile` RPC は「成功」で終わるため、GUI は `closed` を永久に待ち、編集ツールロックが解除されず**後続の全編集が詰まった**:

- `ApplyManager.applyToFile`（アクティブエディタなし）、`handleExistingDocument`（config・apply/chat モデルなし）
- `VerticalDiffManager.streamDiffLines` / `instantApplyDiff` / `streamEdit`（エディタなし、ハンドラ作成失敗）

すべて throw 化済み。`applyToFile` では対象ファイル URI と activeTextEditor の不一致検証（`uri-js` の `URI.equal`）も追加され、誤ファイルへの適用を防止している。

## Promise と直列化フラグの教訓（openEditorAndRevealRange）

`extensions/vscode/src/util/vscode.ts` の `openEditorAndRevealRange` は旧実装で

1. `openTextDocument`/`showTextDocument` 失敗時に resolve も reject もしない Promise を返した
2. モジュールレベルの直列化フラグ `showTextDocumentInProcess` が失敗時に `true` のまま残留し、以後の**全ファイル開きが while ループで永久待機**した
3. 待ちループの `setInterval` が clear されずリークした

async/await + try/finally で「失敗は reject、フラグは常に解除」に統一。**「失敗を握りつぶして解決しない Promise」は例外より悪い**（例外は回復経路があるが、未解決 Promise は上位のエラー処理を全て不発にする）。

## 空ドキュメント適用の保存契約

`handleEmptyDocument`（空ファイルへの適用）は差分レビューを経ないため、エージェントツール（`toolCallId` あり）では挿入後 `document.save()` する。保存しないとターミナル等ディスクを読むツールが古い空ファイルを見る。なお trim 後空の「空白のみ」ファイルでは残留空白が残る辺境ケースが未修正で残る。
