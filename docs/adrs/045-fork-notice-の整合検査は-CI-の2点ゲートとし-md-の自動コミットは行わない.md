# ADR 045: fork-notice の整合検査は CI の2点ゲートとし md の自動コミットは行わない

## 状態

受理済み（2026-12-05 にローカル検証 `checked=529 offenders=0`・md 再生成差分ゼロを確認）。手元再生成は ADR 065 の pre-commit 自動化に置き換え

## 背景

ADR 035 は整合性の担保手段を `npm run fork:notice:check` と定めたが、CI への組み込みは残課題だった。検査を開発者の手作業に依存すると、上流シンク後にマーカー欠落や `FORK_CHANGES.md` の陳腐化が放置される。かといって CI が md を自動再生成してコミットする案は、`bump-and-tag` に続く自動コミットが増えることと、PR ゲート（required checks）を自動コミットで満たす構造になる点が問題だった。

## 決定

1. `.github/workflows/main.yaml` へ軽量ジョブ `fork-notice-check` を追加する（node 内蔵モジュールのみ、`npm ci` 不使用、`fetch-depth: 0`）。検証は2点:
   - `npm run fork:notice:check`（マーカー整合、offenders=0）
   - `npm run fork:notice:md` → `git diff --exit-code FORK_CHANGES.md`（Markdownファイルの鮮度）
2. `require-all-checks-to-pass` の `needs` に追加し必須ゲート化する（無条件ジョブのため ADR 034 の skipped 例外は不要）
3. CI での md 自動コミット・自動 push は行わない。再生成は変更者の手元 `npm run fork:notice:md` に委ね、CI は検出のみ担当とする
4. 開発ワークフロー（AGENTS.md に反映）: 手元作業はマーカー付与と md 再生成のみ。検査のローカル実行は不要で、`--dry-run` は件数確認が必要なときのみの任意手段

## 影響

- プラス: 通知の正確性が機械保証され、上流マージ後の陳腐化は必ず CI 失敗として表面化する。ゲート必須化は needs 1行で運用できる
- マイナス: 上流シンク PR では md 再生成の手元作業が1度必須になる（基準点 SHA 行が変わるため）。マーカー検査はコメント可能ファイルのみで、`.yaml` 等は Markdownの一覧通知のみに依存する
- 検証: `actions/checkout@v7` の `fetch-depth: 0` で `origin/main` が解決され PR イベント（マージリファレンス）でも merge-base 基準点解決が機能することを実測

## 関連

- ADR 035（3層通知と基準点自動解決。決定6の「CI で担保」の本実装）、ADR 034（needs の skipped 扱い）
- ナレッジ: `2026-12-05-fork-noticeのmd生成はdry-runでも書かれ基準点SHA行で陳腐化を検出する.md`
- テーマファイル: `.continue/themes/archive/2026-12-05-CIライセンス通知整合チェック.md`
