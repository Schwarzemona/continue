# git の既定 quotepath で非 ASCII ファイル名が 8 進エスケープされる

2026-12-07 実測（日本語ファイル名の新規ファイル検出テストが空振りした件）。

## 事実

git は既定で `core.quotepath=true`。`git ls-files` / `git status --porcelain` などの出力で非 ASCII パスが octal escape される:

```text
"\343\203\227\343\203\244\343\203\273\343\203\253.txt"
```

そのため PowerShell や正規表現で直接日本語名を探すと**一致しない**（`Select-String "ツール.txt"` は 0 件）。`git --no-pager -c core.quotepath=false ls-files -z` でパスを壊さず出力でき、NUL 区切りと組み合わせれば日本語名でも抽出できる。

## このリポジトリでの実態

- 追跡済みファイルに非 ASCII 名は 0 件（2026-12-07 時点の実測）。よって「実際の日本語ファイルを新設する検証」は**一時リポジトリの統合テスト**で行う。`git -c user.name=... commit -- <日本語名>` と `ls-files -z` の一致で担保済み（`core/tools/implementations/git.integration.vitest.ts`）
- `git ls-files --others --exclude-standard` で untracked を日本語名込みで拾える（書き込み系ツールの untracked 拒否判定の実装根拠）

## 注意

- 出力解析ロジックを書くときは quotepath に依存しない（`-z` または `-c core.quotepath=false` を明示）。`core/tools/implementations/git.ts` の `GIT_GLOBAL_ARGS` が全 git コマンドへ適用済み
