---
name: jetbrains-dead-code-removal
copyright: © 2026 Schwarzemona All rights reserved.
---

# JetBrains/IntelliJ 死んだコードの除去

## テーマの目的

VS Code 拡張のみのフォークにおいて、JetBrains/IntelliJ 前提の死んだコードを除去し、コードベースの健全性を回復する。

## テーマのコンテキスト

- `isJetBrains()` は常に false を返す（`getLocalStorage("ide") === "jetbrains"` が成立しない）
- JetBrains 専用プロトコルメッセージが型定義に残存
- `OSRContextMenu`、`useIsOSREnabled` はこのフォークで機能しない
- `verify_uri_logic.mjs` はデバッグ用一時スクリプト

## テーマの作業計画

1. `core/verify_uri_logic.mjs` を削除
2. `core/protocol/ideWebview.ts` から jetbrains メッセージを除去
3. `core/protocol/webview.ts` から `jetbrains/setColors` を除去
4. `core/config/types.ts` から `postIntellijMessage` を除去
5. `core/index.d.ts` から `postIntellijMessage` を除去
6. `gui/src/util/index.ts` から `isJetBrains()` と `isShareSessionSupported()` を除去
7. `gui/src/hooks/useIsOSREnabled.ts` を削除
8. `gui/src/components/OSRContextMenu.tsx` を削除
9. `gui/src/context/IdeMessenger.tsx` の JetBrains 分岐を除去
10. `isJetBrains` を import している全ファイルから参照を除去しロジックを簡略化
11. `core/protocol/passThrough.ts` の IntelliJ コメントを除去
12. `extensions/vscode/scripts/prepackage.js` のコメントアウト済み IntelliJ コードを除去
13. 型チェックでエラーがないか確認

## テーマでの問題

- `extensions/vscode/scripts/utils.js` に JetBrains へのビルド成果物コピーが**コメントアウトされず現役で残っていた**。このフォークでは `extensions/intellij/` が存在しないため、ビルドスクリプトが実行時に失敗する可能性があった
- `isJetBrains()` の除去に伴い、`getAltKeyLabel` や `useContext(IdeMessengerContext)` などの import が未使用になる箇所が多かった

## 問題に対し試行したこと

- 全 `isJetBrains()` 参照箇所を grep で特定し、常に false 前提でロジックを簡略化
- プロトコル型定義から jetbrains メッセージを除去後、そのメッセージを使用していた `useWebviewListener` 呼び出しも削除
- `setDocumentStylesFromLocalStorage(false)` は no-op だが、関数自体は他 IDE 対応の将来性を考え残した

## このテーマで分かった情報

- `config_schema.json` の `x-intellij-html-description` は JSON Schema の拡張プロパティで、VS Code では無視される。削除は不要
- `gui/src/util/localStorage.ts` の `ide: "vscode" | "jetbrains"` 型は localStorage の既存データ互換のため残した
- `gui/public/fonts/JetBrainsMono/` はフォント名であり JetBrains IDE とは無関係

## このテーマで新しく決めたこと

- `isJetBrains()` / `isShareSessionSupported()` はこのフォークでは廃止。将来 JetBrains 対応する場合は git history から復元可能
- `core/util/` と `core/utils/` の命名不統一は別テーマで対応する
