# ADR 014: GitHub Actions のバージョン方針 — 公式 action は最新メジャー、外部 action は SHA 固定

## ステータス

受理済み（2026-11-22 にリモート CI / リリース経路の緑を確認）

## コンテキスト

フォーク元（continuedev/continue）から引き継いだ GitHub Actions の action 参照が二重に陳腐化していた。

1. `pr-checks.yaml` / `main.yaml` は `checkout@v6` / `setup-node@v6` / `cache@v5` 等で、2026-11-15 時点の最新（`checkout@v7.0.1` / `setup-node@v7.1.0` / `cache@v6.1.0`）より 1 メジャー古い。
2. `.github/actions/*/action.yml`（composite action）は `setup-node@v4` / `cache@v4` / `upload-artifact@v4` / `download-artifact@v4` のままで、workflows と同一 action の major が_workflow内と composite 内で食い違っていた。原因は Dependabot の構造上の制約であり、`package-ecosystem: github-actions` の `directory: "/"` は `.github/workflows` とリポジトリ直下の `action.yml` のみを走査するため、composite action は監視対象外である。
3. 外部 action（`re-actors/alls-green`、`softprops/action-gh-release`）はタグ・ブランチ名で参照しており、タグ書き換えによるサプライチェーンリスクに無防備だった。特に `re-actors/alls-green@release/v1` は**ブランチ参照**であり、参照先がDaily に変わり得る。
4. `softprops/action-gh-release` の v2 系最終版 v2.6.2 は Node 20 ランタイム依存で、GitHub Actions の Node 20 廃止により v3（Node 24）への移行が実質必須だった。
5. `gradle/actions` には advisories GHSA-chpw-2mqm-95cc（CVSS 8.1、3.0.0〜6.4.0 が影響）がある。参考にした `setup-gradle` 利用ジョブ `run-jetbrains-tests` は `4d847b88c` で無効化済みだったが、composite action `run-jetbrains-tests/action.yml` は workflows から参照されない孤児ファイルとして 148 行残存していた。

決定すべき事項は、（a）バージョン参照の粒度（メジャー固定か SHA 固定か）、（b）Dependabot の監視外にある composite action を誰が更新するか、（c） JetBrains 系の CI 資産を本フォークで維持するか、であった。

## 決定

1. **バージョン参照の方針を分ける**。GitHub 公式 action（`actions/checkout` 等、`github.com/actions/*`）は最新メジャーの `@vN` で依存する。外部（非 GitHub 公式）action はコミット SHA で固定し、SHA にはコメントでバージョンと確認日を併記する。
2. **composite action の更新は Dependabot に期待しない**。`.github/actions/**` を含め、GitHub Actions 参照の棚卸しを人手で定期的（四半期など）に行う。更新時は `git grep` で `.github` 配下の `uses:` を全数確認し、参照の偏り（同一 action の major 混在）を残さない。
3. **SHA は推測で書かない**。upstream のリリース確認を GitHub API 経由で行ってから固定する。annotated tag は `git/tags` API の `object.sha`（コミット SHA）を使い、`git/refs/tags` API が返す tag オブジェクト SHA を `uses:` に書いてはいけない。ブランチ参照は commits API で HEAD を解決する。
4. **JetBrains 関連の CI 資産は本フォークでは維持しない**。ジョブが無効化された以上 composite action も削除する（`run-jetbrains-tests/action.yml` を削除）。再導入する場合は、不要パッケージ削除の別テーマで方針を決め直す。
5. 破壊的変更は**実ファイル照合で影響有無を確認してから**受け入れる。`setup-node@v7` の `NODE_AUTH_TOKEN` エクスポート削除については、リポジトリ全体で参照 0 箇所・`.npmrc` 不在を確認して無影響と判定した。

## 結果

- プラス: workflows と composite action で同一 action の major が揃い、依存関係の理解が単純化。`gradle/actions` 脆弱性への露出は composite 削除により消滅。外部 action のタグ書き換えリスクが排除され、依存の監査がコミット単位で可能。`softprops/action-gh-release` v3 移行により Node 20 廃止時のリリース破綻を回避。
- マイナス: 外部 action の SHA 固定は Dependabot も更新しないため、upstream の新リリース・新脆弱性の検知が完全に人間依存になる。composite action の陳腐化も構造的には解消しておらず、定期監査という運用コストが恒久的に発生する。`@vN` 参照は major 単位で破壊的変更を自動で取り込むため、公式 action 側の変更（ESM 移行、キャッシュ挙動変更等）を追う必要がある。
- 検証: 9 ファイルすべてが `js-yaml` で parse できること、`git grep` で `.github` 配下の `uses:` が `checkout@v7` / `setup-node@v7` / `cache@v6` / `upload-artifact@v7` / `download-artifact@v8` に統一されていること、`run-jetbrains-tests` 参照が 0 件であることを確認。リモートで `pr-checks` の全ジョブと `main.yaml` の `workflow_dispatch`（`build` → `release`）が緑であることを確認済み（2026-11-22、user 確認）。
- 備考: CI の prettier ジョブは `.yaml` / `.yml` を対象外にしているため、`.github` の YAML 整形警告（変更前から 5 ファイル）は CI を失敗させない。ローカルの lint 実行時とは挙動が食い違う。

## 関連

- コミット: `bceb1cae1 chore: bump GitHub Actions versions and pin external actions`（2026-11-15）
- ナレッジ: `.continue/knowledge/2026-11-22-github-actions-version-pinning.md`
- テーマファイル: `.continue/themes/archive/2026-11-22-github-actionsバージョン統一.md`
