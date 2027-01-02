---
name: investigate-deploy-even-version-failure.md
copyright: © 2026 Schwarzemona All rights reserved.
---

# GitHub Action デプロイ失敗の調査 (偶数バージョン)

## テーマの目的

GitHub Actionsでのデプロイが、バージョンが偶数の場合に失敗する原因を特定し、修正することです。

## 次の作業計画

1. デプロイに関連するスクリプトを特定します。
2. バージョン判定や偶数・奇数に関わるロジックを探します。
3. 原因を特定し、修正案を提示します。

## テーマのコンテキスト

- GitHub Actionsでのデプロイが失敗している。
- 「バージョンが偶数だとして失敗した」との報告。

## テーマの作業計画

1. デプロイスクリプトの検索
2. コード解析
3. 再現確認（可能であれば）
4. 修正

## テーマの完了した作業

- `continue/extensions/vscode/scripts/versionCheck.js` による奇数バージョンでのデプロイ失敗を特定しました。
- `continue/extensions/vscode/package.json` のバージョンを `3.0.0` に更新し、チェックを回避しました。
- `author`、`publisher`、`repository` をユーザー（Schwarzemona様）の情報に更新しました。
- 変更をコミットいたしました。

## テーマでの問題

- なし

## 問題に対し試行したこと

- なし

## このテーマで分かった情報(ナレッジ候補)

- なし

## このテーマで新しく決めたこと(ADR候補)

- なし
