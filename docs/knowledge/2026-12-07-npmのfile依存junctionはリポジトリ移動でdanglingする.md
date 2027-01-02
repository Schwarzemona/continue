# npm の file: 依存 junction はリポジトリ移動で dangling し直接再作成が最短

2026-12-07 実測（`git_*` ツール実装中に `@continuedev/config-yaml` 等の TS2307 が多数出現）。

## 原因

Windows では npm の `file:` 依存（および npm link）がディレクトリ **junction** としてインストールされる。リポジトリの絶対パスが変わると（移動・リネーム・別名クローン）、junction のリンク先が旧パスを指したまま残り dangling になる。`core`/`gui`/`extensions/vscode` の `node_modules/@continuedev/*` と `node_modules/core` が該当する。

- `Test-Path core/node_modules/@continuedev` は true を返す（リンク自体は存在するため実体解決の可否は分からない）
- `npm install` / `scripts/install-dependencies.ps1` の再実行では、既存で満たされているとみなされ**再作成されない**

## 修復手順（管理者不要・実体は無傷）

1. 判定: `Get-ChildItem core/node_modules/@continuedev | Select-Object Name, Target` で Target が旧パス（または空）のものを特定
2. リンクのみ削除: `(Get-Item <link>).Delete()`（`Remove-Item -Recurse` は実体を辿るため使わない）
3. 再作成: `New-Item -ItemType Junction -Path <link> -Target packages\<pkg>`

再作成が必要だった対象（本リポジトリ構成での実測）:

- `core`: config-types / config-yaml / fetch / llm-info / openai-adapters / terminal-security
- `gui`: config-yaml / terminal-security、および `core`
- `extensions/vscode`: config-types / fetch、および `core`

修復後は `npm run tsc:watch`（または各ディレクトリの `tsc:check`）で TS2307 の消えることを確認する。
