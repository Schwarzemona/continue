# UTF-8 BOM は markdown frontmatter 分割を壊す（config-yaml）

2026-11-27 実測（テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`）。

## 事実

- `packages/config-yaml/src/markdown/markdownToRule.ts` の `parseMarkdownRule` は `content.split(/^---\s*$/m)` で frontmatter を切り出す。
- ファイル先頭に UTF-8 BOM（`U+FEFF`）があると **1 行目の `---` が正規表現にヒットせず**、parts が 1 つずつずれる。
  - 結果、本文の途中で出会う `---`（水平線・区切り）の間のテキストが frontmatter として YAML パースされ `YAMLParseError: Unexpected scalar at node end` 警告が出る。
  - 本来の frontmatter（`name`/`alwaysApply`/`invokable` 等）は**黙って失われ**、ルール全体が素の markdown として扱われていた。
- Windows の一部のエディタ/リダイレクトは BOM を付けるため、`C:\Users\<user>\.continue\rules\01-テーマ管理.md` で再現した。

## 対策（適用済み）

- パーサ側で `content.replace(/\r\n/g, "\n").replace(/^\uFEFF/, "")` を先頭で行う（コミット `fix(config-yaml): tolerate BOM in markdown frontmatter`）。ファイル実体の BOM 除去は不要。
- 調査の手順: ルール走査対象は `<cwd>/.continue/rules` と `~/.continue/rules`（`extensions/cli/src/systemMessage.ts` の `loadMarkdownRulesWithMetadata`）。該当 .md を同じ split ロジックでなぞるスクリプトを一時的に作ると特定が速い。
