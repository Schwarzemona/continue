# ADR 065: fork-notice は pre-commit で staged 差分を自動適用し stage する

## 状態

受理済み

## 背景

ADR 045 では CI の fork-notice ゲートを検出のみに限定し、マーカー付与と `FORK_CHANGES.md` の再生成を開発者の手作業に委ねた。しかし実際の運用では、`fork:notice` および `fork:notice:md` の実行を失念し、CI でエラーとなるケースが頻発した。ライセンス通知の機械的な保証は不可欠であるが、自動化可能な手作業を開発者に課すのは実務的ではない。

## 決定

1. `scripts/fork-notice.mjs` に `--staged` および `--stage` オプションを追加する。
   - `--staged` は、diff の対象を `base..HEAD` ではなく `base..index` とする。
   - `--stage` は、書き出したマーカーファイルと `FORK_CHANGES.md` を `git add` する。
2. `package.json` に `fork:notice:precommit` スクリプトを追加する。
   - `node scripts/fork-notice.mjs --staged --write-md --stage`
3. `.husky/pre-commit` で `fork:notice:precommit` を実行する。
   - `lint-staged` による整形処理の後に実行し、生成物もコミットに含める。
4. CI の `fork-notice-check` は従来どおり検出のみを維持する。
   - `bump-and-tag` における fork 通知の自動コミットは行わない（ADR 045）。

## 影響

- プラス: 開発者が fork 通知スクリプトを手動で実行する必要がなくなる。CI 失敗の主な原因である「実行忘れ」を大幅に低減できる。
- マイナス: pre-commit 時に staged 差分全体と base との差分を再スキャンするため、コミット完了までにわずかな時間を要する。また、意図せずファイルがステージングされる可能性に注意する必要がある。
- 検証: staged 変更に対するマーカー付与、`FORK_CHANGES.md` の更新、および `git add` が pre-commit フック内で完結することを確認済み。

## 関連

- ADR 045（CI の fork-notice 検査は検出のみ。自動コミットしない）
- ADR 035（fork 通知の 3 層構造と base 解決）
