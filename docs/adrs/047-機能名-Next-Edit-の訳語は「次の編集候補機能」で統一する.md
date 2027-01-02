# ADR 047: 機能名 "Next Edit" の訳語は「次の編集候補機能」で統一する

## 状態

受理済み（2026-12-06）

## 背景

Next Edit 機能 (タブ自動補完の延長で次の編集箇所を提案する機能) の名称が箇所によって「Next Edit」「次の編集」「次の編集の提案」と混在していた。`extensions/vscode/package.json` の `continue.enableNextEdit` の markdownDescription で「次の編集候補機能」が先行訳として存在しており、ユーザーがこの訳への統一を指示した。

## 決定

1. 表示文字列における機能名 "Next Edit" は「次の編集候補機能」で統一する。
2. 適用範囲: `package.json` の command titles (「Continue: 次の編集候補機能を切り替え」等)、警告文 (`VsCodeExtension.ts` の非対応警告)、ボタンラベル (「次の編集候補機能を無効化」)、ステータスバーの自動補完メニュー (`statusBar.ts` の定数2個)、console 文言 (`NextEditWindowManager.ts`、ただし ADR 046 により console は英語へ復元済み)。
3. 識別子は原文を保持する: 設定キー `enableNextEdit`、コマンドID (`continue.toggleNextEditEnabled` 等)、コード中の型・変数名、コメント、デバッグ用コマンド title (`Log Next Edit Outcome`)。

## 影響

- プラス: 設定画面・コマンドパレット・通知で機能名が一致し、ユーザーが同一機能だと追跡できる。先行訳 (markdownDescription) と衝突しない。
- マイナス: 訳語が長いため、ボタン・トーストがやや冗長になる。上流の英語 UI 更新時に訳語対応の手作業での維持が必要。
- 検証: gui・core 側に "Next Edit" の文字列表示が無いことを grep で確認済み (2026-12-06)。

## 関連

- ADR 046 (console は英語保持。本決定の console 適用分は差し戻し済み)
- テーマファイル: `.continue/themes/archive/2026-12-06-日本語化.md`
