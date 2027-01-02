---
name: CLIがブロックディレクトリを設定へinjectする経路
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIがブロックディレクトリを設定へinjectする経路

CLI（`extensions/cli`）は core（VS Code）と違い `getAllDotContinueDefinitionFiles` を通さないため、`~/.continue/models` などの**ブロックディレクトリを放置しても読み込まれなかった**。この解消が `extensions/cli/src/util/localBlocks.ts`。

## 仕組み

- `getLocalBlockPackageIdentifiers()` が `BLOCK_TYPES`（models / context / mcpServers / rules / prompts / docs）毎に `<cwd>/.continue/<type>` → `<continueHome>/<type>` の順に YAML（.yaml/.yml）のみを列挙し、`{ uriType: "file", fileUri, content }` を返す。
  - core と同じ順序（workspace 先、global 後）。
  - ブロックディレクトリ直下だけでなくサブディレクトリも再帰的に走査する。
  - Markdownルールはここでは読まず、`systemMessage.ts` の Markdownルール走査が担当する。
  - content を事前読み込みして `RegistryClient` の fs 読みを回避している。
  - 同一実パスは realpath で重複排除する。
- `configLoader.loadConfiguration` の入口で `getLocalBlockPackageIdentifiers()` を **injectBlocks の前側へ結合**する。CLI オプション / エージェントファイル由来の指定が後勝ちになる順序。

## 関連する事実

- slug の `PackageIdentifier` を生成する残存箇所は CLI の `configLoader.loadAssistantSlug`（未ログイン時 `versionSlug: "latest"` で解決を試みる）と `loadDefaultConfig`（`continuedev/default-cli-config` を apiClient 経由で取得）だけ。core 側の injectBlocks は全て `uriType: "file"` で、slug は生成しない。
- 現行 `RegistryClient` は slug を unsupported として throw する（「スラッグベースのパッケージ解決はサポートされていません」）。slug を inject 経路に混ぜるとチャットモデル未設定時などにこのエラーが表れる。
- Hub block の自動注入が必要な箇所では、onboarding の方針（`core/config/onboarding.ts`、`yamlConfigUpdater.getAnthropicModels`）どおり「Hub block をインライン定義へ置き換える」形が取られている。
