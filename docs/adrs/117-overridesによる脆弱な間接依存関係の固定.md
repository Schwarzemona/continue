---
name: 脆弱な推移依存はoverridesでピン留めする
copyright: © 2026 Schwarzemona All rights reserved.
---

# 117. 脆弱な推移依存はoverridesでピン留めする

## 状態

提案中

## 背景

npm audit / GitHub Dependabot が複数の脆弱な推移依存を報告する（ws, tar, minimatch, glob, js-yaml, node-forge, axios, engine.io-client, @isaacs/nonrecursive-glob-match など）。これらは直接依存ではなく、`file:` 依存で結ばれたモノレポの各パッケージ（core, gui, extensions/vscode, extensions/cli, packages/openai-adapters）の node_modules に散在する。直接依存のメジャーを上げるわけにはいかず、かつテストツール（c8/mocha/test-exclude/vscode-extension-tester）の low は `glob` 経由の連鎖で、個別のダウングレードを強いられる。どう対処し、どう維持するかの統一方針が必要。

## 決定

- 脆弱な推移依存は、各パッケージの `package.json` の `overrides` で修正版へピン留めする（fork 既存の慣習を踏襲）。
- `file:` 依存で consumer 側に出る分は、consumer のネスト済み scoped override（`"overrides": { "core": { ... } }`）でピン留めする。
- 直接 devDependency と override が衝突する場合は、直接依存の版を override に合わせて `EOVERRIDE` を回避する。
- consumer lock の core サブツリー・スナップショットが古化して phantom が残る場合は、lock と node_modules を削除してクリーン install で lock を再生成する。
- 変更後は audit の 0 件化に加え、型チェック（tsc --noEmit）とテスト（vitest）で回帰確認する。

## 影響

- プラス: 直接依存の破壊的変更を避けつつ脆弱性を解消できる。テストツール群の low は `glob` 一本のピン留めで連鎖解消でき、ダウングレード不要。方針が統一され再現性が出る。
- マイナス: `overrides` の版が古くなると再び脆弱範囲に入るため、監査のたびに点検が要る。モノレポ構造ゆえ core 修正だけでは consumer の audit 表示が消えず、lock 再生成という追加手順が必要。ピン留めが実依存の要求範囲と不整合になると `invalid` 表示やインストール失敗の余地がある。
