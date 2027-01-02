---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 102: CLI は Hub 既定モデルの自動注入をやめ、ブロックディレクトリを core と同じ順序で設定へ読み込む

## 状態

受理済み（2026-12-29）。

## 背景

旧フォークから `extensions/cli` をフル復元した際、`ConfigService.addDefaultChatModelIfNone` が Continue Hub の既定ブロックを slug（例 `anthropic/claude-sonnet-4-6@1.0.0`）で解決しに行っていた。現行の `RegistryClient` は slug を unsupported として throw するため、「チャットモデル未設定時に slug 解決エラーが出て既定モデルも入らない」という推測しにくい失敗が起こる。

一方、ユーザーがモデルを `~/.continue/models/models.yaml` のようなブロックディレクトリへ置く構成では、CLI は `config.yaml` と CLI オプション/エージェントファイル由来のブロックしか見ず（core の `getAllDotContinueDefinitionFiles` 相当が CLI 経路に無い）、「チャットモデル無し」になっていた。

## 決定

1. **Hub 由来の既定モデルの自動注入は行わない**。`DEFAULT_MODEL_IDENTIFIER` と `addDefaultChatModelIfNone` を削除し、`assertChatModelAvailable(config, isHeadless)`（headless は throw、TUI は `logger.warn`）へ置き換える。モデル未設定は推測可能な失敗を避け、設定追加を求める明確なメッセージで報告する。
2. **CLI も core と同じくブロックディレクトリ（models / context / mcpServers / rules / prompts / docs）を設定の一部として読み込む**（`extensions/cli/src/util/localBlocks.ts`、ナレッジ「CLIがブロックディレクトリを設定へinjectする経路」参照）。workspace 側を先、global 側を後にし、CLI オプション由来の指定を後勝ちとする。
3. **Hub block が必要なおんボーディング等は「Hub block をインライン定義へ置き換える」方針で揃える**（`core/config/onboarding.ts`、`yamlConfigUpdater.getAnthropicModels` と同一方針）。slug を inject 経路に混ぜない。

## 影響

- プラス: ログイン・Hub 可用性に依存せず、モデル未設定の失敗理由が明確。ブロックディレクトリにモデルを置くユーザー構成が CLI でも VS Code と同じように動く（ユーザー実機で `~\.continue\models\models.yaml` の認識を確認済み）。
- プラス: slug `PackageIdentifier` を生成する箇所が減り、core（injectBlocks は全て `uriType: "file"`）との不整合が減る。
- マイナス: `configLoader.loadAssistantSlug`（未ログイン時 `versionSlug: "latest"`）と `loadDefaultConfig`（`continuedev/default-cli-config` を apiClient 経由）に Hub 依存が残存している。
- マイナス: 新規ユーザーはモデル設定を自分で行う必要がある（既定モデルの親切さは失われる）。
