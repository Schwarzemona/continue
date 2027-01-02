---
name: GitHubリリースのfloating latestタグ
copyright: © 2026 Schwarzemona All rights reserved.
---

# GitHubリリースのfloating latestタグ

## テーマの目的

.github/workflows/main.yaml のリリース運用に、常に最新を指すfloatingタグ「latest」を追加する。

## テーマのコンテキスト

- 現在のreleaseジョブは `tag_name: ${{ github.ref_name }}` で `v1.2.*-vscode` タグのリリースのみを作成している。
- userは「最新」のような固定名タグでのリリースを希望。
- GitHub本体の「Latest release」機構（`/releases/latest`）はstableリリースに自動適用される。

## テーマの作業計画

1. releaseジョブに latest タグの強制移動ステップを追加
2. latest タグでのローリングリリース（prerelease指定、delete_assets）を追加
3. 編集内容の検証

## テーマでの問題

## 問題に対し試行したこと

## このテーマで分かった情報

- GitHubの「Latest release」ポインタは非prerelease・非draftの最新版に自動で付くため、floating "latest" タグのリリースは prerelease にして除外すべき。
- softprops/action-gh-release には `delete_assets: true` でアセットを差し替えられる。

## このテーマで新しく決めたこと
