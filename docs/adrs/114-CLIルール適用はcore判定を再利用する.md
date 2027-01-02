---
name: CLIルール適用はcore判定を再利用する
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIルール適用はcore判定を再利用する

## 状態

受理済み

## 背景

CLI にはルールの読み込みはあったが、globs / regex 付きルールの自動適用が無く、`request_rule` 相当のツールも無かった。CLI 側で判定ロジックを複製すると core との乖離が再発する。

## 決定

- globs / regex 付きルールの自動適用は core の `shouldApplyRule` を再利用し、CLI 側ではファイルパス抽出とファイル内容の供給だけを行う。
- `request_rule` は core の定義・実装を再利用し、公開名は `RequestRule` とする。要求可能なルールが無い場合はツールを公開しない。
- `invokable` ルールは自動適用と `RequestRule` の対象外とし、スラッシュコマンド側の責務とする。

## 影響

- 判定の正本が core に一本化され、GUI と CLI の挙動差分が減る。
- CLI のシステムメッセージ生成はチャット履歴を受け取る必要が生じた（`streamChatResponse` から毎イテレーション渡す）。
- 履歴が無い初期化時（`serve`）では自動適用されないため、初回ターンでは globs ルールが入らない場合がある。
