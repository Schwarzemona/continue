---
name: coreのworkspaceDirはURI文字列でpath.join前にlocalPathOrUriToPathが必要
copyright: © 2026 Schwarzemona All rights reserved.
---

# core の workspaceDir は URI 文字列であるため path.join 前に localPathOrUriToPath が必要

## 事実

- `FileSystemIde.getWorkspaceDirs()` は **URI 文字列**（`file:///D:/Temp/testWorkspaceDir` 形式）を返す。これを直接 `path.join()` すると以下の問題が発生する:
  - **Windows**: `file:<ドライブ>:\Temp\...` という不正なパスになり、cwd 相対解決時に `ENOPROTOOPT: The filename, directory name, or volume label syntax is incorrect` エラーを投げる。
  - **Linux**: 偶然動作はするが、`<cwd>/file:/tmp/...` という奇異な相対パスとして fs が処理するため、テストディレクトリ配下に `file:` という名前のゴミディレクトリが作成される。
- 正しくは `core/util/pathToUri.ts` の `localPathOrUriToPath()` を使用して、先にローカルパスへ変換してから `path.join()` する（変換失敗時は入力をそのまま返すため、もともとローカルパスが渡された場合でも安全である）。
- `url.fileURLToPath()` のプラットフォーム差:
  - Windows では POSIX 形式の `file:///home/user/x` に対して `ERR_INVALID_FILE_URL_PATH` を投げる（テストで `/home/...` を期待するケースは Unix 限定にすべきである）。
  - Linux では `file:///C:/...` が `/C:/...` になる。プラットフォーム横断的なテストでは `toMatch(/project$/)` 等の緩い検証を行う。

## 手順・パターン

- core のテスト fixture で workspace URI を扱う際は、fs 操作の前に必ず `localPathOrUriToPath()` を挟む。
- シンボリックリンク作成の可否など OS 権限に依存するテストは、実行時に一時ディレクトリで capability を検出し、`it` または `it.skip` を選択する（OS 名による固定判定よりも環境依存の検出の方が正確である）。
  - vitest では `it.runIf(process.platform !== "win32")` が簡便に利用できる（jest にはこの機能はない）。

関連: ナレッジ `2026-12-01-このforkのテストランナー分担とWindowsで元々失敗するテスト.md`、ADR 032
