# ADR 015: 言語 wasm の供給元を @s-h-a-d-o-w/tree-sitter-wasms フォークへ切替

## 状態

受理済み（2026-11-24）

## 背景

`build(deps): upgrade Node to 26.13.1 and bump major deps`（e63ae8967）で `web-tree-sitter` を 0.21→0.27 に引き上げた結果、core の jest 12 件（`edit/lazy/deterministic.test.ts` 10 件、`indexing/chunk/code.test.ts` 2 件）が `Failed to load parser` で失敗した。web-tree-sitter 0.25 以降は言語 wasm のカスタムセクション `"dylink.0"` を必須とし、`tree-sitter-wasms@0.1.13`（最終版、開発停止）の wasm は旧 `"dylink"` のみで恒久的に非互換だからである。VS Code 由来の `@vscode/tree-sitter-wasms` は npm に存在せず（404）、公式の移行先は無い。

## 決定

- 言語 wasm の供給元をコミュニティフォーク **`@s-h-a-d-o-w/tree-sitter-wasms@^1.0.5`** に置換する。採用理由は実測に基づく:
  - tree-sitter-cli 0.27 / web-tree-sitter 0.27 ベースのビルドで `dylink.0`・ABI 準拠。0.27.2 で必要な全 27 言語のロード・parse に成功。
  - `out/tree-sitter-<lang>.wasm` というファイル構成は旧パッケージと互換（core 内の import パスと vscode packaging のコピー元のみ変更で済む）。
  - 同時調査した `@repomix`（17 言語）・`@cursorless`（8 言語欠け）・`@2h2d`（11 言語欠け）はカバレッジ不足で不採用。
- バンドル後の実行時ディレクトリ名 `out/tree-sitter-wasms` は変更しない（`core/util/treeSitter.ts` の非テスト時 `__dirname/tree-sitter-wasms` 参照を維持し、差分をコピー元に限定する）。
- web-tree-sitter の 0.22/0.24 へのダウングレードは採らない。フォークは既に 0.25+ の named export / `Node` 改名済み API へコードを適合させており、UMD・`Parser.Language` 形式への逆戻りは変更範囲が過大。
- wasm を自前でビルドするpipeline（tree-sitter CLI で 27 言語再コンパイル）も今は作らない。必要になったら供給元差替え用の自前ビルドスクリプトとして別途導入する。

## 影響

- プラス: CI の core-checks が緑に戻る見込み（ローカル再現 12 件が解消、検証済み）。パーサ依存のインデックス・edit・autocomplete 機能が実行時にも正常動作。
- マイナス: 無名コミュニティスコープパッケージへの依存。信頼性はオーナーの監視に依存する（フォーク放棄時は自前ビルドか別フォークへの再切替が必要）。ライセンスは Unlicense（問題なし）。
- 検証: 2026-11-23〜24 に失敗 3 スイート（`llm/index.test.ts` の Azure 2 件を含む修正込み）で `Test Suites: 3 passed`、core 全体 jest 840 passed（残り 1 件は Windows の symlink 権限のみ）、`tsc --noEmit` / eslint / prettier 全通過。コミット `c276a85ff`。
- 関連: ナレッジ `.continue/knowledge/2026-11-24-web-tree-sitter-dylink0-requirement.md`、ADR 012（同じ bump 由来で同時に解消したAzure側の決定）。
