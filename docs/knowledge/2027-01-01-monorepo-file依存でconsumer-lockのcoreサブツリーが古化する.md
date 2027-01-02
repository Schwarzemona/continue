---
name: monorepoのfile依存でconsumerロックのcoreサブツリーが古化する
copyright: © 2026 Schwarzemona All rights reserved.
---

# monorepoのfile依存でconsumerロックのcoreサブツリーが古化する

## 症状

- `npm audit` を core で実行すると 0 件なのに、core を `file:` 依存として持つ consumer（例: extensions/cli）で実行すると、core 由来の脆弱パッケージ（ws/tar/minimatch/node-forge 等）が旧版として報告される。
- audit JSON の `vulnerabilities.<pkg>.nodes` が `"../../core/node_modules/<pkg>"` を指す。
- consumer の `package-lock.json` に `"../../core/node_modules/tar": { "version": "8.1.7" }` のように**旧版スナップショット**が残っている。実物理 `core/node_modules/tar` は修正済み（例: 8.2.4）で不一致。

## 原因

- 各パッケージは独立 npm プロジェクトで、`file:` 依存で結ばれるが `node_modules` と `package-lock.json` は個別。
- linked（file:）依存のサブツリーは、consumer の install 時に consumer の `overrides` で解決される。core 自身の `overrides` は core を root として install したときだけ効く。
- consumer の incremental `npm install` は、linked core のサブツリーを「up to date」とみなし、lock の古いスナップショットを書き換えない。core 側の lock を直しても consumer lock は追随しない。

## 対処

1. core の `overrides` を修正版へ更新して `npm install`（core audit を 0 にする）。
2. consumer 側では、**ネスト済み scoped override** を使う。cli は元々 `"overrides": { "core": { "domutils": ..., "css-what": ..., "parse5": ... } }` の形を持っていた。ここに tar/ws/engine.io-client/minimatch/@isaacs/nonrecursive-glob-match/node-forge を追加する。これが linked core サブツリーの解決に効く正しい機構。
3. それでも consumer lock の phantom が更新されない場合、`package-lock.json` と `node_modules` を削除してクリーン `npm install` し、lock を再生成する。core version bump（1.1.0→1.1.1）だけではトリガーにならないことを確認済み。

## 補足

- 直接 devDependency と override が同一パッケージ名で衝突すると `EOVERRIDE` になる（例: cli の `minimatch`）。直接依存の版を override と揃えると解消。
- GitHub Dependabot がデフォルトブランチで報告する件数（例: 54）は npm audit のローカル件数と一致するとは限らない。修正は機能ブランチに入れて PR マージするとデフォルトブランチのカウントに反映される。
