---
name: github-actionsバージョン統一.md
copyright: © 2026 Schwarzemona All rights reserved.
---

# テーマ

GitHub Actions バージョン統一

## テーマの目的

フォーク元（continuedev/continue）から引き継いだ GitHub Actions の action 参照を最新メジャーバージョンへ統一し、composite action が Dependabot の監視対象外であるがために古いままで放置されている構造上の欠陥を解消する。併せて外部 action を SHA で固定し、JetBrains テスト用の composite action を削除する。

## 次の作業計画

- なし（このテーマでの作業は完了）。検証結果は「テーマの完了した作業」参照。

## テーマのコンテキスト

- 対象ファイル: `continue/.github/workflows/pr-checks.yaml`、`continue/.github/workflows/main.yaml`、`continue/.github/actions/*/action.yml`
- **Dependabot の走査範囲**: `package-ecosystem: github-actions` の `directory: "/"` は `.github/workflows` とリポジトリ直下の `action.yml`/`action.yaml` のみを対象とする。`.github/actions/**/action.yml`（composite action）は監視対象外であり、upstream でも古いままで放置されている。git 履歴上も workflows の bump PR は多数あるが、`.github/actions` 配下の最終更新は `9e65f8213` 頃で止まっている。
- 変更前のバージョン: workflows は `checkout@v6` / `setup-node@v6` / `cache@v5` / `upload-artifact@v7` / `download-artifact@v8`、composite actions は `setup-node@v4` / `cache@v4` / `upload-artifact@v4` / `download-artifact@v4` / `setup-java@v4.5.0` / `gradle/actions/setup-gradle@v3` / `AnimMouse/setup-ffmpeg@v1`
- 2026-11-15 時点の最新: `checkout@v7.0.1` / `setup-node@v7.1.0` / `cache@v6.1.0` / `upload-artifact@v7.0.2` / `download-artifact@v8.0.2` / `setup-java@v6.3.0` / `gradle/actions@v6.4.1` / `setup-ffmpeg@v1.2.5`
- `gradle/actions` は advisories GHSA-chpw-2mqm-95cc（CVSS 8.1、fork PR 経由で `GITHUB_TOKEN` が流出し得る）が 3.0.0〜6.4.0 を含む。ただし `setup-gradle` を使っていた `run-jetbrains-tests` はジョブ自体が `4d847b88c` で無効化済み。
- `run-jetbrains-tests/action.yml` は workflows から参照されていない孤児ファイルであった（`git grep` で参照 0 件を確認済み）。

## テーマの作業計画

1. workflows の action 参照を最新メジャーへ引き上げる
2. composite actions の action 参照を最新メジャーへ引き上げる
3. 外部 action（`re-actors/alls-green`、`softprops/action-gh-release`）を SHA で固定する
4. `run-jetbrains-tests/action.yml` を削除する
5. YAML として parse できることと、CI の prettier 対象外であることを検証する

## テーマの完了した作業

- `pr-checks.yaml`: `checkout@v6`→`@v7`（13箇所）、`setup-node@v6`→`@v7`（2箇所）、`cache@v5`→`@v6`（5箇所）、`re-actors/alls-green@release/v1`→`@b5b5b37504aa4183270bd3d855c52a67f212be35`（`release/v1` ブランチの 2026-08-21 時点 HEAD）
- `main.yaml`: `checkout@v6`→`@v7`（4箇所、コメント内含む）、`setup-node@v6`→`@v7`（1箇所）、`softprops/action-gh-release@v2`→`@8a0cd651e5b2365bd640854a3fa5dfc70e4875f3`（v3.0.4 のコミット SHA）
- `build-vscode-extension/action.yml`: `setup-node@v4`→`@v7`、`cache@v4`→`@v6`（計6箇所）
- `setup-packages/action.yml`: `setup-node@v4`→`@v7`、`cache@v4`→`@v6`（計3箇所）
- `setup-component/action.yml`: `setup-node@v4`→`@v7`、`cache@v4`→`@v6`（計5箇所）
- `run-vscode-e2e-test/action.yml`: `setup-node@v4`→`@v7`、`cache@v4`→`@v6`、`download-artifact@v4`→`@v8`、`upload-artifact@v4`→`@v7`（計7箇所）
- `run-jetbrains-tests/action.yml` を削除（148行、`setup-java`・`gradle/actions`・`setup-ffmpeg` への参照も同時に消滅）
- 検証: Node の `js-yaml` で対象9ファイルすべてが parse できることを確認（全ファイル OK）
- 検証: `git grep` で `.github` 配下の `actions/*` 参照がすべて `checkout@v7` / `setup-node@v7` / `cache@v6` / `upload-artifact@v7` / `download-artifact@v8` に統一されたことを確認
- 検証: `run-jetbrains-tests` への参照が `.github` 内に 0 件であることを確認
- 検証: `npx prettier --check ".github/**/*.yaml" ".github/**/*.yml"` で警告が出る5ファイルは変更前から同一（わたくしの編集で新規に増えた警告は 0 件）
- 検証: CI の prettier ジョブは `**/*.{js,jsx,ts,tsx,json,css,md}` のみを対象とし `.yaml`/`.yml` を含まないため、既存の整形警告は CI を失敗させない
- 一時ファイル（`logs/_main_before.yaml` 等）の削除
- `dependabot.yml` から存在しない `dtolnay/rust-toolchain` の `ignore` 設定を削除（現状は `github-actions` / `directory: "/"` / daily schedule のみ）
- コミット `bceb1cae1 chore: bump GitHub Actions versions and pin external actions`（2026-11-15）として `Branch_main` に push 済み（`origin` と同期）
- リモート検証（`user` 確認済み）: `pr-checks` の各ジョブ（`prettier-check` / `core-checks` / `gui-checks` / `vscode-checks` / `vscode-package-extension-linux` / `vscode-e2e-tests`）が緑。`main.yaml` の `workflow_dispatch` による `build` → `release` も緑

