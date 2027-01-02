# CRLF ファイルでは multi_edit の改行跨ぎ old_string が MISS する

2026-11-28 実測（`extensions/cli` の一部ソース、テーマアーカイブ `2026-11-28-CLI日本語化.md`）。

## 事実

- `multi_edit` / `single_find_and_replace` の `old_string` に改行を含めると、対象ファイルの行終端が CRLF のときに不一致で失敗する（単一行の old_string は成功する）。同一バッチに 1 件でも MISS があると **バッチ全体が不発**（アトミック）。
- 失敗時に「文字列が見つかりません」のみ返り、どの編集が MISS かは教えてくれない。

## 手順パターン（適用済み）

1. 基本は **単一行単位の old_string** で編集する（throw 文のインデントに依存しないよう、行頭除外のサブストリングや、テンプレートリテラル 1 個だけを置換するのが安全）。
2. 改行を跨ぐブロック（multi-line テンプレートリテラル等）は **node codemod スクリプト**で書き換える（`indexOf(開始マーカー)`/`indexOf(終了マーカー)` で切り出し → 再構成 → 書き戻し）。
3. codemod の切り出し範囲を誤ると backtick 等の必須記号を削って壊す。**適用後は必ず read_file / read_file_range で結果を確認**してから進む。
4. codemod や雑なインデントの新規コードは編集後に `npx prettier --write` で正規化する（prettier はインデントを直すが引数リスト内部の改行配置自体は維持する）。

## 派生の注意

- codemod 一時スクリプト・`Out-File` 出力の scan txt は作業後に削除する（`.continue/` やリポジトリルートに散乱しやすい）。
- 作業前には `git status --porcelain` で `D`(削除) の混入を確認する。ただし削除が**ユーザーの意図的な削除**(fork に不要な upstream アセット等)である場合があるため、無断で `git checkout --` による復元をする前にユーザーへ削除の可否を確認する。
