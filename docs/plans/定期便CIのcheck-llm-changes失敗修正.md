---
name: 定期便CIのcheck-llm-changes失敗修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# 定期便CIのcheck-llm-changes失敗修正

## テーマの目的

`schedule` トリガー（金曜 21:00 JST の定期便）で `core-checks` ジョブが `check-llm-changes` アクションの git diff 失敗（exit 128）で落ちる問題を解消し、定期リリース経路を復活させる。

## テーマのコンテキスト

- 失敗ログ: `fatal: ambiguous argument 'origin/...HEAD': unknown revision or path not in the working tree.`（`Process completed with exit code 128`）
- 原因: `.github/actions/check-llm-changes/action.yml` が「push か PR か」の二択前提。`schedule` では `github.event.pull_request.base.ref` が空になり `origin/...HEAD` という不正な rev になる
- 導入経緯: `9d3aa5d18 "ci(release): リリースを週1回金曜21時の定期便へ"` で `schedule` が追加されたが、upstream 由来の action は追随していなかった
- 重要な事実: `main.yaml` のどこからも `steps.llm-changes.outputs.llm_changed` / `ignore_api_tests` は参照されていない。4箇所（core-checks ×2, packages-checks, sdk-checks）で `IGNORE_API_KEY_TESTS: true` がハードコードされており、fork の方針（APIキー要テストは常時スキップ）が既に固定済み
- action 内の grep パターンは存在しない `.github/workflows/pr-checks.yaml` を参照しており、upstream からの残骸でもある

## テーマの作業計画

1. [x] 失敗原因の特定と、アクション出力の実参照確認
2. [x] 方針A（ユーザー確定済み）: `core-checks` から `check-llm-changes` ステップを削除し、`.github/actions/check-llm-changes/` を削除する
3. [x] 削除に伴い `core-checks` の `fetch-depth: 0`（コメントは "Needed for git diff to work"）が不要になったか確認して除去した
4. [x] `schedule` / `workflow_dispatch` で他に PR 専用コンテキストを壊して読んでいないか main.yaml を監査する
5. [x] 検証: prettier --check 合格（YAML として parse 可）、残存参照 grep で 0 件
6. [x] コミット（`22588e7c7` → リベース後 `7cdec8a78`）
7. [x] `origin/Branch_main` への rebase（PR #30〜#38 がマージ済みで分岐していた）と push
8. [ ] 遅延リリースの手動発動（`workflow_dispatch` release=true）— ローカルに GitHub API トークンがなく assistant からは実行不可。あなた様の UI 操作待ち
9. [x] 気づき 1・2 の詳細調査（原因・出自・実影響・潜在リスク）
10. [x] 気づき 1・2 はあなた様の判断で今回は修正せず、記録のみ（別テーマへ持ち越し）

## テーマでの問題

- `schedule` トリガーで `check-llm-changes` が `origin/...HEAD` を git diff し exit 128 → `core-checks` 失敗 → `require-all-checks-to-pass` 失敗 → `check-version` / `check-release-changes` / `bump-and-tag` / `build` / `release` / `publish` が全てスキップ（2027-01-01 の定期便でリリース未実施）

## 問題に対し試行したこと

- `Select-String` で `llm-changes` / `IGNORE_API_KEY_TESTS` の全参照を洗い出し、アクション出力が未消費であることを確認
- 残存参照 grep（`check-llm-changes|llm_changed|ignore_api_tests`）で 0 件を確認
- `npx prettier --check .github/workflows/main.yaml` で YAML 妥当性を確認

## このテーマで分かった情報

