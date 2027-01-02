# ripgrep 検索は cwd 基準・exit code 2 は多義で stderr が真実

2026-11-29 時点、`extensions/vscode/src/VsCodeIde.ts` の `runRipgrepQuery` と rg 15.0.0（`@vscode/ripgrep-win32-x64`, `+pcre2`）実測。テーマアーカイブ `2026-11-29-grep_searchツールの問題調査と修正.md`。

## 事実

- `runRipgrepQuery` は `child_process.spawn(rgPath, args, { cwd: <dirUri の fsPath> })` で検索 root を `"."` にする。**検索対象は cwd 基準**であり、`glob_search` の `--files` 呼び出しは path 引数すら渡さない
- したがって `formatGrepSearchResults` / `splitGrepResultsByFile` が前提とする `./` `.\` プレフィックスは cwd 由来。検索パスを絶対パスへ変えると両方のパーサが壊れる
- **cwd が存在しない・ディレクトリでない場合、spawn 自体が失敗し `spawn ...rg.exe ENOENT` が出る**。rg.exe は実在するので、ENOENT は rg 本体の欠落ではなく cwd の誤りである（`Test-Path` と `rg --version` で切り分け済み）
- exit code は 0=一致あり / 1=一致なし / **2=エラー（正規表現誤り以外にも IO・権限エラーを含む）**。旧コードは exit 2 を「無効な正規表現」と断定していた
- 実際の失敗理由（regex parse error / IO / 権限）は **stderr へ出る**。正規表現誤りは `rg: regex parse error:` + `error: unclosed group`（exit 2）を実測
- 旧コードは stderr を一切読んでおらず、`Process exited with code 2` という文字列だけを見ていた

## 手順パターン（適用済み）

1. `grep_search` 系では dirPath を絶対／チルダで解決した後、**IDE 層で `fs.existsSync` + `statSync().isDirectory()` を検証**してから spawn する（`resolveInputPath` は存在しないパスを返してよい契約なので、そこで存在判定しない）
2. 検索理由の判定は終了コードではなく **stderr の文字列**で行う（正規表現診断は `regex parse error`、他は stderr をそのまま伝播）
3. `PrepareQueryForRipgrep`（`core/util/regexValidator.ts`）の sanitization 警告は、握り潰さず `ContextItem` として result へ足す（不一致時の return にも載せる）

## 副次知見

- `-i`（大小無視）、`-m 100`（1 ファイルあたり）、`--ignore-file .continueignore --ignore-file .gitignore`、`defaultIgnoresGlob`、`-C 2 --heading` が既定。core 側に `DEFAULT_GREP_SEARCH_RESULTS_LIMIT = 100` / `DEFAULT_GREP_SEARCH_CHAR_LIMIT = 7500` の上限
- `--ignore-file` で指定したファイルが存在しなくても rg 15 はエラーにしない
- クエリ先頭が `-` でも `-e` で渡しているためフラグ誤解釈は起きない。tab・改行を含むクエリは sanitization される
- 巨大 DIR（`D:/Documents` 等）の検索は端末でもツールでも長時間ハングする。**検証は小さなサブ DIR に限定**する
