---
name: CIチェック統合と自動リリース
copyright: © 2026 Schwarzemona All rights reserved.
---

# CIチェック統合と自動リリース

## テーマの目的

.github/workflows/pr-checks.yaml を main.yaml に統合し、Branch_main へのマージで
テスト全件成功後に自動でリリース（version 自動 bump → タグ push → build → release）まで行う。

## テーマのコンテキスト

- pr-checks.yaml は PR と Branch_main push の両方でチェックを実行していたが、リリースとは無関係だった。
- main.yaml の release は `on: release`（GitHub リリース作成時）のみで、タグ名は `v1.2.*-vscode` ゲート（本家残骸）で事実上不動だった。
- バージョンは extensions/vscode/package.json の `3.0.0`（ADR 004）。手で上げる運用は非現実的なので CI 自動 bump（案 A）を採用。
- versionCheck.js は stable リリースで minor 偶数を要求する（奇数 minor だと throw）。

## テーマの作業計画

1. pr-checks.yaml の全ジョブを main.yaml へ移植（PR / push / dispatch で実行）
2. check-version（versionCheck.js）→ bump-and-tag → build → release の連鎖を追加
3. bump は patch +1、タグは bump コミット自体に `v<M.m.p-vscode`（[skip ci] でループ回避）
4. 検証（js-yaml parse、prettier、needs 連鎖確認）

## テーマでの問題

- `on: release` 起点の旧設計では「テスト成功 → リリース」の連鎖を表現できない → チェーンを同一ワークフロー内に再構成し、
  タグプッシュによる release イベント起動ではなく、bump-and-tag の outputs を直接 build/release に渡す設計に変更。
- 連続マージで bump の競合（同一 version への二重 bump）が起こり得る → `concurrency` で ref 単位直列化。
- bump コミットの push がワークフローを再起動すると無限ループ → commit message に `[skip ci]`。

## 問題に対し試行したこと

- composite action（.github/actions/bump-and-tag）化を試みたが、bump コミット自体をタグ付けする手順と
  workflow outputs の受け渡しが複雑で、workflow 内インライン手順に一本化して削除した。

## このテーマで分かった情報

- GitHub Actions の needs は「needs が skip なら自身も skip」。bump-and-tag を `if: push` にすると
  build/release の needs 経由で自動的に PR / dispatch ではリリース経路が止まる（build/release 側にも `if: push` を明示）。
- require-all-checks-to-pass（alls-green）の `if: always()` は、失敗ジョブを alls-green に可視化させるために必須。
- GITHUB_REF_NAME で現在のブランチ名を取れる。push は `HEAD:refs/heads/<branch>` と `refs/tags/<tag>` を同時に行える。

## このテーマで新しく決めたこと

- リリース trigger は Branch_main への push のみ。workflow_dispatch はチェック+ビルドのデバッグ実行で、
  bump・タグ push・リリース作成は行わない（latest ローリングリリースも停止）。
- version は patch 進行のみ（minor は 0 のまま偶数不変条件を恒久満たす）。minor/major 進行が必要な時は手で package.json を更新し、
  versionCheck.js が偶数 minor を強制する。
- タグ命名は `v<version>-vscode`。check_release_name の `v1.2.*` ゲートは廃止。
- 検証コミット: 6386c4787（2026-12-01）

---

（以下、2026-11-22 の過去セッション記録。見出しは旧テーマ名の名残で、Floating latest タグ追加時のもの）

## （旧）GitHubリリースのfloating latestタグ

### （旧）テーマの目的

.github/workflows/main.yaml のリリース運用に、常に最新を指すfloatingタグ「latest」を追加する。

### （旧）テーマのコンテキスト

- 当時のreleaseジョブは `tag_name: ${{ github.ref_name }}` で `v1.2.*-vscode` タグのリリースのみを作成していた。
- userは「最新」のような固定名タグでのリリースを希望。
- GitHub本体の「Latest release」機構（`/releases/latest`）はstableリリースに自動適用される。

### （旧）作業計画

1. releaseジョブに latest タグの強制移動ステップを追加
2. latest タグでのローリングリリース（prerelease指定、delete_assets）を追加
3. 編集内容の検証

### （旧）分かった情報

- GitHubの「Latest release」ポインタは非prerelease・非draftの最新版に自動で付くため、floating "latest" タグのリリースは prerelease にして除外すべき。
- softprops/action-gh-release には `delete_assets: true` でアセットを差し替えられる。