- `check-llm-changes` は fork では完全に死んだコードだった（upstream 由来、参照先 `pr-checks.yaml` も既に存在しない）
- `schedule` 実行では `github.event.pull_request.*` がすべて空文字に解決される（エラーにはならず、比較式では falsy 扱い）。したがって `== "true"` 系のガードは「フォーク扱い」ではなく「非フォーク扱い」に落ちる点に注意
- 未監査の残存箇所（本テーマでは未修正、動作はする）:
  - **気づき 1（未対応・要修正）**: `packages-checks` の `fetch-depth: 0 # Needed for git diff to work`
    - 出自: upstream `12c5f49fe "Reduce test flake (#7470)"`（2025-08-29）が `check-llm-changes` の git diff ために core/packages 両ジョブへ入れた行
    - fork では `6386c4787`（2026-12-01）の時点で packages 側の step は既に消失。行とコメントだけが残存し、取り残しは約1ヶ月
    - 安全性の根拠: job のステップは checkout / `setup-packages`（`scripts/build-packages.js` は npm spawn のみ）/ パッケージごとの `npm ci`・lint・test。`packages/` 配下に git 履歴を使うテストなし（config-yaml の git 文字列はフィクスチャ、`fetch.e2e.test.ts` は openssl とローカルサーバのみ）
    - 浪費の実測: 対象6パッケージ（config-types, config-yaml, fetch, llm-info, openai-adapters, terminal-security）× フル履歴クローン。履歴は 22,106コミット、pack 870.96 MiB
  - **気づき 2（未対応・潜在リスク）**: `vscode-get-test-file-matrix`（287行目）と `vscode-e2e-tests`（349行目）の fork ガード
    - `schedule` / `workflow_dispatch` では `github.event.pull_request.*` が空文字になり、エラーではなく else 分岐（非フォーク扱い）へ落ちる。`github.actor` は全イベントで存在するため dependabot ガードは生き、fork 判定だけが壊れる非対称構造
    - 349行目の `is_fork` が false になることで `GH_ACTIONS_SSH_TEST_KEY_PEM` / `GH_ACTIONS_SSH_TEST_DNS_NAME` が渡り、`run-vscode-e2e-test` の `Set up SSH`（`~/.ssh/id_rsa` 書き込みと外部ホストへの `ssh-keyscan`）が実行され `IGNORE_SSH_TESTS=false` となる
    - 実際の影響は現在ゼロ: `SSH.skip.ts` は fork の `901bbf92a "update commit checks"`（2025-07-29）で `SSH.test.ts` からのリネーム（R094）で、`*.test.js` グロブに最初から入らない。ゆえに `grep -v "SSH"` を含む if/else 両分岐は同一一覧を返す no-op
    - 潜在リスク: `SSH.skip.ts` を戻した瞬間から週次リリースが外部 SSH コンテナと secrets の稼働に依存する。SSH e2e は upstream でも flaky（`415faef82 "skip flaking tests"`）で、失敗すれば `require-all-checks-to-pass` を落とし本テーマと同じ経路でリリースがスキップされる
    - 選択肢: (a) 現状維持 / (b) `github.event_name == 'pull_request' && (...)` で意図を明示 / (c) SSH 配管（secrets 参照・`Set up SSH`・`grep -v`・`IGNORE_SSH_TESTS`）の撤去
  - **気づき 3（未検証）**: `vscode-package-extension-linux` の `fetch-depth: 0`。`build-vscode-extension` に git 呼び出しなし、`scripts/package.js` / `package-all.js` も npm と vsce の spawn のみ。ただし vsce 内部と `write-build-timestamp` 経路を詰めきっていないため削除判定は保留
- リベース前にリモートが PR #30〜#38 で大きく進んでいたが、`main.yaml` の変更箇所は重複せず conflict なしで `origin/Branch_main` へ rebase できた
- 追加された `cli-checks` ジョブは PR 専用コンテキストを読まないため `schedule` でも安全
- ローカル環境に `gh` CLI も GITHUB トークンもなく、`workflow_dispatch` はコードから発動できない

## このテーマで新しく決めたこと

- APIキーを要するテストは CI では常に `IGNORE_API_KEY_TESTS=true` でスキップする（条件分岐による再有効化は行わない）
- 気づき 1・2・3 は本テーマでは修正しない（あなた様決定）。次テーマ「CI の上流残骸一掃」などでまとめて扱う
