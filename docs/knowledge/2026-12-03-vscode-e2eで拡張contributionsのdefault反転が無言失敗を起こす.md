# VS Code e2e で拡張 contributions の default 反転が無言失敗を起こす

テーマ「CI-e2e失敗調査」で確定した因果連鎖と診断の勘所。

## 根本原因の連鎖(Autocomplete e2e のゴーストテキスト不出力)

1. telemetry 全削除コミット `bc79e3740` が `extensions/vscode/package.json` の `continue.enableTabAutocomplete` / `continue.enableNextEdit` の contributions `default` を true→false に**巻き添え反転**していた。
2. default false → 拡張起動時 `setupStatusBar(Disabled)`(ステータスバーに薄い `⊘Continue`)。
3. → `ContinueCompletionProvider.provideInlineCompletionItems` の入口で `getStatusBarStatus() === Enabled` ゲートにより**無言 return null**。
4. → ゴーストテキストが永久に出ない。エラー通知もログもない**サイレントかつ決定的な失敗**なので、テストは全試行で同じ失敗をする(不安定性ではない)。

## 勘所

- e2e で補完・ゴーストテキスト系のテストだけが赤く、エラー通知が無い場合は、**コードより先に package.json の contributions default と statusBar の見た目(⊘ vs Activate)** を確認するのが最短。
- 大規模削除コミット(telemetry 削除等)は package.json の無関係な既定値を巻き添えで変え得る。`git log -L "/continue.enableTabAutocomplete/,+5:extensions/vscode/package.json"` で該当キーの default 変更履歴を一発で特定できる。
- 拡張の activate 失敗/ core ハングを疑う症状には注意。provider 登録・loadConfig 解決・activate 完了が全て正常でも、入口ゲートだけで無言に沈む。

## 検証手法(決定的実験)

- CI 由来の実 vsix を保持しておき、`.test-extensions/` のインストール済み拡張の package.json の default だけ戻して `npm run e2e:local` を実行 → symptom が消え 2 passing。因果がこの 1 行に限定された。

## 参照

- コミット: `bc79e3740`(原因)、`ef40774c4`(修正: default を true に巻き戻し)
- テーマ: `.continue/themes/archive/2026-12-03-CI-e2e失敗調査.md`
