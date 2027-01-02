# GitHub Actions のバージョン管理と action の陳腐化に関する知識

テーマ「github-actionsバージョン統一」で実測・確認した事実の集約。方針の決定は ADR 014。

## Dependabot の走査範囲（構造上の欠陥）

- `package-ecosystem: github-actions` の `directory: "/"` が走査するのは、`.github/workflows/` と**リポジトリ直下**の `action.yml` / `action.yaml` のみ。
- `.github/actions/<name>/action.yml`（composite action）は**監視対象外**。そのため upstream（continuedev/continue）でも `setup-node@v4` 等が陳腐化したまま放置されていた。
- git 履歴上も workflows の bump PR は多数存在するが、`.github/actions` 配下の最終更新は `9e65f8213` 頃で止まっていた。
- 結論として composite action のバージョン更新は Dependabot に期待できず、**人手の監査（棚卸し）が唯一の手段**である。

## 2026-11-15 時点の各 action の最新と挙動変更

| action                        | 変更前                | 最新     | 挙動変更の実態                                                   |
| ----------------------------- | --------------------- | -------- | ---------------------------------------------------------------- |
| `actions/checkout`            | `@v6`                 | `v7.0.1` | 影響なし                                                         |
| `actions/setup-node`          | `@v6`                 | `v7.1.0` | ESM 移行。ダミーの `NODE_AUTH_TOKEN` エクスポートを削除          |
| `actions/cache`               | `@v5`                 | `v6.1.0` | ESM 移行のみ。`path` / `key` / `restore-keys` の仕様は同一       |
| `actions/upload-artifact`     | `@v4`（composite 側） | `v7.0.2` | `archive` / `artifact-digest` が追加入力・出力。既存動作は不変   |
| `actions/download-artifact`   | `@v4`（composite 側） | `v8.0.2` | `name` / `path` / `pattern` / `merge-multiple` は互換            |
| `actions/setup-java`          | `@v4.5.0`             | `v6.3.0` | 本フォークでは未使用（JetBrains composite 削除により参照も消滅） |
| `gradle/actions`              | `@v3`                 | `v6.4.1` | advisories GHSA-chpw-2mqm-95cc（下記）                           |
| `AnimMouse/setup-ffmpeg`      | `@v1`                 | `v1.2.5` | 同上、削除により消滅                                             |
| `softprops/action-gh-release` | `@v2`                 | `v3.0.4` | v2.6.2 が最終 v2。Node 20 → Node 24 ランタイム                   |

- `setup-node@v7` の `NODE_AUTH_TOKEN` エクスポート削除は、**プライベートレジストリを利用する場合のみ**明示設定が必要。本リポジトリでは `NODE_AUTH_TOKEN` の参照が全体で 0 箇所、`.npmrc` も存在しないため無影響を実ファイル照合で確認済み。
- `cache@v6` および `setup-node@v7` は read-only キャッシュアクセスに関する変更を含み、キャッシュ書き込み拒否時はログを出して続行する（失敗にはならない）。composite action 側の `id` と `steps.<id>.outputs.cache-hit` 参照はそのまま有効。
- `softprops/action-gh-release` の v2 系最終版 v2.6.2 は Node 20 ランタイム依存。GitHub Actions の Node 20 廃止により **v3（Node 24）への移行は実質必須**。

## 外部（非 GitHub 公式）action の SHA 固定手順

- `uses:` をタグ名ではなくコミット SHA で固定すると、タグ書き換えによるサプライチェーン攻撃を抑制できる。
- SHA の解決は推測せず GitHub API で行う。
  - **annotated tag**（例 `softprops/action-gh-release` v3.0.4）: `git/refs/tags` API は **tag オブジェクトの SHA** を返すため `uses:` に書いてはいけない。`git/tags` API の `object.sha` で**コミット SHA** を取得する（v3.0.4 → `8a0cd651e5b2365bd640854a3fa5dfc70e4875f3`）。
  - **ブランチ参照**（例 `re-actors/alls-green@release/v1`）: tag が存在しないため `git/refs/heads` もしくは commits API で HEAD を解決する（2026-08-21 時点 HEAD → `b5b5b37504aa4183270bd3d855c52a67f212be35`）。
- SHA にはコメントでバージョンと確認日を併記しないと、後続の監査で何のバージョンかを特定できない。
- SHA 固定した action は Dependabot も更新しないため、upstream の releases / commits 確認を人が行う必要がある。

## advisory: GHSA-chpw-2mqm-95cc（gradle/actions）

- `gradle/actions` の `dependency-submission` における **download-and-submit モード**で、fork された PR が `GITHUB_TOKEN` を取得し得る脆弱性。CVSS 8.1、影響範囲 3.0.0〜6.4.0、6.4.1 で修正。
- `setup-gradle` 単体利用（同一ジョブで generate & submit）では影響しない。
- 本リポジトリでは `setup-gradle` を使っていた `run-jetbrains-tests` ジョブ自体が `4d847b88c` で無効化済みであり、composite action 削除により参照も消滅した。

## CI の prettier ジョブと YAML

- `pr-checks` の prettier ジョブが対象にするのは `**/*.{js,jsx,ts,tsx,json,css,md}` のみで、`.yaml` / `.yml` を**含まない**。
- したがって `.github` 配下の YAML に整形警告が残っていても CI は失敗しない。ローカルで `npx prettier --check ".github/**/*.yaml"` を実行すると警告が出る（変更前から 5 ファイル）ので、CI 結果と挙動が食い違う点に注意。
- 警告が既存のものか判別するには `git stash` で変更を退避して再チェックし、警告ファイル数の差分を見る。

## 参照

- コミット: `bceb1cae1 chore: bump GitHub Actions versions and pin external actions`（2026-11-15）
- 変更後もしばらく CI が回っていない参照が残らないよう、`git grep` で `.github` 配下の `uses:` を棚卸しした。