## テーマでの問題

- composite action 内の `uses:` は Dependabot が検知しないため、この種の更新は人手に頼るほかない。恒久的な解決策ではない。
- `npx prettier --check` を `.github/**/*.yaml` に対して実行すると 5 ファイルで整形警告が出る。CI の prettier ジョブは YAML を対象外にしているため CI は通るが、ローカルでの lint スクリプトとは挙動が食い違う。
- `softprops/action-gh-release` は v2.6.2 が最終 v2 リリースであり Node 20 ランタイムに依存するため、v3 への移行は実質必須であった。v3 は Node 24 ランタイム。
- `setup-node@v7` は ESM 移行とダミーの `NODE_AUTH_TOKEN` エクスポート削除という挙動変更を含む。

## 問題に対し試行したこと

- 破壊的変更の影響を実ファイル照合で確認: `NODE_AUTH_TOKEN` はリポジトリ全体で 0 箇所参照、`.npmrc` も存在しないため `setup-node@v7` の挙動変更は本リポジトリに影響しない。
- `cache@v6` は ESM 移行のみで `path`/`key`/`restore-keys` の仕様は同一。composite action の `id` と `steps.<id>.outputs.cache-hit` 参照もそのまま有効。
- `upload-artifact@v4`→`v7`、`download-artifact@v4`→`v8` は `name`/`path`/`pattern`/`merge-multiple` の使用のみであり互換。`archive` や `artifact-digest` は追加入力・出力で既存動作を変えない。
- 外部 action の SHA 固定のため GitHub API で tag → commit SHA を解決（`softprops/action-gh-release` v3.0.4 は annotated tag のため `git/tags` API で `object.sha` を取得し `8a0cd651e5b2365bd640854a3fa5dfc70e4875f3` を特定。`re-actors/alls-green` は `release/v1` がブランチのため commits API で `b5b5b37504aa4183270bd3d855c52a67f212be35` を特定）。
- `run-jetbrains-tests/action.yml` 削除前に workflows からの参照を `git grep` で確認し、孤児ファイルであることを裏取った。
- prettier 警告が既存のものか判別するため `git stash` で変更を一時的に退避して再チェックし、警告ファイル数が同一であることを確認した。

## このテーマで分かった情報(ナレッジ候補)

- Dependabot の `github-actions` エコシステムは `.github/workflows` とリポジトリ直下の `action.yml`/`action.yaml` しか走査しない。`.github/actions/<name>/action.yml` の composite action は対象外で、`setup-node@v4` 等の陳腐化が放置される。
- `actions/setup-node@v7` は ESM 移行に伴い、内部でダミーの `NODE_AUTH_TOKEN` をエクスポートしなくなった。プライベートレジストリを使う場合のみ明示的な設定が必要。
- `actions/cache@v6`（および `setup-node@v7`）は read-only キャッシュアクセスを扱う変更を含み、キャッシュ書き込み拒否時にログを出して続行する。
- `softprops/action-gh-release` の v2 系最終版 v2.6.2 は Node 20 ランタイム依存で、GitHub Actions の Node 20 廃止により v3（Node 24）への移行が必須。
- annotated tag を SHA 固定する場合は `git/tags` API の `object.sha`（コミット SHA）を使い、`git/refs/tags` API が tag オブジェクトの SHA を返すケースでは `uses:` に書いてはいけない。
- CI の prettier ジョブは YAML を対象外にしているため、`.github` の YAML 整形警告は CI を失敗させない。
- GHSA-chpw-2mqm-95cc は `gradle/actions` の `dependency-submission` における download-and-submit モードで fork PR が `GITHUB_TOKEN` を取得し得る脆弱性（3.0.0〜6.4.0 が影響、6.4.1 で修正）。`setup-gradle` 単体利用（同一ジョブで generate & submit）では影響しない。

## このテーマで新しく決めたこと(ADR候補)

- ADR 014 「GitHub Actions のバージョン方針 — 公式 action は最新メジャー、外部 action は SHA 固定」に集約（`.continue/adrs/014-github-actions-versioning-and-sha-pinning.md`）。
- ナレッジは `.continue/knowledge/2026-11-22-github-actions-version-pinning.md` に集約。

- GitHub Actions のバージョン方針は「GitHub 公式 action は最新メジャー（`@vN`）で依存し、外部（非 GitHub 公式）action はコミット SHA で固定する」に決定する。SHA にはコメントでバージョンと日付を併記する。
- composite action のバージョン更新は Dependabot に期待せず、人手の監査対象とする。`.github/actions` を含む GitHub Actions 参照の棚卸しを定期的（四半期など）に行う。
- JetBrains 関連の CI 資産（`run-jetbrains-tests/action.yml`）は本フォークでは維持しない。ジョブが無効化された以上 composite action も削除し、再導入する場合は不要パッケージ削除のテーマで方針を決める。
- 外部 action の SHA 更新は、upstream のリリース確認（GitHub API の releases / commits）を経てから行う。推測で SHA を書かない。
