# ADR 026: 検索 DIR の存在検証は呼び出し側層で行い、ripgrep の失敗理由は stderr から判定する

## 状態

受理済み（2026-11-29）。

## 背景

`grep_search` は `core/tools/implementations/grepSearch.ts` → `ide.getSearchResults` → `extensions/vscode/src/VsCodeIde.ts` の `runRipgrepQuery` で ripgrep を実行する。`runRipgrepQuery` は spawn の `cwd` に検索 DIR を渡し、検索 root は `"."` であった（`glob_search` の `--files` は path 引数すら渡さない）。そのため cwd が存在しない／ディレクトリでないと spawn が失敗し、`spawn ...rg.exe ENOENT` という**rg 本体の欠落と誤解させるエラー**が出ていた（rg.exe は実在）。発生条件はチルダパス・ワークスペース外の絶対パス・`dirPath` へのファイル指定であった。

並行して、終了コード 2 を「無効な正規表現パターン」と断定していた。ripgrep の exit 2 は IO・権限エラーでも出るため、正規表現として正常なクエリ（`TODO` 等）で同じ誤表示が再現した。さらに `prepareQueryForRipgrep` が返す sanitization 警告は `warnings` 配列へ入るだけで `contextItems` へ一度も push されておらず、ユーザー側へ一切届いていなかった。

`core/util/pathResolver.ts` の `resolveInputPath` は絶対パス・チルダパスを存在確認せずに URI 化する（`isUriWithinWorkspace` は算出されるのみ）。これは `create_new_file` など存在しないパスを扱う TOOL が依存する契約であり、ここへ存在チェックを入れることはできない。一方、出力パーサ（`formatGrepSearchResults` / `splitGrepResultsByFile`）は cwd 由来の `./` プレフィックスに依存するため、検索 root を絶対パスへ変える選択肢も成立しない。

## 決定

- 存在検証は **`resolveInputPath` では行わず**、呼び出し側 2 層で責任を持つ
  - ツール層 `grepSearchImpl`: 解決後に `ide.fileExists(resolved.uri)` を検証し、失敗時は既存の `ContinueErrorReason.DirectoryNotFound`（`ディレクトリ「${dirPath}」を解決できませんでした`）へ統一
  - IDE 層 `runRipgrepQuery`: `async` 化し spawn 前に `fs.existsSync` + `statSync().isDirectory()` を検証、失敗時に `dirPath は存在するディレクトリである必要があります: <path>`
- ripgrep の呼び出しは **cwd 基準（検索 root `"."`）を維持**する。出力パーサの前提を守るため絶対パス検索へは変更しない
- 失敗理由は **stderr を蓄積して伝播**させ（`stderr.trim() || "Process exited with code N"`）、終了コードから理由を推定しない。「無効な正規表現」診断は stderr の `regex parse error` 文字列でのみ行う
- sanitization 警告は `ContextItem`（`クエリ警告`）として result へ載せ、不一致時の return にも含める。デッドコード化していた `warnings` 配列は削除

## 影響

- プラス: `spawn rg.exe ENOENT` という誤解を招くエラーが消え、dirPath の誤り（不存在・ファイル指定）が日本語の明示メッセージになる。権限・IO エラーが「無効な正規表現」に化けなくなり、stderr の実文言がツール結果へ出る。クエリが調整された事実がユーザーへ伝わる
- マイナス: `dirPath` に存在するディレクトリ以外を渡すと即失敗する（旧版も実質失敗していたが、エラー経路が変わる）。`runRipgrepQuery` の事前検証はワークスペース外絶対パスの実在を前提にするため、存在検索の可否は IDE 実装依存となる
- `ContinueErrorReason.DirectoryNotFound` の意味が「DIR 指定誤り」に一本化される。CLI 側の `searchCode.ts` は別実装のため本決定の適用外（未変更）
- 検証: `core/tools/implementations/grepSearch.vitest.ts` に回帰 4 件追加（不存在の絶対/チルダ dirPath、`regex parse error` の診断、IO エラーの非誤認、警告の伝播）。再ビルド後の実機で 5 パターンを確認済み。権限エラー由来 exit 2 の非誤認は実機再現対象がなく単体テストのみ
- 関連: ナレッジ `2026-11-29-ripgrep検索はcwd基準でexit2は多義.md`、テーマアーカイブ `2026-11-29-grep_searchツールの問題調査と修正.md`
