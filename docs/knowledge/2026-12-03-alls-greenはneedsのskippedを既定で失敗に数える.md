# alls-green (re-actors フォーク) の skipped ジョブ判定

テーマ「CI-e2e失敗調査」において action ソースを照合して確認した事実。方針の決定は ADR 034 参照。

## 判定ロジック (SHA `b5b5b375`、release/v1 2026-08-21)

- `require-all-checks-to-pass` は `jobs: ${{ toJSON(needs) }}` を `re-actors/alls-green` に渡す。needs の各ジョブの `result` が判定対象となる。
- **既定では needs 内の `skipped` ジョブは「required to succeed」の失敗として exit 1 する**。元祖 `tynkiwilss/alls-green` では skipped を green 扱いとしていたため、フォーク移行時に落とし穴となる。
- 出力の verdict 行は action ソースそのものの書式に従う:
  `❌ track-rerun → ⬜ skipped [required to succeed]`
  シンボルは 🟢 success / 🔴 failure / ⬜ skipped / ⚫ cancelled。この文言が現れた場合は alls-green の判定結果であると即断できる。
- 許容入力として以下の 2 つがある:
  - `allowed-failures: 名前,...` → failure でも許容する
  - `allowed-skips: 名前,...` → skipped でも許容する (ラベルは "required to succeed or be skipped")
  - 入力は JSON 配列でもカンマ区切り文字列でもパースされる (`parse_as_list` が JSON 失敗時に split へフォールバックするため)。

## 含意

- job レベルの `if:` (例 `if: github.run_attempt > 1`) を持つ条件付きジョブを needs に置くと、条件が偽の回 (初回実行など) にゲートが必ず赤くなる。
- 回避策は (a) `allowed-skips` に列挙する、または (b) needs から外す。本リポジトリでは (b) を採用した (ADR 034)。needs から外すと、そのジョブの結果はゲートに一切影響しない。

## 参照

- コミット: `3ac717a75` (allowed-skips 追加、中間解) → `47d3b7df9` (needs から削除、最終解)
- ADR: `.continue/adrs/034-exclude-conditional-jobs-from-alls-green-gate.md`
