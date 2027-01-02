# ADR 034: 条件付きジョブは require-all-checks-to-pass の needs に含めない

## ステータス

受理済み（2026-12-03 にリモート CI の全ゲート緑を確認）

## コンテキスト

rollup ゲート `require-all-checks-to-pass` は `needs` の全ジョブ結果を `re-actors/alls-green`（SHA 固定、ADR 014）に渡して合否を判定する。このフォーク版 alls-green は**既定で needs 内の skipped を失敗（required to succeed）として exit 1 する**。

`track-rerun` ジョブは `if: github.run_attempt > 1`（再実行回の記録目的）を持つため、**初回実行では必ず skipped** になる。これを needs に含めていた本ワークフローでは、e2e などが全て緑でもゲートが `❌ track-rerun → ⬜ skipped [required to succeed]` で必ず赤になり、下流の `check-version → bump-and-tag → release` が止まった。

選択肢は (a) alls-green の `allowed-skips: track-rerun` で skipped を許容する、(b) needs から外してゲート対象にしない、の 2 つであった。

## 決定

1. **rollup ゲートの needs には「常に実行される検査ジョブ」のみを含める**。`if:` で条件付きのジョブ（track-rerun 等の情報・記録目的ジョブ）は needs に含めない（`47d3b7df9`）。
2. `allowed-skips` で済ませる案（`3ac717a75`）は採用しない。判定を action の設定に頼るより、needs 一覧＝「必須検査の真のリスト」としてワークフロー読者から明確に保つほうが保守性が上回る。
3. 条件付きジョブの失敗をゲートで保証したい場合は、そのジョブ自体を無条件化してから needs に載せる。

## 結果

- プラス: 初回/再実行の別なくゲートが安定。needs が「必須検査の完全なリスト」となり、required status check の運用（ソース管理下のリスト）と一致する。alls-green のバージョン差分（元祖は skipped を green 扱い）に左右されない。
- マイナス: track-rerun が再実行回に失敗してもゲートは気づかない（情報のみのジョブなので許容）。needs から外れたジョブの失敗を人間がグラフで見る運用になる。
- 検証: 2026-12-03、PR / push 両イベントでマトリクス両ジョブ（`e2e:ci:run` / `e2e:ci:run-yaml`）と全ゲートが緑、`check-version` 以降の連鎖が動作することを確認（user 報告）。

## 関連

- コミット: `3ac717a75`（allowed-skips 中間解、置き換え済み）・ `47d3b7df9 fix(ci): drop track-rerun from alls-green gate`（最終解）
- ナレッジ: `.continue/knowledge/2026-12-03-alls-greenはneedsのskippedを既定で失敗に数える.md`
- テーマファイル: `.continue/themes/archive/2026-12-03-CI-e2e失敗調査.md`
- 補完: ADR 014（alls-green の SHA 固定方針）
