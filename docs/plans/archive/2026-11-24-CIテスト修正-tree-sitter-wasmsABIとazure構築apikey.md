---
name: CIテスト修正-tree-sitter-wasmsABIとazure構築apikey
copyright: © 2026 Schwarzemona All rights reserved.
---

# CIテスト修正-tree-sitter-wasmsABIとazure構築apikey

## テーマの目的

GitHub Actions の core チェックで失敗している 14 件（3 スイート）を解消し、`npm test` / `npm run vitest` を緑に戻す。

## テーマのコンテキスト

CI ログの失敗は 3 グループ:

1. `edit/lazy/deterministic.test.ts`（10 件）と `indexing/chunk/code.test.ts`（2 件）: tree-sitter の言語パーサがロードできず `Failed to load parser`。
   - 再現: ローカルでも同じ。CI 固有ではない。
   - 根本原因: `web-tree-sitter@0.27` の `getDylinkMetadata` はカスタムセクション名が `"dylink.0"` の wasm をmust(`failIf(name2 !== "dylink.0")`、メッセージなし＝空の Error)。`tree-sitter-wasms@0.1.13` の wasm は旧仕様 `"dylink"` のみで非互換（`build(deps): upgrade Node to 26.13.1 and bump major deps` で 0.21→0.27 に上げた際に入り込んだ回帰）。
   - 替代 wasm パッケージ調査: `@vscode/tree-sitter-wasms` は npm レジストリに存在せず 404。`@s-h-a-d-o-w/tree-sitter-wasms@1.0.5`（tree-sitter-cli 0.27 ビルド、2026-09 公開、Unlicense）が web-tree-sitter 0.27.2 で全 27 言語ロード・parse 成功を実測。`@repomix`(17 言語)はカバレッジ不足、`@cursorless`(44 中 missing 8)も不足。
2. `llm/index.test.ts`（2 件）: 「default context length」が apiKey 無しで Azure を構築 → openai 7.x が `Missing credentials` で throw。ADR 012 の決定（Azure は構築時 throw を許容、素通し）に照らし、**テスト側がダミー apiKey を渡す**方向で修正する。

## テーマの作業計画

1. core/package.json: `tree-sitter-wasms` を `@s-h-a-d-o-w/tree-sitter-wasms@^1.0.5` に置換。
2. core/util/treeSitter.ts: テスト時の wasm パスを `node_modules/@s-h-a-d-o-w/tree-sitter-wasms/out` に変更（バンドル時 `__dirname/tree-sitter-wasms` は維持）。
3. extensions/vscode/scripts/prepackage.js と utils.js: wasm コピー元を新パッケージパスへ更新（コピー先 `out/tree-sitter-wasms` は不変）。
4. core/llm/index.test.ts: context length テストの構築に `apiKey: "test-api-key"` を追加。
5. core で `npm install`（ロック更新）→ 失敗 3 ファイルの jest 実行 → 全 jest + vitest → `tsc:check`。

## テーマでの問題

- web-tree-sitter 0.27 が要求する `dylink.0` 形式の wasm を提供する维护済み npm パッケージが公式には存在しない（`tree-sitter-wasms` は 0.1.13 が最終、`@vscode/tree-sitter-wasms` は npm レジストリに不在＝404）。
- `@s-h-a-d-o-w/tree-sitter-wasms` はコミュニティ製のスコープ違いフォークであり、依存元として信頼できるかの判断が必要。

## 問題に対し試行したこと

- web-tree-sitter 0.27.2 で `Language.load(path)` と `Language.load(Uint8Array)` を実測 → 両方空 Error。ソース確認で `dylink.0` 必須と確定。
- web-tree-sitter 0.24.7 へダウングレード案 → CJS/`Parser.Language` 形式で import 書き直しコスト大。旧 dylink 対応だが不採用。
- wasm 代替 4 パッケージを npm tarball で取得し、必要 27 言語のカバレッジと web-tree-sitter 0.27.2 でのロードを実測 → `@s-h-a-d-o-w` のみ全通过。

