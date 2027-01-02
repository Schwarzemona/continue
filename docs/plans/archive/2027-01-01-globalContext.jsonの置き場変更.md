---
name: globalContext.jsonの置き場変更
copyright: © 2026 Schwarzemona All rights reserved.
---

# globalContext.jsonの置き場変更

## テーマの目的

`~/.continue/index/globalContext.json` を `~/.continue/globalContext.json` へ変更し、既存ファイルの移行処理を導入する。

## テーマのコンテキスト

- `globalContext.json` のパスは `core/util/paths.ts` の `getGlobalContextFilePath()` で一元定義されている
- 実読み書きは `core/util/GlobalContext.ts` が同関数経由で行うため、定義元の変更で追随する
- 直接ハードコードしている箇所は `extensions/vscode/e2e/TestUtils.ts` のみ

## テーマの作業計画

- [x] （完了 2027-01-01）テーマ全体完了・コミット 30a1a0e54 / d3255c156
- [x] 参照箇所の調査（globalContext.json / getGlobalContextFilePath）
- [x] `core/util/paths.ts` で新場所へ変更 + 旧場所からの一度きり移行処理追加
- [x] `extensions/vscode/e2e/TestUtils.ts` のハードコードから "index" を除去
- [x] 移行処理の回帰テスト `core/util/paths.vitest.ts` を作成
- [x] 対象テスト実行（paths / GlobalContext: 21件パス）
- [x] 型チェック（core, extensions/vscode: パス）
- [x] core テストスイート全体の実行（2222件パス、81スキップ、失敗なし）
- [x] リント確認（変更ファイルうち core 側2ファイルはクリーン）
- [x] 既存リントエラー5件の修正（TestUtils.ts、コミット d3255c156）
- [x] コミット・プッシュ（Branch_main）

## テーマでの問題

- ~~`extensions/vscode/e2e/TestUtils.ts` に既存のリントエラー5件（48行目以降、本テーマの編集範囲外）~~ → 修正済み（cause添付2件、未使用catch変数除去2件、chaiの `.to.be.false` → `.to.equal(false)`）

## 問題に対し試行したこと

- e2eディレクトリには専用tsconfigがなく、vscodeのtsc:check対象外であるためリントで代替確認した
- リント5件修正後も eslint / prettier ともにクリーン

## このテーマで分かった情報

- `getIndexFolderPath()` はmkdirの副作用があるため、移行判定の旧パスは直接構成した
- coreテストは `test/vitest.setup.ts` でワーカー毎の `CONTINUE_GLOBAL_DIR` へ分離されている

## このテーマで新しく決めたこと

- globalContext.json は `~/.continue/` 直下に置く（旧index/配置からは自動移行）
