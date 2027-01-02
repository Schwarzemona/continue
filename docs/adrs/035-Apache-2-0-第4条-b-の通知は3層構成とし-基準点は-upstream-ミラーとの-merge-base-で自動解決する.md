# ADR 035: Apache-2.0 第4条(b) の通知は3層構成とし、基準点は upstream ミラーとの merge-base で自動解決する

## ステータス

受理済み（2026-12-03 に `checked=517 offenders=0` を確認）

## コンテキスト

本リポジトリは開発が終了した continuedev/continue のフォークで、上流を `origin/main` へミラーして取り込み続けている。Apache License 2.0 第4条(b) は「**変更したファイル自体**に変更した旨の顕著な通知を載せること」を要求するため、README の記述だけでは文言上不十分である。

同時に、次の制約があった。

- 上流は継続してシンクされるため、**差分基準点をピン留めすると一覧とマーカーが古くなり陳腐化する**
- 変更は 591 ファイル、削除は 1247 ファイルに達し、機械生成なしでは維持できない
- 第三者コード（`core/vendor/**`）や生成物を汚染しない必要がある
- 実際に基準点を誤り（`cb273098d` を最終取り込みと誤認）、上流由来55件を含む608ファイルへ誤った「フォークで改変」マーカーが付いた。**誤付与を巻き戻せる手段が前提**になる

選択肢は (a) README / NOTICE のみで通知する、(b) `FORK_CHANGES.md` の一覧のみ、(c) 一覧 + ファイル先頭マーカー + 参照リンクの3層、の3つであった。

## 決定

1. **通知は3層構成**とする。
   - ルート `FORK_CHANGES.md` の一覧（変更 / 追加 / 削除 / コメント不可 / ベンダー変更）
   - 変更したソースファイル先頭へ1行のマーカー
   - ルート README と拡張 README からの参照（`extensions/vscode/README.md` および VSIX 同梱の `NOTICE.txt`）
2. **差分基準点は `git merge-base HEAD origin/main` で自動解決**する（`scripts/fork-notice.mjs` の `resolveBase()`）。ピン留めは解決失敗時の fallback に降格し、`--base=<ref>` で上書き可能とする。
3. **マーカーは `modified` と `renamed` のみに付与**する。フォークが新規作成したファイルには上流に対応ファイルが存在せず、`Modified in ...` は誤記になるため、追加一覧による通知のみとする（第4条(b) の適用対象は変更したファイル）。
4. **第三者コードと生成物へは付与しない**。`core/vendor/**`・`node_modules/**`・バンドル成果物・`.snap`・`.min.*` を除外し、変更済みベンダー6ファイルは `FORK_CHANGES.md` に明示列挙して説明責任を果たす。
5. **マーカー文言は固定**する。`Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md`（`.css` は `/* */` 形式）。改訂はスクリプトの定数1箇所で行い、`--revert` → 再適用で追従する。
6. **整合性は `npm run fork:notice:check`（offenders=0 であること）で担保**する。`missing`（マーカー欠落）と `misplaced`（shebang / `@ts-*` ディレクティブより前への誤挿入）を検査する。
7. **`--revert` を常備**する。取り違えや文言変更は、一度すべて除去してから再適用することで復旧させる。

## 結果

- プラス: 通知が機械検証可能になり、上流シンク後も `--write-md` と再適用のみで追随できる。誤付与は revert 1発で巻き戻せる。新規ファイルへの誤った「変更」表示が消え、通知の正確性が上がる。ベンダーコードは汚染されない
- 注意: 基準点は「HEAD 基準」で解決されるため、新規ファイルは commit 後にのみ一覧へ現れる
- マイナス: 変更ソース全件にコメントが1行増え、diff と blame にノイズが出る。`FORK_CHANGES.md` は1000行超で可読性が低い。prettier と生成物の扱いに配慮が要る。商標（第6条）のリスクは本決定では解消せず、アイコン・ロゴは上流のまま残っている
- 検証: `--revert` で554件除去 → `targets=517 written=517` → `checked=517 offenders=0`。削除行がマーカーのみであることは numstat の `0 1 <path>` 一致で確認想定

## 関連

- スクリプト: `scripts/fork-notice.mjs`、一覧: `FORK_CHANGES.md`、通知: `extensions/vscode/NOTICE.txt`
- npm スクリプト: `fork:notice` / `fork:notice:check` / `fork:notice:md`
- ナレッジ: `2026-12-03-上流取り込み点はupstreamミラーとのmerge-baseで特定する.md`・`2026-12-03-git-diffはuntrackedを見ず対象件数が実行時期で変わる.md`・`2026-12-03-md生成はsentinel以降の全面置換で重複を防ぐ.md`
- テーマファイル: `.continue/themes/archive/2026-12-03-ライセンス通知.md`
- 補完: ADR 005（拡張識別子の改訂）、ADR 045（決定6の CI ゲート実装）