## このテーマで分かった情報

- web-tree-sitter 0.25 以降は言語 wasm の `dylink.0`（新 emscripten/tc 0.25 系ビルド）を要求する。tree-sitter-wasms（最終 0.1.13）はそれに未対応で恒久レガシー。
- CI は `scripts/build-packages.js` で packages の dist をビルド済みにする（dist はコミットされていない）。openai-adapters を触る場合は再ビルド不要で CI に反映される。ローカルテストは既存 dist を参照するので再ビルドが必要。

## このテーマで新しく決めたこと

- 言語 wasm の供給元を `@s-h-a-d-o-w/tree-sitter-wasms@^1.0.5` に置換する（tree-sitter-cli 0.27 / web-tree-sitter 0.27 系でビルドされ、`dylink.0`・ABI15 準拠。文件名 `tree-sitter-<lang>.wasm` と `out/` 構成は旧パッケージと互換で、差し替えは import パス変更のみ）。
- CI のバンドル先名は `out/tree-sitter-wasms` のまま据え置く（runtime の `__dirname/tree-sitter-wasms` 参照を変えないため、コピー元パスのみ更新）。
- llm/index.test.ts の context length テストは構築時 throw を避けるため `apiKey: "test-api-key"` を渡す。ADR 012 の「Azure は構築時 throw を許容」決定は変更しない（プロダクションコードは不変）。

## 検証結果（2026-11-23）

- 対象 3 スイート（jest）: `Test Suites: 3 passed` / `Tests: 198 passed`（ deterministic 10 + code 2 + azure 2 の失敗が解消）。
- core 全体 jest: 840 passed / 1 failed ＝ `walkDir.test.ts「should skip symlinks」` の `EPERM: symlink`（Windows のシンボリックリンク作成権限。CI の Linux では PASS する既存の環境固有失敗、本変更と無関係）。
- core 全体 vitest: 1618 passed / 47 failed。内訳は全て Windows 固有の既存失敗と判定:
  - `RootPathContextService.vitest.ts`(43): `path.join(workspaceDir(URI), ...)` が `生成した不正なパス` を生成 → NTFS は `:` をパスに使えず ENOPROTOOPT。Linux は `:` を許すため相対ディレクトリ `core/file:/tmp/...` として作成され PASS（動作は不当だがテストは緑）。upstream main と同一コードで、bump 以前からの問題。
  - `resolveWorkingDirectory.vitest.ts`(3): 「on Unix」テストが Unix 前提。`runTerminalCommand.vitest.ts`(1): 同系の環境前提。
- 型チェック（tsc）・eslint（変更ファイル）・prettier --check: 全通過。
- CI 見通し: jest ステップが緑になり vitest まで進行、vitest の Windows 固有失敗は Linux では発生しないため core-checks は緑の見込み。

## 残課題

- `RootPathContextService.vitest.ts` の URI のまま `path.join` するテスト設計（Windows でローカル vitest を失敗させる）。testUtils で `localPathOrUriToPath(workspaceDir)` に直せば Windows でも緑になるが、upstream と差分になるため今回は見送り。ユーザーの判断待ち。
- `@s-h-a-d-o-w/tree-sitter-wasms` の長期的信頼性（必要なら自建スクリプト化して供給元を差し替えられる状態にしておく）。

## テーマの完了（2026-11-24）

- コミット: `c276a85ff` `build(deps): swap tree-sitter wasm supplier`（ブランチ Branch_main、6 ファイル变更。コア jest 3 スイート緑で検証済み）。`.continue/` 配下はリポジトリ外のためコミット対象外。
- 記録: ADR 015「言語 wasm の供給元を @s-h-a-d-o-w/tree-sitter-wasms フォークへ切替」を受理済みで作成。ナレッジ `.continue/knowledge/2026-11-24-web-tree-sitter-dylink0-requirement.md` を作成。
- テーマファイルを `2026-11-24-CIテスト修正-tree-sitter-wasmsABIとazure構築apikey.md` として archive へ移動。
